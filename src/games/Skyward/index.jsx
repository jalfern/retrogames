// SKYWARD — the cabinet. The island lives in ./world.js, the rules in ./sim.js
// (pure, 60 Hz, zero Math.random), the school's autopilot in ./planner.js; this
// file only paints, listens and makes noise: three.js sea/sky/terrain/storm,
// the chase-cam, the DOM HUD, attract/pause/over, and synth cues on every
// action — ring passed, crate away, bullseye, splash, wings.

import React, { useEffect, useRef, useState, useCallback } from 'react'
import PauseOverlay from '../../components/PauseOverlay'
import VirtualControls from '../../components/VirtualControls'
import AttractMessage from '../../components/AttractMessage'
import { GAMES } from '../../config/games'
import { audioController } from '../../utils/AudioController'
import { mountDbg, unmountDbg } from '../../utils/DebugKit'
import { padState } from '../../utils/padState'
import { exposeGame, unexposeGame, contractHoldsLoop, exposeFeedbackState, unexposeFeedbackState, seedFromQuery } from '../../utils/gameContract'
import { makeGame, step, stateOf, randomSeed, checkout, recycleCraft, FIXED_DT, stormBed, stormCue, engineBed, engineCue, windBed, stripZone, scuffTell, ladderBanner, dustFlow } from './sim.js'
import { decide } from './planner.js'
import { createSkywardGL } from './renderer.js'
import { PRESS, MESSAGES } from './attract.js'
import Lobby from '../../components/Lobby'
import { createLobby, lobbyRole, relayFromQuery, seatModel } from '../../utils/lobby.js'
import { createLockStep } from '../../utils/lockstep.js'
import { SEATS, WATCH_CAP, PAD_DELAY, HASH_EVERY, RACE_T, STALL_CAP, PILOT_NAMES, PILOT_CSS, toWire, fromWire, foldHash, hostSeed, podiumRows, podWire, podRows, pilotSlots, createEvidence, hex32 } from './net.js'

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v)

const SkywardGame = () => {
    const stageRef = useRef(null)
    const [screen, setScreen] = useState('attract')
    const [paused, setPaused] = useState(false)
    const [over, setOver] = useState(null)
    const screenRef = useRef('attract')
    const pausedRef = useRef(false)
    const setMode = useCallback((m) => { screenRef.current = m; setScreen(m) }, [])
    const [netUi, setNetUi] = useState(null) // #3429 shared Lobby state
    const [podium, setPodium] = useState(null) // #3429 room finish sheet
    const [netReport, setNetReport] = useState('') // #3429 copyable desync evidence
    const bannerRef = useRef({ until: 0 })
    const glRef = useRef(null)
    const passEnterUntilRef = useRef(0)
    const stormWarnedRef = useRef(false)
    const prevPhaseRef = useRef('free')
    const bedOnRef = useRef(false)
    const prevStormRef = useRef(0)
    const engOnRef = useRef(false)
    const prevEngRawRef = useRef(0)
    const windOnRef = useRef(false)
    const musicOnRef = useRef(false) // #12256 — the bed belongs to the run
    // #3310 item 1 — the B pad carries a LIVE verb: DROP only while the drop
    // course owns the button; RECYCLE at the school apron (what B actually does
    // there); 'B' when it's inert — no false promise on the glider's approach.
    const [bLabel, setBLabel] = useState('B')
    const bLabelRef = useRef('B')
    const ladderRef = useRef(false) // #3310 item 2 — the zone ladder shows once
    const ladderAtRef = useRef(0)
    const ladderLiveRef = useRef(0) // #3370 item 4 — while up, ▸ tracks the live zone
    // #3344 item 4 — one belt banner per descent, not one per land event
    const beltBanneredRef = useRef(0)

    useEffect(() => {
        const wrap = stageRef.current
        if (!wrap) return undefined
        const LITE = new URLSearchParams(location.search).has('lite')
        const canvas = document.createElement('canvas')
        canvas.className = 'block w-full h-full'
        canvas.style.touchAction = 'none'
        wrap.appendChild(canvas)

        let gs = makeGame(seedFromQuery() ?? randomSeed())
        let demo = makeGame((gs.seed ^ 0xbeef) >>> 0)
        const gl = createSkywardGL(canvas, { lite: LITE, world: gs.world })
        glRef.current = gl
        const hudEl = document.createElement('div')
        hudEl.style.cssText = 'position:absolute;inset:0;pointer-events:none;font:12px/1.5 ui-monospace,Menlo,monospace;color:#fff;text-shadow:0 1px 3px rgba(0,0,0,.6)'
        // #3300 item 5 — phone widths: the HUD lives in a <style> block, not
        // inline styles, because a media query can never beat an inline style.
        // Base rules reproduce the desktop bed era exactly; below 480px the
        // pad owns the bottom ~200px (84px buttons + 180px stick span, #885),
        // so every readout moves to the top corners and the hint floats at
        // mid-screen. Pinned by the skywardplay 390px audit.
        hudEl.innerHTML = `
<style>
[data-h=speed]{position:absolute;left:90px;bottom:14px;letter-spacing:.1em}
[data-h=alt]{position:absolute;left:90px;bottom:30px;letter-spacing:.1em}
[data-h=score]{position:absolute;right:34px;bottom:14px;letter-spacing:.1em;text-align:right}
[data-h=chips]{position:absolute;right:34px;bottom:32px;letter-spacing:.14em;text-align:right;font-size:11px;color:#ffe9a8}
[data-h=banner]{position:absolute;left:50%;top:56px;transform:translateX(-50%);font-size:22px;letter-spacing:.22em;opacity:0;transition:opacity .25s;text-align:center}
[data-h=tell]{position:absolute;left:50%;top:92px;transform:translateX(-50%);font-size:13px;letter-spacing:.26em;color:#ff9d4d;opacity:0;transition:opacity .3s;text-align:center;text-shadow:0 1px 4px rgba(0,0,0,.7)}
[data-h=hint]{position:absolute;left:50%;bottom:70px;transform:translateX(-50%);font-size:11px;letter-spacing:.18em;color:#cfe6ff;opacity:.9;text-align:center}
[data-h=pilots]{position:absolute;right:34px;top:14px;letter-spacing:.14em;font-size:11px;text-align:right;color:#cfe6ff;display:none}
/* #4910 item 1 — at ≥1200px the cabinet side rails (124px each, GameChrome)
   opaque-fill both corners; the default 90/34px readouts sit UNDER them and
   read as clipped fragments. Push the four corner readouts past the rails
   (same inward offset the ARCADE/FEEDBACK pills use) while phone queries
   stay as-is. */
@media (min-width: 1200px){
  [data-h=speed]{left:134px}
  [data-h=alt]{left:134px}
  [data-h=score]{right:134px}
  [data-h=chips]{right:134px}
  [data-h=pilots]{right:134px}
}
@media (max-width: 480px){
  /* everything the HUD shows lives in the left column BELOW the corner
     chrome (ARCADE + FEEDBACK reach ~y70); the mute icon owns the top-right
     corner, so nothing sits there on phones */
  [data-h=speed]{left:10px;bottom:auto;top:76px}
  [data-h=alt]{left:10px;bottom:auto;top:94px}
  [data-h=score]{right:auto;left:10px;bottom:auto;top:112px;text-align:left}
  [data-h=chips]{right:auto;left:10px;bottom:auto;top:130px;font-size:9px;letter-spacing:.06em;text-align:left;max-width:calc(100vw - 20px);white-space:nowrap}
  /* #3344 — phone widths: the longest strip banner (RUNWAY FULL STRIP +700 — PARKED,~381px natural) must clear the 92vw box as one line or it wraps into the tell band below; 16px/.1em fits it (~348px). */
  [data-h=banner]{width:92vw;font-size:16px;letter-spacing:.1em;white-space:nowrap}
  [data-h=tell]{width:92vw;top:92px;font-size:11px;letter-spacing:.14em}
  /* #12035 — the hint's 58% float landed at y329 on the 320×568 SE, its
     bottom (358) grazing the pad's type-cycle chip (top 357). 52% keeps it
     mid-screen on tall phones and clears the pad band even at SE height. */
  [data-h=hint]{bottom:auto;top:52%;left:4%;transform:none;width:92%;font-size:10px;letter-spacing:.1em;line-height:1.6;text-align:center}
  [data-h=pilots]{right:10px;left:auto;top:76px;bottom:auto;font-size:10px;letter-spacing:.08em}
}
/* #3370 item 7 — landscape phones (844×390 and kin): the width query never
   fires, but the pad still owns the bottom ~200px of a 390px-tall screen.
   Same remedy as portrait — readouts up top, hint floating below the tell
   and above the pad band. Pinned by the skywardplay landscape audit. */
@media (max-height: 480px){
  [data-h=speed]{left:10px;bottom:auto;top:76px}
  [data-h=alt]{left:10px;bottom:auto;top:94px}
  [data-h=score]{right:auto;left:10px;bottom:auto;top:112px;text-align:left}
  [data-h=chips]{right:auto;left:10px;bottom:auto;top:130px;font-size:9px;letter-spacing:.06em;text-align:left;max-width:calc(100vw - 20px);white-space:nowrap}
  [data-h=banner]{width:92vw;font-size:17px;letter-spacing:.12em}
  [data-h=tell]{width:92vw;font-size:11px;letter-spacing:.14em}
  [data-h=hint]{bottom:auto;top:154px;left:4%;transform:none;width:92%;font-size:10px;letter-spacing:.1em;text-align:center}
  [data-h=pilots]{right:10px;left:auto;top:76px;bottom:auto;font-size:10px;letter-spacing:.08em}
}
@media (max-width: 360px){
  /* iPhone SE 320px (#3362 item 5): the 480 column sizes clip here — chips
     nowrap ran past the viewport edge and the banner needs three lines at
     17px. One size down (and wrapping the banner back up) keeps the longest
     callouts at two lines and every chip on screen. Pinned by the skywardplay
     320×568 audit. */
  [data-h=chips]{font-size:8px;letter-spacing:.02em}
  [data-h=banner]{white-space:normal;font-size:14px;letter-spacing:.06em}
  [data-h=tell]{font-size:10px;letter-spacing:.1em;top:100px}
  [data-h=hint]{font-size:9px;letter-spacing:.06em}
}
</style>
<div data-h="speed">000 KTS</div>
<div data-h="alt">000 M</div>
<div data-h="score">SCORE 0</div>
<div data-h="chips">RING — · SPOT — · DROP — · ⚡—</div>
<div data-h="banner"></div>
<div data-h="tell"></div>
<div data-h="hint"></div>
<div data-h="pilots"></div>`
        // NOTE: wrap is `absolute inset-0` from JSX — never override its
        // position inline: a relative box ignores the insets and the stage
        // collapses to the canvas' intrinsic ratio (found in the #3300 phone
        // audit — the sky shrank to a 2:1 strip at every width).
        wrap.appendChild(hudEl)
        const q = (k) => hudEl.querySelector(`[data-h="${k}"]`)
        const E = { speed: q('speed'), alt: q('alt'), score: q('score'), chips: q('chips'), banner: q('banner'), tell: q('tell'), hint: q('hint'), pilots: q('pilots') }

        gs.attract = true

        const banner = (text, secs = 2.2) => {
            E.banner.textContent = text
            E.banner.style.opacity = '1'
            bannerRef.current = { until: performance.now() + secs * 1000 }
        }
        const tone = (f, d, ty = 'square', v = 0.09, delay = 0) => audioController.playTone(f, d, ty, v, delay)
        const sweep = (f0, f1, d, ty = 'triangle', v = 0.09) => audioController.playSweep(f0, f1, d, ty, v)
        const sfxFor = (g, e) => {
            switch (e.kind) {
                case 'ring': tone(660 + e.idx * 60, 0.09, 'square', 0.09); break
                case 'near': // near miss: an airy whip of wind past the ring —
                    audioController.playFilteredNoise(0.16, 0.07, 1600) // you were close
                    tone(1560, 0.06, 'sine', 0.035, 0.02)
                    break
                case 'gate': tone(392 + e.idx * 74, 0.12, 'triangle', 0.1); break
                case 'start':
                    if (e.event === 'THUNDERPASS') audioController.playFilteredNoise(1.1, 0.32, 90) // thunderclap entrance
                    else sweep(320, 780, 0.28, 'triangle', 0.1)
                    break
                case 'finish':
                    if (e.event === 'THUNDERPASS') {
                        // STORM WINGS ceremony — low rumble, then the rising
                        // storm flourish (a distinct variant of the graduate's)
                        tone(98, 0.5, 'sawtooth', 0.11)
                        tone(220, 0.14, 'square', 0.08, 0.16)
                        tone(261.6, 0.14, 'square', 0.08, 0.30)
                        tone(329.6, 0.18, 'square', 0.09, 0.44)
                        tone(392, 0.34, 'square', 0.09, 0.60)
                    } else {
                        tone(660, 0.1); tone(880, 0.1, 'square', 0.09, 0.11); tone(1174, 0.16, 'square', 0.09, 0.22)
                    }
                    break
                case 'graduate': audioController.playFanfare(); break
                case 'crash': {
                    // #3300 item 4 — sequence, don't stack: the motor's cut
                    // sweep leads, the crash rumble lands a breath later, so
                    // both read instead of masking each other at the same
                    // instant. The beds die with the hull; the respawn freeze
                    // (see the engine block) re-arms the spool for the restart.
                    // #3362 item 4 — on device the old timings blurred: the cut
                    // ran to +0.50 while the rumble spanned [0.18,0.58] and the
                    // respawn spool fires at respawnT=0.5 — three voices down for
                    // two-thirds of the event. The beats now hand off: cut
                    // [0,0.34] → rumble [0.20,0.50] → spool from 0.50.
                    const hadEngine = engOnRef.current
                    if (engOnRef.current) { audioController.stopLoopEngine(); engOnRef.current = false }
                    if (windOnRef.current) { audioController.stopLoopWind(); windOnRef.current = false }
                    if (musicOnRef.current) audioController.duckMusic(0.45, 0.5) // #12256 — the score yields while the hull falls
                    if (hadEngine) sweep(140, 46, 0.34, 'sawtooth', 0.05)
                    audioController.playFilteredNoise(0.30, 0.3, 260, 0.20)
                    break
                }
                case 'splash': audioController.playFilteredNoise(0.3, 0.16, 900); break
                case 'drop': sweep(500, 180, 0.22, 'triangle', 0.08); break
                case 'hit':
                    if (e.score >= 300) { tone(988, 0.09); tone(1318, 0.12, 'square', 0.08, 0.09) }
                    else if (e.score > 0) tone(784, 0.1)
                    else tone(200, 0.16, 'sawtooth', 0.07)
                    break
                case 'land':
                    // #3302 — the strip answers its own depth: deep + aligned
                    // is a flourish, a crab is a scuff, the mat keeps its chirp
                    if (e.strip && e.aligned && e.zone >= 3) { tone(659, 0.1); tone(880, 0.1, 'square', 0.08, 0.1); tone(1174, 0.2, 'square', 0.09, 0.2) }
                    else if (e.strip && !e.aligned) tone(196, 0.18, 'sawtooth', 0.07)
                    else { tone(523, 0.12); tone(784, 0.16, 'triangle', 0.08, 0.1) }
                    break
                case 'switch':
                    sweep(240, 520, 0.18, 'square', 0.06)
                    // #3300 item 6 — the glider's one rule, taught at the
                    // moment the ground crew hands it over: silence is the
                    // design, and airspeed is the only throttle it has.
                    if (e.craft === 'glider') banner('NO ENGINE — WIND IS YOUR THROTTLE', 3.4)
                    break
                case 'wheels': sweep(240, 520, 0.16, 'triangle', 0.07); break
                case 'liftoff': sweep(300, 640, 0.14, 'triangle', 0.07); break
                case 'crew': tone(392, 0.1); tone(311, 0.16, 'triangle', 0.07, 0.1); break
                case 'goaround':
                    // #3331 — the deck spits her back: a duck then a climb,
                    // the sound of a bounce teaching the speed law. #3375 —
                    // a second bounce in the window lands a heavier preach.
                    if (e.bounces >= 2) {
                        sweep(280, 110, 0.22, 'sawtooth', 0.09)
                        audioController.playSweep(130, 330, 0.28, 'triangle', 0.09, null, 0.18)
                    } else {
                        sweep(320, 170, 0.16, 'sawtooth', 0.06)
                        sweep(170, 360, 0.24, 'triangle', 0.07, 0.15)
                    }
                    break
                case 'rollout':
                    if (e.clean) { tone(880, 0.09); tone(1174, 0.14, 'square', 0.08, 0.09) }
                    break
                default: break
            }
        }
        const drain = (g) => {
            let zoneName = null // #3302 — the strip names its zone; finish carries it
            for (const e of g.events) {
                sfxFor(g, e)
                if (e.kind === 'ring') banner(`RING ${e.idx}/8`, 1.1)
                if (e.kind === 'gate') {
                    banner(e.idx === 1 ? 'GATE 1/5 — ENTER THE STORM' : `GATE ${e.idx}/5`, 1.2)
                    const pg = g.world.passRings[e.idx - 1] // the just-passed ring
                    if (pg) gl.burst(pg.x, pg.y, pg.z, [0.78, 0.66, 1], 22, 5.5) // violet halo
                }
                if (e.kind === 'start') banner(e.event, 2.2)
                if (e.kind === 'land' && e.strip) zoneName = e.aligned ? ['', 'SHORT', 'MIDDLE', 'LONG', 'FULL STRIP'][e.zone] : 'CRABBED'
                if (e.kind === 'finish') {
                    if (e.event === 'THUNDERPASS') banner('⚡ STORM WINGS ⚡', 3.0)
                    else if (e.event === 'spot' && zoneName) banner(`RUNWAY ${zoneName} +${e.gained}`, 2.8)
                    else banner(`${e.event} — ${e.gained}`, 2.6)
                }
                if (e.kind === 'graduate') banner(`LICENSE: ${e.license} — ${e.score}`, 4)
                // #3319 — the plane lands without an exam to finish: the strip
                // banners it in the moment the wheels kiss the deck
                if (e.kind === 'land' && e.craft === 'plane') {
                    banner(`RUNWAY ${e.aligned ? ['', 'SHORT', 'MIDDLE', 'LONG', 'FULL STRIP'][e.zone] : 'CRABBED'} +${e.score}${e.flare ? ' · SMOOTH' : ''}`, 2.6)
                }
                // #3332 — the belt parks on the deck: same zone vocabulary, the
                // same moment of naming — but it is the throttle that ends it
                if (e.kind === 'land' && e.craft === 'belt' && e.score > beltBanneredRef.current) {
                    beltBanneredRef.current = e.score
                    banner(`RUNWAY ${e.aligned ? ['', 'SHORT', 'MIDDLE', 'LONG', 'FULL STRIP'][e.zone] : 'CRABBED'} +${e.score} — PARKED`, 2.6)
                }
                if (e.kind === 'liftoff') banner('OFF THE PAD — AIRBORNE', 1.6)
                if (e.kind === 'wheels') banner('WHEELS UP — TOUCH AND GO', 1.8)
                if (e.kind === 'crew') banner('GROUND CREW — SHE\'LL FLY AGAIN', 2.4)
                // #3331 — the bounce teaches in words; the clean roll pays last
                // (the sim emits rollout AFTER wheels/crew so this is the
                // cabinet's final word when it fires)
                if (e.kind === 'goaround') {
                    // #3375 — a second bounce in the same window gets the preach
                    banner(e.bounces >= 2 ? 'GO AROUND — FULLY LIFT OFF FIRST' : 'TOO HOT — GO AROUND', 2.2)
                    gl.burst(g.p.x, g.p.y + 0.4, g.p.z, [0.88, 0.8, 0.62], 12, 2.5)
                }
                if (e.kind === 'rollout' && e.clean) banner(`CLEAN ROLL — CENTRELINE +${e.credit}`, 2.2)
                if (e.kind === 'splash') gl.burst(g.p.x, 1.2, g.p.z, [0.85, 0.97, 1], 22, 5)
                if (e.kind === 'crash') gl.burst(g.p.x, g.p.y, g.p.z, [1, 0.8, 0.55], 26, 7)
                if (e.kind === 'hit') gl.burst(g.world.targets[e.target].x, 1.4, g.world.targets[e.target].z, e.score > 200 ? [1, 0.9, 0.4] : [0.9, 0.9, 0.9], 16, 4)
                if (e.kind === 'land') {
                    // #3370 item 6 — the ground-contact puff matches how fast
                    // the hull arrived (a parked belt barely puffs, a hot
                    // rollout plumes); the deep-zone gold is a reward, not
                    // dust, and keeps its full celebration.
                    const df = dustFlow(Number.isFinite(e.speed) ? e.speed : g.speed)
                    if (e.strip && e.zone >= 4) gl.burst(g.p.x, g.p.y + 0.5, g.p.z, [1, 0.85, 0.35], 26, 5)
                    gl.burst(g.p.x, g.p.y + 0.4, g.p.z, [0.95, 0.93, 0.8], 3 + Math.round(df * 17), 1 + df * 2)
                }
            }
            g.events.length = 0
        }

        // #3302 — teach the second strip from the cockpit: range when the
        // airfield is near, the landing law once it's under the nose
        const stripHint = (g) => {
            const zn = stripZone(g.world, g.p.x, g.p.z)
            if (zn) return 'RUNWAY — TOUCH DEEP, KEEP IT STRAIGHT · far end pays 700'
            const d = Math.hypot(g.p.x - g.world.runway.ax, g.p.z - g.world.runway.az)
            if (d < 110) return `RUNWAY ${Math.round(d)} m AHEAD · or the mat beyond pays 1000`
            return 'GLIDE HOME · thermals rise under the cumuli'
        }

        // #3319 — the plane's own lesson at the strip: cruise is too hot, the
        // arrival is made by scrubbing speed and flaring, not by holding level
        const planeRunwayHint = (g) => {
            const st = scuffTell(g.world, g.p.x, g.p.z, g.heading, g.p.y)
            if (st && st.tell >= 0.55) return 'CRAB RISING — STRAIGHTEN · past 17° the deck pays just 60'
            const zn = stripZone(g.world, g.p.x, g.p.z)
            if (zn) return 'RUNWAY — SCRUB SPEED, THEN FLARE SOFT · cruise speed is too hot to land'
            const d = Math.hypot(g.p.x - g.world.runway.ax, g.p.z - g.world.runway.az)
            if (d < 130) return `RUNWAY ${Math.round(d)} m — PLANES LAND HERE TOO`
            return null
        }

        // #3310 item 5 — a recycled glider rolling over the strip deserves its
        // own lesson too: the painted numbers are the throttle chart out here.
        const gliderRunwayHint = (g) => {
            const zn = stripZone(g.world, g.p.x, g.p.z)
            if (zn) return 'RUNWAY — READ THE NUMBERS, RELEASE EARLY · far end pays 700'
            const d = Math.hypot(g.p.x - g.world.runway.ax, g.p.z - g.world.runway.az)
            if (d < 120) return `RUNWAY ${Math.round(d)} m — GLIDERS LAND HERE TOO`
            return null
        }

        // #3332 — the belt's own lesson at the strip: the ground already
        // forgives it; the strip pays for the QUIET arrival, and what parks
        // answers the throttle
        const beltRunwayHint = (g) => {
            if (g.park) return 'PARKED ON THE RUNWAY ✺ · A / SPACE LIFTS OFF'
            const zn = stripZone(g.world, g.p.x, g.p.z)
            if (zn) return 'RUNWAY — SETTLE QUIET · SOFT, SLOW AND STRAIGHT · far end pays 700'
            const d = Math.hypot(g.p.x - g.world.runway.ax, g.p.z - g.world.runway.az)
            if (d < 120) return `RUNWAY ${Math.round(d)} m — BELTS PARK HERE`
            return null
        }

        const held = { left: false, right: false, up: false, down: false, a: false, b: false }
        const startPlay = () => {
            gs = makeGame(seedFromQuery() ?? randomSeed())
            prevStormRef.current = 0
            prevEngRawRef.current = 0
            stormWarnedRef.current = false
            ladderRef.current = false // #3310 — every run gets its own ladder lesson
            ladderAtRef.current = 0
            ladderLiveRef.current = 0
            beltBanneredRef.current = 0
            bLabelRef.current = 'B'; setBLabel('B')
            setOver(null)
            setMode('play')
            tone(520, 0.08)
        }
        const padNow = () => ({
            left: held.left, right: held.right, up: held.up, down: held.down, a: held.a, b: held.b,
            x: clamp((held.right ? 1 : 0) - (held.left ? 1 : 0) + padState.x, -1, 1),
            y: clamp((held.up ? 1 : 0) - (held.down ? 1 : 0) + padState.y, -1, 1),
        })

        // ---- #3429 online rooms ----
        // Every box simulates EVERY seat: the same seed makes the same island
        // (world.js is seed-deterministic), each seat's instance consumes one
        // pad stream — humans over the wire (lockstep sampling law), open or
        // lost seats on the planner. `gs` IS my seat's instance, so every HUD
        // readout, banner, bed and juice the solo cabinet already had answers
        // the race untouched; the folded hash referees all four skies agree.
        // Solo play never touches any of this: no ?net= param, no connection.
        const netRole = lobbyRole(window.location.search)
        const nq = new URLSearchParams(window.location.search)
        const relayUrl = relayFromQuery(window.location.search)
        const net = {
            active: !!netRole, role: netRole, phase: netRole ? 'idle' : 'off',
            slot: netRole === 'host' ? 0 : -1, code: '', joinHref: '',
            room: null, lobby: null, racing: false, frozen: false, podOn: false,
            roster: [], humans: [], lost: new Set(), insts: null, seed: 0, raceT: 0, stallRun: 0,
            // #3447 item 1 spectate: watch = I hold no seat, only the room's
            // truth; watchers = members OTHER boxes announced with `spec`
            // (they never ride, never hold a seat at kickoff).
            watch: false, watchers: new Set(), riding: 0,
        }
        // #3447 — phantom remote hulls for the nameplate drive: DEV paint only
        // (the sim, the wire and the fold never see them), see poseRemotes.
        let dbgRemotes = null
        // #3429 — a relay slot is an ADDRESS, not a seat: the field is built
        // from whoever is actually home at kickoff, in roster order. Slots may
        // skip (a reconnecting tab briefly holds its old seat at the relay),
        // so nothing about the sim may key off slot numbers — only the wire
        // (mirrors, lockstep peers) is slot-keyed.
        const mySeat = () => { const i = net.roster.indexOf(net.slot); return i >= 0 ? i : 0 }
        // #3447 item 1 — the seat the CAM rides: a watcher floats with its
        // chosen leader (no seat of its own), a pilot rides its own seat.
        const rideSeat = () => (net.watch ? net.riding : mySeat())
        const topSeat = () => {
            let b = 0
            for (let i = 1; i < SEATS; i++) if ((net.insts[i].score | 0) > (net.insts[b].score | 0)) b = i
            return b
        }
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
        // mirrors are slot-keyed up to the WATCH_CAP: a spectated room can
        // hold SEATS pilots + 1 watcher, and a pilot may draw the last slot
        const mirrors = Object.fromEntries(Array.from({ length: WATCH_CAP }, (_, s) => [s, new Map()]))
        const ls = createLockStep({
            delay: PAD_DELAY, hashEvery: HASH_EVERY,
            send: (m) => {
                if (net.watch) return // the watcher sends nothing — pads out and referee in are a seat's job
                // own pads enter own mirrors via the send path (the Tidal law:
                // mirrors hold EXACTLY the bytes the seat sent) — keyed by SLOT
                if (m.t === 'pad' && net.slot >= 0 && mirrors[net.slot]) mirrors[net.slot].set(m.k, m.p)
                if (net.room) net.room.send(m.t, m)
            },
        })
        const evNet = createEvidence()
        const netSay = (m) => banner(m, 2.8)
        const pushNetUi = () => setNetUi(net.active ? {
            role: net.role, phase: net.phase, code: net.code, slot: net.slot,
            seats: seatModel(SEATS, net.room ? pilotSlots(net.room.slots, net.watchers) : []),
            joinHref: net.joinHref,
            names: PILOT_NAMES,
        } : null)
        const restoreSolo = () => {
            net.insts = null
            gs = makeGame(seedFromQuery() ?? randomSeed())
            gs.attract = true
        }
        const startRace = (m) => {
            net.seed = (Number(m.seed) >>> 0) || 1
            net.watch = net.role === 'watch' // #3447 item 1 — no seat, all sky
            const roster = pilotSlots(Array.isArray(m.roster) ? m.roster : [], net.watchers)
            if (!net.watch && net.slot >= 0 && !roster.includes(net.slot)) roster.push(net.slot)
            roster.sort((a, b) => a - b)
            net.roster = roster // slot addresses, roster order = seat order
            net.humans = roster.map((_, i) => i) // every rostered seat is human at kickoff
            net.lost.clear()
            net.insts = Array.from({ length: SEATS }, () => makeGame(net.seed))
            net.riding = 0
            gs = net.insts[net.watch ? net.riding : mySeat()] // THE trick: the cabinet's world is my seat's instance
            for (const mm of Object.values(mirrors)) mm.clear()
            ls.reset()
            ls.setPeers(roster.filter((s) => s !== net.slot)) // wire peers are SLOT ids (a watcher is none of them)
            evNet.reset()
            net.racing = true; net.frozen = false; net.podOn = false; net.raceT = 0; net.stallRun = 0
            setPodium(null); setNetReport('')
            prevStormRef.current = 0; prevEngRawRef.current = 0; stormWarnedRef.current = false
            ladderRef.current = false; ladderAtRef.current = 0; ladderLiveRef.current = 0
            setOver(null); setMode('play')
            sweep(440, 880, 0.3, 'square', 0.12)
            if (net.watch) banner(`SPECTATING ROOM ${net.code || '????'} · NO SEAT, CAM RIDES THE LEADER`, 3)
            else banner(`ROOM ${net.code || '????'} · ${roster.length} PILOT${roster.length > 1 ? 'S' : ''} · ${RACE_T}s ON THE BELL`, 3)
        }
        const endRace = () => {
            net.racing = false
            net.podOn = true
            if (net.role === 'host' && net.room) {
                const wire = podWire(podiumRows(net.insts, net.humans))
                net.room.send('pod', { rows: wire })
                setPodium(podRows(wire))
                net.room.setPhase('waiting') // the rematch rides lobby.start's waiting-only gate
            }
        }
        const abortRoom = () => {
            if (net.room && net.role === 'host') { net.room.send('res', {}); net.room.setPhase('waiting') }
            net.racing = false; net.frozen = false; net.podOn = false
            setPodium(null); setNetReport('')
            restoreSolo()
            setMode('attract')
            pushNetUi()
        }
        const desynced = (k, d) => {
            if (net.frozen) return
            net.frozen = true; net.racing = false
            const seat = evNet.mismatchSlot(k)
            evNet.markBad(k, seat, d.mine, d.theirs ?? d.mine)
            setNetReport(evNet.text(net.code, mySeat()))
            banner(`DESYNC AT TICK ${k}${seat >= 0 ? ` — ${PILOT_NAMES[seat]}` : ''} · R TO LEAVE THE SKY`, 6)
        }
        const stepRoom = () => {
            const k = gs.tick
            if (!net.watch) ls.pumpTo(k + PAD_DELAY, () => toWire(padNow()))
            if (!ls.ready(k)) {
                ls.stall()
                net.stallRun++
                // #3429 — a rostered member whose pads never arrive (a tab that
                // finished its handshake and then died) must never freeze the
                // sky. Tick-anchored takeover: after STALL_CAP blocked ticks,
                // every seat still missing pads goes to the autopilot. Safe
                // across boxes even though their caps bite at different ticks:
                // pads are absolute bytes and decide() is deterministic, so
                // every box runs every tick with identical content — the fold
                // converges at the very next boundary.
                if (net.stallRun > STALL_CAP) {
                    for (const slot of net.roster) {
                        if (net.lost.has(slot) || slot === net.slot) continue
                        if (!mirrors[slot].has(k)) {
                            net.lost.add(slot)
                            ls.dropPeer(slot)
                            netSay(`${PILOT_NAMES[net.roster.indexOf(slot)]} SILENT — AUTOPILOT HOLDS THEIR SKY`)
                        }
                    }
                    net.humans = net.roster.map((sl, i) => [sl, i]).filter(([sl]) => !net.lost.has(sl)).map(([, i]) => i)
                    net.stallRun = 0
                }
                return // the sky waits for every live pilot
            }
            net.stallRun = 0
            net.insts.forEach((inst, seat) => {
                const slot = net.roster[seat]
                const live = slot !== undefined && !net.lost.has(slot)
                const wp = live ? mirrors[slot].get(k) : undefined
                step(inst, live ? fromWire(wp) : decide(inst))
                if (inst !== gs) inst.events.length = 0 // remote juice lives on its own box
            })
            // #3447 item 1 — the watcher's camera: ride the leader; when that
            // hull goes down, hop to whoever now tops the board. Paint choice
            // only — every seat stepped from the same pads either way.
            if (net.watch && gs.done) {
                const t = topSeat()
                if (t !== net.riding) {
                    net.riding = t
                    gs = net.insts[t]
                    netSay(`${PILOT_NAMES[t]} TAKES THE LEAD — CAM HOPS`)
                }
            }
            net.raceT += FIXED_DT / 1000
            if (!net.watch && k % HASH_EVERY === 0) {
                const h = foldHash(net.insts)
                evNet.mine(k, h)
                const d = ls.hash(k, h)
                if (d && d.desync !== undefined) desynced(k, d)
            }
            if (net.raceT >= RACE_T) endRace()
        }
        const entryTap = () => {
            if (!net.active) return startPlay()
            if (net.role === 'host' && net.room && net.room.phase === 'waiting') {
                net.lobby.start({ seed: hostSeed(), roster: pilotSlots(net.room.slots, net.watchers) })
            } else if (net.role === 'host') netSay('FIELD NOT READY')
            else netSay(net.code ? `ROOM ${net.code} — WAITING FOR THE HOST` : 'JOINING ROOM…')
        }
        if (net.active) {
            const lobby = createLobby({
                slug: 'skyward', cap: WATCH_CAP, relay: relayUrl, makeTransport,
                shareRelay: !!nq.get('relay'),
                onState: (s) => {
                    net.phase = s.phase
                    net.code = s.code
                    if (s.slot >= 0) net.slot = s.slot
                    net.joinHref = s.joinHref
                    // #3447 item 1 — a watcher announces itself the moment it
                    // is in the room: every box then knows it holds no seat.
                    if (net.role === 'watch' && s.phase === 'waiting' && net.room) net.room.send('spec', {})
                    pushNetUi()
                },
                onRoster: () => pushNetUi(),
                onJoin: () => pushNetUi(),
                onLeave: ({ slot }) => {
                    // roster-driven takeover (net.js law): the relay orders this
                    // broadcast behind every pad the departed pilot ever sent, so
                    // every box swaps that seat to the autopilot at the same
                    // stream position — the fold keeps agreeing, never silent.
                    if (net.racing && net.roster.includes(slot) && slot !== net.slot && !net.lost.has(slot)) {
                        net.lost.add(slot)
                        net.humans = net.roster.map((sl, i) => [sl, i]).filter(([sl]) => !net.lost.has(sl)).map(([, i]) => i)
                        ls.dropPeer(slot)
                        netSay(`${PILOT_NAMES[net.roster.indexOf(slot)]} DOWN — AUTOPILOT HOLDS THEIR SKY`)
                    }
                    pushNetUi()
                },
                onStart: (m) => startRace(m),
                onDrop: () => netSay('CONNECTION DROPPED — RETRYING…'),
                on: {
                    pad: (m) => {
                        if (m.s >= 0 && m.s < WATCH_CAP) { mirrors[m.s].set(m.k, m.p); ls.gotPad(m.k, m.p, m.s) }
                    },
                    hs: (m) => {
                        evNet.peer(m.k, m.h, m.s)
                        const d = ls.gotHash(m.k, m.h, m.s)
                        if (d && d.desync !== undefined) desynced(m.k, d)
                    },
                    // #3447 item 1 — "I watch, I don't ride". Remembered at
                    // kickoff (pilotSlots) and dropped from the seat strip; no
                    // pad ever arrives for it, and none is ever asked for.
                    spec: (m) => {
                        const s = m.s | 0
                        if (s >= 0 && s < WATCH_CAP && !net.watchers.has(s)) { net.watchers.add(s); pushNetUi() }
                    },
                    pod: (m) => { setPodium(podRows(m.rows)); net.racing = false; net.podOn = true },
                    res: () => {
                        if (net.room) net.room.setPhase('waiting')
                        net.racing = false; net.frozen = false; net.podOn = false
                        setPodium(null); setNetReport('')
                        restoreSolo()
                        setMode('attract')
                        pushNetUi()
                    },
                },
            })
            net.lobby = lobby
            net.room = lobby.room
            if (net.role === 'host') lobby.open()
            else lobby.join(nq.get('room'))
        }

        const onDown = (e) => {
            const code = e.code
            if (code === 'Escape' || code === 'Backquote' || code === 'Slash') {
                // a watcher never pauses: its sky is the room's, and parked
                // mirrors would flush while it looked away
                if (screenRef.current === 'play' && !(net.active && net.watch)) { pausedRef.current = !pausedRef.current; setPaused(pausedRef.current) }
                return
            }
            // #3429 — the room owns the keys when its sheet is up: R leaves,
            // any other key is the host's rematch call (guests just wait).
            if (net.active && (net.podOn || net.frozen)) {
                if (code === 'KeyR') abortRoom()
                else if (net.podOn && net.role === 'host' && net.room && net.room.phase === 'waiting') {
                    net.lobby.start({ seed: hostSeed(), roster: pilotSlots(net.room.slots, net.watchers) })
                }
                return
            }
            if (net.active && net.racing && net.role === 'host' && code === 'KeyR') { abortRoom(); return }
            // #3447 item 1 — the watcher has no controls: its hands stay off.
            if (net.active && net.watch && net.racing) return
            if (screenRef.current === 'attract') { entryTap(); return }
            if (screenRef.current === 'over') { startPlay(); return }
            if (code === 'ArrowLeft' || code === 'KeyA') held.left = true
            else if (code === 'ArrowRight' || code === 'KeyD') held.right = true
            else if (code === 'ArrowUp' || code === 'KeyW') held.up = true
            else if (code === 'ArrowDown' || code === 'KeyS') held.down = true
            else if (code === 'Space' || code === 'KeyJ') held.a = true
            else if (code === 'KeyB' || code === 'KeyK' || code === 'KeyE') held.b = true
        }
        const onUp = (e) => {
            const code = e.code
            if (code === 'ArrowLeft' || code === 'KeyA') held.left = false
            else if (code === 'ArrowRight' || code === 'KeyD') held.right = false
            else if (code === 'ArrowUp' || code === 'KeyW') held.up = false
            else if (code === 'ArrowDown' || code === 'KeyS') held.down = false
            else if (code === 'Space' || code === 'KeyJ') held.a = false
            else if (code === 'KeyB' || code === 'KeyK' || code === 'KeyE') held.b = false
        }
        const onPointer = () => {
            if (screenRef.current === 'attract') entryTap()
            else if (screenRef.current === 'over') startPlay()
        }
        window.addEventListener('keydown', onDown)
        window.addEventListener('keyup', onUp)
        window.addEventListener('pointerdown', onPointer)

        const resize = () => gl.resize()
        window.addEventListener('resize', resize)

        let raf = 0
        let last = performance.now()
        let acc = 0
        let shimT = 0
        const frame = (now) => {
            raf = requestAnimationFrame(frame)
            // the first rAF timestamp can predate this effect's `last` — clamp
            // both ways or dt goes negative and every lerp factor inverts
            // (the vista camera overshot its ring by hundreds of metres on
            // load, found in the #3362 attract audit)
            const ft = Math.max(0, Math.min(now - last, 100))
            last = now
            const live = screenRef.current === 'attract' ? demo : gs
            const pausedNow = pausedRef.current

            // #12256 — the sky gets its melody: an ORIGINAL synthesized bed
            // (MUSIC.skyward) rides the run like every other bed here — play
            // only, and this block sits ABOVE the pause early-return so the
            // score dies with the pause instead of droning under the overlay
            // (the loop beds below re-assert themselves the frame play
            // resumes; stopMusic also halts the engine/wind loops, which the
            // per-tick beds rebuild). The level rides at 0.6 of the music bus
            // — the README's law: ducked under engine/wind so it reads as
            // score, not competition — and the crash/thunder cues duck it
            // further so the rumble peaks over it.
            if (screenRef.current !== 'play' || pausedNow) {
                if (musicOnRef.current) { audioController.stopMusic(); musicOnRef.current = false }
            } else if (!musicOnRef.current) {
                audioController.startMusic('skyward')
                audioController.setMusicLevel(0.6)
                musicOnRef.current = true
            }

            if (pausedNow) { gl.render(live, 0); return }

            if (contractHoldsLoop()) { acc = 0 }
            else {
                acc += ft
                let guard = 0
                while (acc >= FIXED_DT && guard++ < 6) {
                    acc -= FIXED_DT
                    if (screenRef.current === 'attract') {
                        step(demo, decide(demo))
                        drain(demo)
                        if (demo.done) demo = makeGame((gs.seed ^ 0xbeef) >>> 0)
                    } else if (screenRef.current === 'play') {
                        if (net.racing) { stepRoom(); drain(gs) }
                        else if (net.active && (net.frozen || net.podOn)) {
                            // the room holds the sky — bell sheet or desync;
                            // rendering continues, the sims wait (never silent:
                            // the banner and sheet say why)
                        } else {
                            step(gs, padNow())
                            drain(gs)
                            if (gs.done) {
                                setOver({ score: gs.score, license: gs.license, stormWings: gs.stormWings, land: gs.land, belt: gs.beltLand })
                                setMode('over')
                            }
                        }
                    } else {
                        step(gs, decide(gs)) // over: keep the world alive under the card
                        drain(gs)
                    }
                }
            }

            // thermals are visible but were silent: rising air now sings. A
            // soft two-note shimmer whose tempo and pitch ride the lift —
            // teaches the glider's elevator without a tutorial wall. (#3138)
            if (screenRef.current === 'play' && !pausedNow && gs.lift > 0.8) {
                shimT -= ft / 1000
                if (shimT <= 0) {
                    const k = clamp((gs.lift - 0.8) / 2.6, 0, 1)
                    tone(880 + k * 520, 0.18, 'sine', 0.026 + k * 0.018)
                    tone(1318 + k * 660, 0.12, 'sine', 0.014 + k * 0.01, 0.05)
                    shimT = 0.34 - k * 0.14
                }
            } else shimT = 0

            // the cell was silent (#3272 item 1): a rain-rumble bed follows the
            // hull's depth through stormBed, and stormCue's edge laws put a deep
            // thunder sting on core entry and a distant rumble on first contact —
            // the free-flight telegraph the drifting cell never had (item 4).
            // The law is pure in sim.js so skywardcheck pins it; the cabinet
            // just drives the loop-noise voice. THUNDERPASS keeps its own audio
            // script (clap entrance, gate tones, 0.7 core warn) untouched.
            if (screenRef.current === 'play' && !pausedNow) {
                const sDepth = gs.stormS
                const bed = stormBed(sDepth)
                if (bed.gain > 0) {
                    audioController.startLoopNoise(0.055)
                    audioController.setLoopNoise(bed.gain, bed.cut)
                    bedOnRef.current = true
                } else if (bedOnRef.current) {
                    audioController.stopLoopNoise()
                    bedOnRef.current = false
                }
                if (gs.phase !== 'pass') {
                    const cue = stormCue(sDepth, prevStormRef.current)
                    if (cue === 'core') { // punching into the core: a deep thunder knock
                        audioController.duckMusic(0.5, 0.6) // #12256 — the bed yields to the clap
                        audioController.playFilteredNoise(0.9, 0.28, 140)
                        tone(87, 0.5, 'sawtooth', 0.1)
                    } else if (cue === 'warn') { // the cell is reaching for you — far, low, once
                        audioController.playFilteredNoise(1.4, 0.08, 110)
                        tone(131, 0.3, 'triangle', 0.045, 0.05)
                    }
                }
                prevStormRef.current = sDepth
            } else if (bedOnRef.current) {
                audioController.stopLoopNoise() // pause, over, attract: the sky goes quiet
                bedOnRef.current = false
            }

            // the motor was per-action only (#3295): a sustained engine bed now
            // rides the loop voice the same way the rain rides the loop noise.
            // engineBed decides loudness/pitch from airspeed + climb load (plane)
            // or fan thrust (belt); the glider is motorless — its bed is silence
            // (its air-noise bed is the wind law below). A 13 Hz blade-pass
            // flutter is presentation, timed off the sim clock so it is
            // deterministic; engineCue's edges spin the prop up when boarding and
            // let it die into the wind when switching to the glider. The laws
            // are pure in sim.js so skywardcheck pins them. #3300: the bed now
            // rides the RICH engine voice (two detuned saws through a load-opened
            // lowpass) and the flutter bends pitch as well as gain.
            let engNow = null // the live bed the renderer's exhaust streak reads
            if (screenRef.current === 'play' && !pausedNow) {
                // #3300 items 1+4 — a respawn freeze is an engine that died
                // with the hull: bed off, arming line zeroed, so the frame the
                // ground crew hands the plane back answers with the spool cue.
                if (gs.respawnT > 0) {
                    if (engOnRef.current) { audioController.stopLoopEngine(); engOnRef.current = false }
                    prevEngRawRef.current = 0
                } else {
                    const eng = engineBed(gs.craft, gs.speed, gs.vy, gs.thrusting, gs.stormS)
                    engNow = eng
                    if (eng.gain > 0) {
                        audioController.startLoopEngine(eng.freq, 0.045)
                        // #3300 item 1 — the 13 Hz blade pass now bends pitch
                        // as well as gain: the whole motor wobbles ±30 cents on
                        // the same deterministic sim clock (the two saws keep
                        // their ±9-cent gap), and the filter opens with load.
                        const fl = Math.sin(gs.t * 2 * Math.PI * 13)
                        const flutter = 1 + 0.16 * fl
                        audioController.setLoopEngine(eng.freq, eng.gain * flutter, eng.cut, 30 * fl)
                        engOnRef.current = true
                    } else if (engOnRef.current) {
                        audioController.stopLoopEngine()
                        engOnRef.current = false
                    }
                    const ecue = engineCue(eng.raw, prevEngRawRef.current)
                    if (ecue === 'spool') { // props bite — boarding, or a stall recovered
                        sweep(58, 165, 0.5, 'sawtooth', 0.055)
                        tone(82, 0.24, 'square', 0.03, 0.08)
                    } else if (ecue === 'cut') { // the motor dies — the wind takes it
                        sweep(140, 46, 0.6, 'sawtooth', 0.05)
                    }
                    prevEngRawRef.current = eng.raw
                }
            } else if (engOnRef.current) {
                audioController.stopLoopEngine() // pause, over, attract: engine off too
                engOnRef.current = false
            }

            // #3300 item 3 — the glider is motorless, but not windless: a soft
            // rush rises with its own airspeed (windBed, pure + pinned), rides
            // its own noise slot so the storm bed can sing at the same time,
            // and stays far quieter than the motor ever was. Silence keeps its
            // meaning — what you hear is air, never a fake engine.
            if (screenRef.current === 'play' && !pausedNow) {
                const wind = windBed(gs.craft, gs.speed, gs.stormS)
                if (wind.gain > 0) {
                    audioController.startLoopWind(0.03)
                    audioController.setLoopWind(wind.gain, wind.cut)
                    windOnRef.current = true
                } else if (windOnRef.current) {
                    audioController.stopLoopWind()
                    windOnRef.current = false
                }
            } else if (windOnRef.current) {
                audioController.stopLoopWind() // pause, over, attract: the air goes still
                windOnRef.current = false
            }

            if (screenRef.current === 'attract') gl.orbitAttract(demo, ft / 1000)
            else gl.render(gs, ft / 1000, engNow,
                net.insts ? net.insts.map((g, i) => ({ seat: i, g })).filter((x) => x.seat !== rideSeat()) : dbgRemotes)

            // on-entry hint + warning tick for the pass (HUD/audio only)
            const sc = screenRef.current
            if (sc === 'play' && !pausedRef.current) {
                if (gs.phase === 'pass' && prevPhaseRef.current !== 'pass') {
                    passEnterUntilRef.current = performance.now() + 3800
                    stormWarnedRef.current = false
                }
                // #3310 item 2 — the first SPOT LANDING teaches the whole ladder
                // once: title banner first, then the price list it lands on.
                // #3370 item 4 — while that list is up a ▸ marks the zone the
                // hull is crossing, so the banner agrees with the painted numbers.
                if (gs.phase === 'spot' && prevPhaseRef.current !== 'spot' && !ladderRef.current) {
                    ladderRef.current = true
                    ladderAtRef.current = performance.now() + 2600
                }
                if (ladderAtRef.current && performance.now() > ladderAtRef.current) {
                    ladderAtRef.current = 0
                    ladderLiveRef.current = performance.now() + 3400
                }
                if (ladderLiveRef.current) {
                    if (performance.now() >= ladderLiveRef.current) ladderLiveRef.current = 0
                    else banner(ladderBanner(gs.world, gs.p.x, gs.p.z), 0.3)
                }
                // #3310 item 1 — the pad shows the verb this button carries now
                const bl = gs.phase === 'drop' ? 'DROP'
                    : gs.phase === 'free' && !gs.done && gs.respawnT <= 0
                        && Math.hypot(gs.p.x - gs.world.school.x, gs.p.z - gs.world.school.z) < 74 ? 'RECYCLE' : 'B'
                if (bl !== bLabelRef.current) { bLabelRef.current = bl; setBLabel(bl) }
                if (gs.phase === 'pass' && gs.stormS >= 0.7 && !stormWarnedRef.current) {
                    stormWarnedRef.current = true
                    tone(196, 0.18, 'sawtooth', 0.07)
                    tone(147, 0.22, 'sawtooth', 0.06, 0.09)
                } else if (gs.stormS < 0.55) stormWarnedRef.current = false
            }
            prevPhaseRef.current = gs.phase

            // HUD
            E.speed.textContent = `${String(Math.round((sc === 'attract' ? demo : gs).speed * 1.94)).padStart(3, '0')} KTS`
            E.alt.textContent = `${String(Math.max(0, Math.round((sc === 'attract' ? demo : gs).p.y))).padStart(3, '0')} M`
            const shown = sc === 'attract' ? null : gs
            E.score.textContent = shown ? `SCORE ${shown.score}` : ''
            E.chips.textContent = shown
                ? `RING ${shown.grad.ring ?? '—'} · SPOT ${shown.grad.spot ?? '—'} · DROP ${shown.grad.drop ?? '—'} · ⚡ ${shown.stormWings ? shown.grad.pass : '—'} · ✈ ${shown.land || '—'}${shown.beltLand ? ` · ✺ ${shown.beltLand}` : ''}`
                : ''
            if (sc === 'play' && (shown.phase === 'ring' || shown.phase === 'pass')) E.speed.textContent += ` · ${shown.eventT.toFixed(1)}s`
            const hint = sc === 'play'
                ? (performance.now() < passEnterUntilRef.current ? 'EASE OFF — THE CORE PULLS DOWN'
                    : shown.marker ? `${shown.marker === 'ring' ? 'RING RUN' : shown.marker === 'spot' ? 'SPOT LANDING' : shown.marker === 'pass' ? 'THUNDERPASS' : 'TARGET DROP'} — PRESS SPACE`
                    : shown.phase === 'drop' ? 'A THRUST · B DROP · land at the pads'
                        : shown.phase === 'pass' ? `GATE ${shown.passIdx}/5 · fight the gusts · the core pulls down`
                            : shown.phase === 'spot' ? stripHint(shown)
                        : shown.phase === 'free' ? (shown.craft === 'plane' && planeRunwayHint(shown))
                            || (shown.craft === 'belt' && beltRunwayHint(shown))
                            || (shown.craft === 'glider' && gliderRunwayHint(shown))
                            || 'CRUISE · markers glow near launches · B at school recycles craft' : '')
                : ''
            if (E.hint.textContent !== hint) E.hint.textContent = hint
            // #3429 — the pilots bar: who shares this sky, their scores live,
            // ⚠ marks a seat the autopilot holds, ◄ marks you, ⏱ the bell.
            const pText = (net.racing || net.podOn) && net.insts
                ? `⏱ ${Math.max(0, Math.ceil(RACE_T - net.raceT))}s  ·  `
                    + net.insts.map((g, i) => `${PILOT_NAMES[i]} ${g.score}${net.lost.has(net.roster[i]) ? ' ⚠' : ''}${i === rideSeat() ? ' ◄' : ''}`).join(' · ')
                : ''
            if (E.pilots._last !== pText) {
                E.pilots._last = pText
                E.pilots.style.display = pText ? 'block' : 'none'
                E.pilots.textContent = pText
            }
            // #3331 item 4 — the scuff gauge: climbs as the crab opens toward
            // the alignment limit while the plane is on short final, falls as
            // the pilot straightens. Nothing to warn about → nothing shown.
            {
                const near = sc === 'play' && shown && shown.craft === 'plane' && shown.phase === 'free'
                    && !shown.ground && shown.respawnT <= 0
                    ? scuffTell(shown.world, shown.p.x, shown.p.z, shown.heading, shown.p.y) : null
                const tv = near ? near.tell : 0
                E.tell.style.opacity = tv > 0.02 ? String((0.35 + tv * 0.65).toFixed(2)) : '0'
                const txt = tv >= 0.97 ? '⚠ SCUFF LIMIT — STRAIGHTEN' : tv >= 0.45 ? '⚠ SCUFF RISING' : tv > 0.02 ? 'CRAB MINOR — HOLD' : ''
                if (E.tell.textContent !== txt) E.tell.textContent = txt
            }
            if (bannerRef.current.until && performance.now() > bannerRef.current.until) {
                E.banner.style.opacity = '0'
                bannerRef.current.until = 0
            }
            if (sc !== 'play' && sc !== 'over') E.hint.textContent = ''
        }
        raf = requestAnimationFrame(frame)

        exposeFeedbackState(() => ({
            tick: gs ? gs.tick : 0, score: gs ? gs.score : 0, done: gs ? !!gs.done : false,
            seed: gs ? gs.seed : 0, phase: gs ? gs.phase : 'free', craft: gs ? gs.craft : 'plane',
        }))

        exposeGame({
            id: 'skyward',
            buttons: ['a', 'b'],
            reset: (seed) => { gs = makeGame(seed >>> 0); setOver(null); setMode('play'); return stateOf(gs) },
            tick: (pad) => { step(gs, pad); drainQuiet(gs); return stateOf(gs) },
            state: () => stateOf(gs),
            canvas: () => canvas,
        })
        function drainQuiet(g) { g.events.length = 0 }

        if (import.meta.env.DEV) {
            window.__skywardTest = {
                ready: true,
                state: () => stateOf(gs),
                probe: () => ({ screen: screenRef.current, ...stateOf(gs) }),
                start: () => startPlay(),
                checkout: (m) => { checkout(gs, m); return stateOf(gs) },
                recycle: () => { recycleCraft(gs); return stateOf(gs) },
                // #3302 — place the hull for live drive legs (DEV only): the
                // strip final is 300 m of thermal-hopping, too long to key;
                // physics and the landing law stay untouched, only the start.
                teleport: ({ x, y, z, heading = gs.heading, speed = gs.speed, vy = gs.vy }) => {
                    gs.p = { x, y, z }
                    gs.heading = heading; gs.speed = speed; gs.vy = vy
                    gs.pitch = 0; gs.roll = 0
                    // #3332 — the belt carries its velocity, not its speed: a
                    // belt drive-leg must be handed a moving hull, and a fresh
                    // attempt always starts unhitched from the pad
                    if (gs.craft === 'belt') { gs.vel.x = Math.sin(heading) * speed; gs.vel.z = Math.cos(heading) * speed; gs.park = null }
                    gs.lastSafe = { x, y: Math.max(y, 20), z, heading }
                    gs._zPrev = z
                    gs._vyHist = [] // #3375 — the flare blend starts the new approach fresh
                    gs._bounceTail = [] // #3375 — the same fresh-approach semantics for bounces
                    return stateOf(gs)
                },
                // #3295 — the live engine bed the cabinet is hearing right now
                engine: () => engineBed(gs.craft, gs.speed, gs.vy, gs.thrusting, gs.stormS),
                // #3300 item 3 — the wind rush the glider hears right now
                windRush: () => windBed(gs.craft, gs.speed, gs.stormS),
                // #3300 item 4 — are the cabinet's beds actually audible? (crash
                // sequencing proof: eng must go false the instant a crash lands)
                bedLive: () => ({ eng: engOnRef.current, wind: windOnRef.current, music: musicOnRef.current }),
                // #3362 item 1 — vista probes: park the attract orbit clock and
                // report where the orbit camera actually stands and how deep it
                // sits in the painted cell (the audit pins it never rides in rain).
                attractT: (secs) => { demo.t = Math.max(0, secs) },
                attractCam: () => {
                    const c = glRef.current && glRef.current.camera
                    if (!c) return null
                    const s = gs.world.stormAt(c.position.x, c.position.z, demo.t)
                    return {
                        x: Math.round(c.position.x), y: Math.round(c.position.y), z: Math.round(c.position.z),
                        fov: Math.round(c.fov), stormS: +s.s.toFixed(2),
                        cell: glRef.current.cellVisible ? glRef.current.cellVisible() : true,
                    }
                },
                // #3302 — the seed wind, so a drive leg can crab into it and
                // hold a straight ground track (what a pilot would do)
                wind: () => ({ x: gs.world.wind.x, z: gs.world.wind.z }),
                hash: () => gs.hash,
                // #3429 — room probes: what seat am I, who's live, do the
                // skies agree right now (fold over every instance)?
                netProbe: () => ({
                    role: net.role, phase: net.phase, slot: net.slot, seat: mySeat(), code: net.code,
                    // #3447 item 1 — the spectate law, observable: who watches,
                    // who announced watching, which seat the cam rides.
                    watch: net.watch, riding: net.riding, watchers: [...net.watchers].sort((a, b) => a - b),
                    slots: net.room ? net.room.slots.slice() : [],
                    roster: net.roster.slice(),
                    humans: net.humans.slice(), lost: [...net.lost],
                    racing: net.racing, frozen: net.frozen, pod: net.podOn,
                    raceT: +net.raceT.toFixed(1),
                    scores: net.insts ? net.insts.map((g) => g.score) : null,
                    fold: net.insts ? hex32(foldHash(net.insts)) : null,
                }),
                netGo: () => {
                    if (net.role === 'host' && net.room && net.room.phase === 'waiting') net.lobby.start({ seed: hostSeed(), roster: net.room.slots.slice().sort((a, b) => a - b) })
                    return net.room ? net.room.phase : 'off'
                },
                // #3447 item 3 — pose phantom remote hulls ahead of my seat so
                // the nameplate law is drivable without a relay (paint-only:
                // gs, the wire and foldHash never see these objects).
                poseRemotes: (seats = [1, 2, 3]) => {
                    const ahead = (dist, lat) => ({
                        tick: 120, respawnT: 0, craft: 'plane', pitch: 0, roll: 0, heading: gs.heading,
                        p: {
                            x: gs.p.x + Math.sin(gs.heading) * dist + Math.cos(gs.heading) * lat,
                            y: gs.p.y + 2,
                            z: gs.p.z + Math.cos(gs.heading) * dist - Math.sin(gs.heading) * lat,
                        },
                    })
                    dbgRemotes = seats.map((seat, i) => ({ seat, g: ahead(40 + i * 55, (i - 1) * 22) }))
                    return dbgRemotes.length
                },
                clearRemotes: () => { dbgRemotes = null; return 0 },
                gameTime: () => gs.tick / 60,
                // #3267 — where the cell stands in sim time right now (the ONE
                // position sim weather and painted clouds share), plus how deep
                // the pass start line currently sits under it
                stormCell: () => {
                    const p = gs.world.stormPos(gs.t)
                    return {
                        x: p.x, z: p.z,
                        dx: p.x - gs.world.storm.x, dz: p.z - gs.world.storm.z,
                        startS: +gs.world.stormAt(gs.world.passStart.x, gs.world.passStart.z, gs.t).s.toFixed(3),
                    }
                },
                simSleep: (secs) => new Promise((res) => {
                    const target = gs.tick + Math.round(secs * 60)
                    const iv = setInterval(() => {
                        if (gs.tick >= target || screenRef.current !== 'play') { clearInterval(iv); res() }
                    }, 16)
                }),
            }
            mountDbg({
                title: 'SKYWARD',
                getState: () => [
                    `screen=${screenRef.current} phase=${gs.phase} craft=${gs.craft}`,
                    `pos=${gs.p.x.toFixed(0)},${gs.p.y.toFixed(0)},${gs.p.z.toFixed(0)} hdg=${(gs.heading * 57.3).toFixed(0)}° spd=${gs.speed.toFixed(1)} vy=${gs.vy.toFixed(1)}`,
                    `rings=${gs.ringsPassed} pass=${gs.passIdx} dropIdx=${gs.dropIdx} grad=${JSON.stringify(gs.grad)} score=${gs.score}`,
                    `marker=${gs.marker ?? '-'} crashes=${gs.crashes} seed=${gs.seed}`,
                ],
                actions: [
                    { label: 'ring', run: () => (checkout(gs, 'ring'), 'ring run') },
                    { label: 'spot', run: () => (checkout(gs, 'spot'), 'spot') },
                    { label: 'drop', run: () => (checkout(gs, 'drop'), 'drop') },
                    { label: 'thunder', run: () => (checkout(gs, 'pass'), 'thunderpass') },
                    { label: 'recycle', run: () => (recycleCraft(gs), gs.craft) },
                    { label: 'final', run: () => { gs.phase = 'free'; gs.craft = 'plane'; gs.ground = null; gs._depart = 0; gs.p = { x: -45, y: 3.8, z: 130 }; gs.heading = Math.PI / 2; gs.pitch = 0; gs.roll = 0; gs.speed = 30; gs.vy = 0; return 'short final — ease off and flare' } },
                    { label: 'padfinal', run: () => { beltBanneredRef.current = 0; gs.phase = 'free'; gs.craft = 'belt'; gs.park = null; gs.p = { x: 20, y: 5.2, z: 130 }; gs.heading = Math.PI / 2; gs.pitch = 0; gs.roll = 0; gs.speed = 3; gs.vy = -1; gs.vel = { x: 3, z: 0 }; return 'pad final — settle her quiet, then park' } },
                    { label: 'graduate', run: () => { gs.grad = { ring: 800, spot: 700, drop: 999 }; gs.score = 2499; gs.done = true; gs.license = 'ACE'; setOver({ score: 2499, license: 'ACE' }); setMode('over') } },
                ],
            })
        }

        return () => {
            cancelAnimationFrame(raf)
            if (bedOnRef.current) { audioController.stopLoopNoise(); bedOnRef.current = false }
            if (engOnRef.current) { audioController.stopLoopEngine(); engOnRef.current = false }
            if (windOnRef.current) { audioController.stopLoopWind(); windOnRef.current = false }
            if (musicOnRef.current) { audioController.stopMusic(); musicOnRef.current = false } // #12256 — the cabinet leaves, the song leaves with it
            audioController.stopLoopVoice() // #3300 — the cabinet moved to the rich voice; sweep either clean
            window.removeEventListener('keydown', onDown)
            window.removeEventListener('keyup', onUp)
            window.removeEventListener('pointerdown', onPointer)
            window.removeEventListener('resize', resize)
            unexposeGame()
            unexposeFeedbackState()
            unmountDbg()
            if (net.lobby) net.lobby.close() // #3429 — leave the room cleanly
            if (import.meta.env.DEV) delete window.__skywardTest
            gl.dispose()
            canvas.remove()
            hudEl.remove()
        }
    }, [setMode])

    const play = screen === 'play'
    return (
        <div className="absolute inset-0 bg-[#0e2233] overflow-hidden" style={{ left: 'var(--rail-w, 0px)', right: 'var(--rail-w, 0px)' }}>
            <div ref={stageRef} className="absolute inset-0" />
            {screen === 'attract' && (
                <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
                    <div className="text-4xl md:text-5xl font-black tracking-[0.3em] text-white" style={{ textShadow: '0 2px 18px rgba(20,60,90,.8)' }}>
                        SKYWARD
                    </div>
                    <div className="mt-2 text-xs tracking-[0.3em] text-cyan-100/80">FLIGHT SCHOOL · GULLWING ISLE</div>
                    <div className="mt-10"><AttractMessage messages={MESSAGES} /></div>
                    <div className="mt-6 text-[11px] tracking-[0.25em] text-white/70 animate-pulse">{PRESS}</div>
                </div>
            )}
            {over && (
                <div className="absolute inset-0 flex flex-col items-center justify-center bg-black/60">
                    <div className="text-3xl font-black tracking-[0.25em] text-amber-300">{over.license} LICENSE</div>
                    {over.stormWings && (
                        <div className="mt-2 text-sm font-bold tracking-[0.3em] text-violet-300">⚡ STORM WINGS ⚡</div>
                    )}
                    {over.land > 0 && (
                        <div className="mt-2 text-sm font-bold tracking-[0.3em] text-emerald-300">✈ WHEELS — BEST RUNWAY {over.land}</div>
                    )}
                    {over.belt > 0 && (
                        <div className="mt-2 text-sm font-bold tracking-[0.3em] text-sky-300">✺ HOVER — BEST RUNWAY {over.belt} (BELT)</div>
                    )}
                    <div className="mt-3 text-lg tracking-[0.2em] text-white">FINAL SCORE {over.score}</div>
                    <div className="mt-2 text-xs tracking-[0.2em] text-white/70">INSTRUCTORS VOSS · NIMBUS · PIP SALUTE YOU</div>
                    <div className="mt-8 text-[11px] tracking-[0.25em] text-white/70 animate-pulse">ANY KEY · TAP TO FLY AGAIN</div>
                </div>
            )}
            {netUi && netUi.phase !== 'racing' && screen === 'attract' && !podium && (
                <Lobby
                    state={netUi}
                    title="SKYWARD ROOM"
                    names={PILOT_NAMES}
                    accent={{
                        text: 'text-cyan-50',
                        dim: 'text-cyan-200/70',
                        live: 'border-sky-300/40 text-sky-100',
                        codeGlow: { textShadow: '3px 0 0 #2a7fff, -3px 0 0 #ff7a2f' },
                    }}
                    startHint="ANY KEY SENDS THE FIELD — ONE SEEDED SKY"
                />
            )}
            {podium && (
                <div className="absolute inset-0 flex flex-col items-center justify-center bg-black/55">
                    <div className="text-2xl font-black tracking-[0.3em] text-amber-300">ROOM PODIUM</div>
                    <div className="mt-4 flex flex-col gap-1 text-sm tracking-[0.18em] text-white">
                        {podium.map((p) => (
                            <div key={p.seat} className="flex items-center gap-3">
                                <span className="w-4 h-4 rounded-sm inline-block shrink-0" style={{ background: PILOT_CSS[p.seat] || '#fff' }} />
                                <span className="w-8 text-right text-white/60">{p.rank}.</span>
                                <span className={p.human ? 'font-bold' : 'opacity-60'}>
                                    {p.name}{p.seat === (netUi ? netUi.slot : -1) ? ' · YOU' : ''}{p.human ? '' : ' · AUTOPILOT'}
                                </span>
                                <span className="ml-6 tabular-nums">{p.score}</span>
                                {p.crashes > 0 && <span className="text-xs text-orange-300/80">✕{p.crashes}</span>}
                            </div>
                        ))}
                    </div>
                    <div className="mt-6 text-[11px] tracking-[0.25em] text-white/70 animate-pulse">
                        {netUi && netUi.role === 'host' ? 'ANY KEY — REMATCH · R LEAVES THE SKY' : 'WAITING FOR THE HOST · R LEAVES'}
                    </div>
                    {netReport && (
                        <pre className="mt-4 max-w-[92vw] overflow-auto p-3 text-[10px] leading-tight text-orange-200/90 select-text rounded border border-orange-300/30 bg-black/60">{netReport}</pre>
                    )}
                </div>
            )}
            {paused && <PauseOverlay game={GAMES.find((g) => g.label === 'SKYWARD')} onResume={() => { pausedRef.current = false; setPaused(false) }} />}
            <VirtualControls visible={play && !paused && !(netUi && netUi.role === 'watch')} secondAction={{ label: bLabel, code: 'KeyB' }} />
        </div>
    )
}

export default SkywardGame
