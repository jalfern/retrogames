// MAGIC CARPET — Bullfrog's 1994 DOS god-game, rebuilt whole in code. The rules
// live in ./sim.js (pure, seeded, harness-provable). #1083 moved the world to
// the GPU: ./renderer.js is a fresh WebGL2 pass (heightmap-sampled terrain,
// real water, sky, fire/smoke particles, lightning, bloom) and this file is the
// shell: the loop, the blue-stone HUD (2D overlay canvas), input and hooks.

import React, { useEffect, useRef, useState, useCallback } from 'react'
import PauseOverlay from '../../components/PauseOverlay'
import VirtualControls from '../../components/VirtualControls'
import { attractCaption, FALLBACKS, CAP_HOLD_MS, FALLBACK_MS } from './attract.js' // #2568 (#2449 item 4): one caption line, not a wall
import { GAMES } from '../../config/games'
import { audioController } from '../../utils/AudioController'
import { mountDbg, unmountDbg } from '../../utils/DebugKit'
import { exposeGame, unexposeGame, contractHoldsLoop, exposeFeedbackState, unexposeFeedbackState, seedFromQuery } from '../../utils/gameContract'
import { isWatchKey, isTakeoverKey, playWatchStart, playWatchStop, watchSfxLog, WATCH_ATTRACT_HINT } from '../../utils/watch'
import WatchButton, { WatchToast, AttractWatchButton } from '../../components/WatchButton'
import {
    W, H, HUD_H, HORIZON, MAP,
    LEVELS, CAMPAIGN_CAP,
    SPILLS, spellById,
    makeGame, step, autopilot, stateHash, setHand, cycleR, cycleL, crater, settleGround, INVIS_T,
    hudTap, TAP, TRAY, muffleOf, OPEN_CUTOFF, ambBed, crumbleFeel, castBearing, diveOf, sampleH, WATER, aerialFog,
    atCastle, bookOpen, bookClose, bookKey, bookTap, BOOK, BOOK_PROMPT,
    SEL, selectTap, cursorStep,
} from './sim.js'
import { createCarpetGL, WAVE_CYCLE, CLOUD_FIELD, CLOUD_WIND, buildCloudCells } from './renderer.js'

const FIXED_DT = 1000 / 60

const SPELL_COLORS = {
    fireball: '#ff7a28', lightning: '#ffe24a', heal: '#ff5060',
    protect: '#58b8ff', slow: '#b070ff', telekinesis: '#58e8d8',
    invisibility: '#c8ecff', volcano: '#ff5a20',
    shatter: '#d8f0ff', raise: '#c89a58',
    dissolve: '#3ec8e8',
    clone: '#58f0a0',
}

function drawSpellIcon(ctx, id, x, y, s) {
    const c = SPELL_COLORS[id] || '#ccc'
    if (id === 'fireball') {
        ctx.fillStyle = c; ctx.beginPath(); ctx.moveTo(x, y - s); ctx.lineTo(x + s * 0.7, y + s * 0.6); ctx.lineTo(x - s * 0.7, y + s * 0.6); ctx.closePath(); ctx.fill()
        ctx.fillStyle = '#ffe0a0'; ctx.fillRect(x - s * 0.25, y - s * 0.1, s * 0.5, s * 0.5)
    } else if (id === 'lightning') {
        ctx.fillStyle = c
        ctx.fillRect(x - s * 0.2, y - s, s * 0.8, s * 0.55)
        ctx.fillRect(x - s * 0.5, y - s * 0.2, s * 0.9, s * 0.5)
        ctx.fillRect(x - s * 0.1, y + s * 0.2, s * 0.7, s * 0.8)
    } else if (id === 'heal') {
        ctx.fillStyle = c; ctx.fillRect(x - s * 0.25, y - s, s * 0.5, s * 2); ctx.fillRect(x - s, y - s * 0.25, s * 2, s * 0.5)
    } else if (id === 'protect') {
        ctx.strokeStyle = c; ctx.lineWidth = Math.max(1, s * 0.35)
        ctx.beginPath(); ctx.arc(x, y, s * 0.85, Math.PI * 0.9, Math.PI * 2.1); ctx.stroke()
    } else if (id === 'slow') {
        ctx.fillStyle = c
        ctx.fillRect(x - s * 0.7, y - s, s * 1.4, s * 0.4)
        ctx.fillRect(x - s * 0.7, y + s * 0.6, s * 1.4, s * 0.4)
        ctx.beginPath(); ctx.moveTo(x - s * 0.45, y - s * 0.5); ctx.lineTo(x + s * 0.45, y - s * 0.5); ctx.lineTo(x, y + s * 0.4); ctx.closePath(); ctx.fill()
    } else if (id === 'invisibility') {
        // A vanishing eye: outline and pupil, upper lid fading away.
        ctx.strokeStyle = c; ctx.lineWidth = Math.max(1, s * 0.3)
        ctx.beginPath(); ctx.ellipse(x, y + s * 0.1, s, s * 0.68, 0, 0, Math.PI * 2); ctx.stroke()
        ctx.fillStyle = c; ctx.beginPath(); ctx.arc(x, y + s * 0.1, s * 0.32, 0, Math.PI * 2); ctx.fill()
        ctx.globalAlpha = 0.4
        ctx.strokeStyle = c; ctx.lineWidth = Math.max(1, s * 0.28)
        ctx.beginPath(); ctx.moveTo(x - s, y - s * 0.5); ctx.lineTo(x + s, y - s * 0.5); ctx.stroke()
        ctx.globalAlpha = 1
    } else if (id === 'volcano') {
        // A smoking cone: brown mountain, lava at the crater, one rising puff.
        ctx.fillStyle = '#7a4a30'
        ctx.beginPath(); ctx.moveTo(x - s, y + s); ctx.lineTo(x - s * 0.35, y - s * 0.5); ctx.lineTo(x + s * 0.35, y - s * 0.5); ctx.lineTo(x + s, y + s); ctx.closePath(); ctx.fill()
        ctx.fillStyle = c; ctx.fillRect(x - s * 0.35, y - s * 0.62, s * 0.7, s * 0.35)
        ctx.fillStyle = '#ffe0a0'; ctx.fillRect(x - s * 0.15, y - s * 0.55, s * 0.3, s * 0.2)
        ctx.fillStyle = 'rgba(220, 200, 190, 0.75)'
        ctx.beginPath(); ctx.arc(x, y - s * 1.05, s * 0.4, 0, Math.PI * 2); ctx.fill()
    } else if (id === 'shatter') {
        // A crack splintering outward from a bright centre.
        ctx.strokeStyle = c; ctx.lineWidth = Math.max(1, s * 0.3)
        for (let k = 0; k < 6; k++) {
            const a = k * Math.PI / 3 + 0.26
            ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + Math.cos(a) * s, y + Math.sin(a) * s); ctx.stroke()
        }
        ctx.fillStyle = '#ffffff'; ctx.fillRect(x - s * 0.22, y - s * 0.22, s * 0.44, s * 0.44)
    } else if (id === 'raise') {
        // A mound lifting under two rising chevrons.
        ctx.fillStyle = c
        ctx.beginPath(); ctx.arc(x, y + s * 1.05, s * 0.95, Math.PI, 0); ctx.closePath(); ctx.fill()
        ctx.strokeStyle = '#ffe0a0'; ctx.lineWidth = Math.max(1, s * 0.32)
        ctx.beginPath(); ctx.moveTo(x - s * 0.7, y + s * 0.15); ctx.lineTo(x, y - s * 0.45); ctx.lineTo(x + s * 0.7, y + s * 0.15); ctx.stroke()
        ctx.beginPath(); ctx.moveTo(x - s * 0.5, y - s * 0.45); ctx.lineTo(x, y - s * 1.0); ctx.lineTo(x + s * 0.5, y - s * 0.45); ctx.stroke()
    } else if (id === 'dissolve') {
        // A land slab tilting down under two cyan waves, droplet falling off.
        ctx.fillStyle = '#8a6a48'
        ctx.beginPath(); ctx.moveTo(x - s, y - s * 0.45); ctx.lineTo(x + s * 0.45, y - s * 0.9); ctx.lineTo(x + s, y + s * 0.1); ctx.lineTo(x - s * 0.25, y + s * 0.55); ctx.closePath(); ctx.fill()
        ctx.strokeStyle = c; ctx.lineWidth = Math.max(1, s * 0.32)
        ctx.beginPath(); ctx.moveTo(x - s * 1.05, y + s * 0.1); ctx.quadraticCurveTo(x - s * 0.5, y - s * 0.4, x, y + s * 0.15); ctx.stroke()
        ctx.strokeStyle = 'rgba(150, 230, 255, 0.65)'
        ctx.beginPath(); ctx.moveTo(x - s * 0.6, y + s * 0.55); ctx.quadraticCurveTo(x, y + s * 0.05, x + s * 0.6, y + s * 0.6); ctx.stroke()
        ctx.fillStyle = c
        ctx.fillRect(x + s * 0.55, y - s * 0.55, Math.max(1, s * 0.28), Math.max(1, s * 0.5))
    } else if (id === 'clone') {
        // The mirror ring: a solid creature dot and its twin, hollow, standing
        // opposite across the ring centre — the spell in one glyph.
        ctx.strokeStyle = c; ctx.lineWidth = Math.max(1, s * 0.28)
        ctx.beginPath(); ctx.arc(x, y, s * 0.95, 0, Math.PI * 2); ctx.stroke()
        ctx.fillStyle = c
        ctx.beginPath(); ctx.arc(x - s * 0.45, y, s * 0.32, 0, Math.PI * 2); ctx.fill()
        ctx.strokeStyle = c
        ctx.beginPath(); ctx.arc(x + s * 0.45, y, s * 0.32, 0, Math.PI * 2); ctx.stroke()
    } else {
        ctx.fillStyle = c
        ctx.fillRect(x - s * 0.8, y + s * 0.2, s * 0.5, s * 0.8)
        ctx.fillRect(x - s * 0.2, y - s * 0.4, s * 0.5, s * 1.4)
        ctx.fillRect(x + s * 0.4, y, s * 0.5, s * 1)
    }
}

const MagicCarpetGame = () => {
    const stageRef = useRef(null)
    const [screen, setScreen] = useState('attract')
    const [paused, setPaused] = useState(false)
    const [end, setEnd] = useState(null)
    const [watching, setWatching] = useState(false) // #1637 WATCH: sim.js's autopilot flies the worlds
    const screenRef = useRef('attract')
    // #2568: the attract tells its story as ONE caption line that narrates the
    // live demo (docs/ART.md bar 6), not a stack of rules over it.
    const [attractCap, setAttractCap] = useState(FALLBACKS[0])
    const attractCapUntil = useRef(0)
    const attractFb = useRef(0)
    const pausedRef = useRef(false)
    const watchingRef = useRef(false)
    const overAtRef = useRef(0)
    // #11682 polish: the play-mode toast must not lose its tail under the WATCH
    // pill (DOM, top-right, z-50 over the canvas). The pill's box is measured in
    // canvas space and reserved as a column on the toast line. bedLevelRef holds
    // the score bed's bus fraction so the pause overlay can restore it.
    const pillRef = useRef(null)
    const pillDirtyRef = useRef(true)
    const pillReserveRef = useRef(0)
    const layoutRef = useRef(null)
    const resizeRef = useRef(null)
    const bedLevelRef = useRef(0.55)
    const setMode = useCallback((m) => { screenRef.current = m; setScreen(m) }, [])

    useEffect(() => {
        const wrap = stageRef.current
        if (!wrap) return undefined
        const lite = typeof window !== 'undefined' && new URLSearchParams(window.location.search).has('lite')
        const glCanvas = document.createElement('canvas')
        glCanvas.dataset.mcStage = '1'
        // #13219 scout r2: the stage rescales to any aspect (tall wraps give the
        // world the whole column), so RotateHint #1147's letterbox premise does
        // not hold here — the #1353 adaptive mark stands the card down.
        glCanvas.dataset.adaptive = '1'
        glCanvas.className = 'absolute block'
        glCanvas.style.touchAction = 'none'
        glCanvas.style.width = '100%'
        glCanvas.style.height = '100%'
        wrap.appendChild(glCanvas)
        const canvas = document.createElement('canvas')
        canvas.dataset.mcHud = '1'
        canvas.dataset.adaptive = '1' // #13219 scout r2: band rescales to any stage width
        canvas.width = W; canvas.height = H
        canvas.className = 'absolute block'
        canvas.style.imageRendering = 'pixelated'
        canvas.style.touchAction = 'none'
        // #1612: the HUD is the pointer surface now — taps below the horizon
        // equip spells (hudTap in sim.js), taps on the world still cast.
        wrap.appendChild(canvas)
        const ctx = canvas.getContext('2d')
        ctx.imageSmoothingEnabled = false

        let renderer = null
        try {
            renderer = createCarpetGL(glCanvas, { lite })
        } catch {
            renderer = null
        }
        // #1790 ANAGLYPH STEREO: `?stereo=1` wins (a phone's only hand — there
        // is no keyboard in a URL bar's reach the other way), then the last
        // choice; V flips it live. The sim never hears about stereo.
        // #1764 item 8: `?stereo=i` (=interlace) opens on row-alternate line
        // mode; the glass type persists beside the power in its own key.
        let stereo = (() => {
            try {
                const q = new URLSearchParams(window.location.search).get('stereo')
                if (q === '1' || q === '0') return q === '1'
                if (q === 'i' || q === 'interlace') return true
                return localStorage.getItem('mc-stereo') === '1'
            } catch { return false }
        })()
        let stereoMode = (() => {
            try {
                const q = new URLSearchParams(window.location.search).get('stereo')
                if (q === 'i' || q === 'interlace') return 'interlace'
                return localStorage.getItem('mc-stereo-mode') === 'interlace' ? 'interlace' : 'anaglyph'
            } catch { return 'anaglyph' }
        })()
        if (renderer) { renderer.setStereo(stereo); renderer.setStereoMode(stereoMode) }

        let gs = makeGame(7)
        let demoSeed = 7, demoT = 0
        let raf = 0, last = 0, acc = 0
        let toast = 0, toastMsg = '', shake = 0
        let flashL = 0, flashR = 0, hurtFlash = 0
        let vaultFlash = 0, prevSeg = -1
        let bankS = 0, sinkS = 0, prevAlt = gs.alt
        let bankHum = 0
        const keys = { l: false, r: false, u: false, d: false }
        // #1637 WATCH: the EFFECTIVE controls — the player's keys, or the flown
        // autopilot pad while seated, so bank/pitch/boost visuals match the route.
        const eff = { l: false, r: false, u: false, d: false }
        let throwL = false, throwR = false
        let boostKey = false, upHold = 0, boostOn = false, boostPrev = false
        let castsSeen = 0 // prover-only signal: an idle player never casts
        let selCur = 0 // #1740 title WORLD SELECT cursor (0-cycled via cursorStep)

        const say = (m) => { toastMsg = m; toast = 150 }

        // #11682: the score bed — the 1994 cabinet's orchestral signature as a
        // slow runtime-synth modal bed. One track per world arc: three families
        // cycle the fifteen arcs the way the renderer cycles its three PALs,
        // each stretched to slow modal steps (deeper arcs a touch wider still),
        // the bus rising with the vault and ducking under every cast cue.
        // Audio-only — no rule, no render path touched.
        const ARC_BEDS = ['sunset', 'breeze', 'star']
        const ARC_STEPS = [0.24, 0.2, 0.16]
        const bedStart = (lv) => {
            const arc = Math.floor(lv / 3)
            audioController.startMusic(ARC_BEDS[arc % 3])
            audioController.setMusicStep(ARC_STEPS[arc % 3] * (1 + Math.min(arc, 12) * 0.02))
            bedLevelRef.current = 0.55
            audioController.setMusicLevel(bedLevelRef.current)
        }
        const bedRise = () => {
            const prog = gs.quota > 0 ? Math.min(1, gs.bank / gs.quota) : 0
            bedLevelRef.current = 0.55 + 0.45 * prog
            audioController.setMusicLevel(bedLevelRef.current)
        }

        const finish = (win) => {
            watchingRef.current = false; setWatching(false) // #1637 the run ends in your hands
            audioController.stopMusic() // #11682 the bed ends with the run
            setEnd({ win, score: gs.score, deaths: gs.deaths, worlds: gs.levelClears + (win ? 1 : 0) })
            overAtRef.current = performance.now()
            setMode('over')
        }

        const handleEvents = (evts) => {
            // #2568: during attract, story beats caption the demo they belong
            // to — one line, event-driven (presentation-only; the sim never
            // sees attract.js). New beat => hold the line CAP_HOLD_MS.
            if (screenRef.current === 'attract') {
                for (const e of evts) {
                    const cap = attractCaption(e)
                    if (cap) { setAttractCap(cap); attractCapUntil.current = performance.now() + CAP_HOLD_MS }
                }
            }
            for (const e of evts) {
                if (e.type === 'pickup') {
                    audioController.playTone(760 + (e.m || 3) * 30, 0.05, 'triangle', 0.05)
                } else if (e.type === 'bankIn') {
                    bankHum = 30
                    if (e.m >= 3) {
                        audioController.playTone(560, 0.035, 'sine', 0.045)
                        audioController.playTone(660, 0.035, 'sine', 0.045, 0.07)
                        audioController.playTone(784, 0.05, 'sine', 0.045, 0.14)
                    } else {
                        audioController.playTone(520 + Math.min(6, e.m) * 40, 0.04, 'sine', 0.04)
                    }
                } else if (e.type === 'spill') {
                    audioController.playSweep(600, 120, 0.5, 'triangle', 0.08)
                    say('YOUR LOAD OF MANA IS LOST')
                } else if (e.type === 'ignite') {
                    // #1764 item 7 stage 3: the thatch catches WHERE it burns.
                    // Stage 4: and as FAR off as it burns — prox rides in too.
                    const bi = castBearing(gs, e.x, e.y)
                    audioController.playNoise(0.12, 0.05 * bi.prox, bi.pan)
                } else if (e.type === 'villager' && e.what === 'burn') {
                    // #1764 item 3 — a life in the flames: a low descending
                    // cry under the crackle, and the world names it.
                    const bb = castBearing(gs, e.x, e.y)
                    audioController.playSweep(300, 90, 0.3, 'triangle', 0.04 * bb.prox, bb.pan)
                    audioController.playNoise(0.08, 0.03 * bb.prox, bb.pan)
                    say('A VILLAGER HAS BURNED')
                } else if (e.type === 'villager' && e.what === 'grab') {
                    // #1764 stage 2 — a body on the carpet: a short muffled
                    // snatch, and the CARRY strip wears the tunic.
                    audioController.playSweep(200, 420, 0.08, 'triangle', 0.045)
                    say('A VILLAGER IS IN YOUR GRIP')
                } else if (e.type === 'villager' && e.what === 'convert') {
                    // The village joins your flag: a bright pledge — the bank
                    // chime's cousin, a fifth up.
                    audioController.playTone(660, 0.05, 'sine', 0.05)
                    audioController.playTone(880, 0.05, 'sine', 0.05, 0.06)
                    audioController.playTone(1108, 0.09, 'sine', 0.05, 0.12)
                    say('A VILLAGE JOINS YOUR FLAG')
                } else if (e.type === 'villager' && e.what === 'settle') {
                    audioController.playTone(520, 0.06, 'sine', 0.04)
                    say('THE VILLAGER SETTLES AT THE CASTLE')
                } else if (e.type === 'villager' && e.what === 'release') {
                    audioController.playSweep(400, 140, 0.2, 'triangle', 0.04)
                    say('YOUR PRISONER FALLS WITH YOU')
                } else if (e.type === 'tribute') {
                    // The converted hut pays its pearl: a soft coin at the hut
                    // (the pickup chime sings when the pearl is actually taken).
                    // #1764 item 7 stage 3: the coin rings from the hut's side.
                    const bt = castBearing(gs, e.x, e.y)
                    audioController.playTone(880, 0.04, 'sine', 0.03 * bt.prox, 0, bt.pan)
                } else if (e.type === 'hutDown') {
                    // #1764 item 7 stage 3: the timber crash lands on the hut's side.
                    const hp = castBearing(gs, e.x, e.y)
                    audioController.playNoise(0.2, 0.08 * hp.prox, hp.pan)
                    audioController.playTone(85, 0.12, 'square', 0.06 * hp.prox, 0, hp.pan)
                    if (e.loot) audioController.playTone(980, 0.035, 'triangle', 0.035 * hp.prox, 0.12, hp.pan) // stage 2: the savings scatter
                    shake = Math.max(shake, 3)
                } else if (e.type === 'level') {
                    audioController.playTone(523, 0.12, 'square', 0.07)
                    audioController.playTone(659, 0.12, 'square', 0.07, 0.12)
                    audioController.playTone(784, 0.12, 'square', 0.07, 0.24)
                    audioController.playTone(1046, 0.3, 'square', 0.07, 0.36)
                    say(`WORLD RESTORED — ENTER ${e.name}`)
                    bedStart(gs.level) // #11682 the next arc's bed, vault reset
                } else if (e.type === 'cast') {
                    castsSeen++
                    audioController.duckMusic(0.5, 0.22) // #11682 the bed steps aside so the spell peaks over it
                    if (e.hand === 'L') flashL = 14; else flashR = 14
                    const id = e.id
                    if (id === 'fireball') audioController.playSweep(640, 180, 0.16, 'sawtooth', 0.07)
                    else if (id === 'telekinesis') audioController.playSweep(260, 520, 0.12, 'sine', 0.06)
                    else if (id === 'invisibility') {
                        audioController.playSweep(300, 980, 0.22, 'sine', 0.05)
                        audioController.playSweep(1400, 360, 0.3, 'triangle', 0.024, 0.1)
                        say('YOU ARE VEILED')
                    }
                    else if (id === 'shatter') {
                        // An icy splintering: bright up-then-down crackle.
                        audioController.playSweep(1200, 2100, 0.1, 'triangle', 0.05)
                        audioController.playSweep(2100, 700, 0.22, 'triangle', 0.04, 0.08)
                    }
                    else if (id === 'raise') {
                        // The earth taking a breath upward: low rising rumble.
                        audioController.playSweep(70, 190, 0.32, 'sawtooth', 0.08)
                        audioController.playTone(98, 0.24, 'triangle', 0.04, 0.12)
                    }
                    else if (id === 'dissolve') {
                        // The sea pouring into a new wound: a bright glide down
                        // into a thick low glug.
                        audioController.playSweep(760, 160, 0.34, 'sine', 0.06)
                        audioController.playSweep(220, 70, 0.5, 'triangle', 0.07, 0.16)
                    }
                    else if (id === 'clone') {
                        // The mirror taking hold: one note, then its twin a
                        // heartbeat behind — the spell IS the echo.
                        audioController.playTone(740, 0.09, 'sine', 0.05)
                        audioController.playTone(740, 0.12, 'sine', 0.04, 0.11)
                    }
                    else if (id !== 'heal' && id !== 'protect' && id !== 'slow') audioController.playTone(500, 0.05, 'square', 0.05)
                } else if (e.type === 'invisEnd') {
                    audioController.playSweep(980, 300, 0.26, 'sine', 0.035)
                    say('THE VEIL FADES')
                } else if (e.type === 'lost') {
                    // #1612 item 1: whoever had you in their sights just blinked.
                    // #1764 item 7 stage 3: the chirp comes from THEIR side.
                    const f = e.kind === 'giant' ? 340 : e.kind === 'wolf' ? 880 : 720
                    const bl = castBearing(gs, e.x, e.y)
                    audioController.playSweep(f, f * 0.78, 0.14, 'triangle', 0.035 * bl.prox, bl.pan)
                    audioController.playSweep(f * 0.78, f * 1.1, 0.16, 'triangle', 0.022 * bl.prox, bl.pan, 0.13)
                    if (e.kind === 'wizard') say('THE WIZARD LOSES YOU')
                } else if (e.type === 'zap') {
                    // #1764 item 7 stage 3: lightning crashes WHERE it strikes —
                    // the crack tilts to the strike's side, and a bolt over the
                    // shoulder reads longer and softer, like the wizfire law.
                    const bz = castBearing(gs, e.x, e.y)
                    audioController.playNoise(0.16, (bz.behind ? 0.07 : 0.09) * bz.prox, bz.pan)
                    audioController.playSweep(1500, 260, 0.2, 'square', (bz.behind ? 0.045 : 0.06) * bz.prox, bz.pan)
                    audioController.playTone(210, 0.26, 'triangle', 0.028 * bz.prox, 0.14, bz.pan)
                    audioController.playTone(140, 0.4, 'triangle', 0.016 * bz.prox, 0.3, bz.pan)
                } else if (e.type === 'heal') {
                    audioController.playTone(660, 0.09, 'sine', 0.06)
                    audioController.playTone(880, 0.14, 'sine', 0.06, 0.09)
                }
                else if (e.type === 'learn') {
                    audioController.playTone(523, 0.09, 'square', 0.06)
                    audioController.playTone(659, 0.09, 'square', 0.06, 0.09)
                    audioController.playTone(784, 0.14, 'square', 0.06, 0.18)
                    say(`${spellById(e.id).name} LEARNED!`)
                } else if (e.type === 'equip') {
                    // Any equip (keys, pad or the touch spellbook) names its spell.
                    audioController.playTone(540, 0.04, 'triangle', 0.045)
                    audioController.playTone(760, 0.06, 'triangle', 0.04, 0.05)
                    say(spellById(e.id)?.name ?? 'SPELL READY')
                } else if (e.type === 'fizzle') {
                    audioController.playSweep(420, 130, 0.24, 'triangle', 0.06)
                    say('THE SPELL ELUDES YOU')
                } else if (e.type === 'wetFizzle') {
                    // #1764 item 4 stage 3: a drowned flame — a short low hiss and
                    // a dying bubble; the refusal costs nothing, so the sound is small.
                    audioController.playNoise(0.18, 0.05)
                    audioController.playSweep(240, 60, 0.22, 'triangle', 0.04)
                    say('FIRE DROWNS UNDER THE SEA')
                } else if (e.type === 'bookOpen') {
                    // #1764 item 1: the castle's book — a page turn and a low chord
                    audioController.playTone(392, 0.1, 'triangle', 0.06)
                    audioController.playTone(523, 0.16, 'triangle', 0.05, 0.08)
                    say('THE SPELL BOOK')
                } else if (e.type === 'bookClose') {
                    audioController.playTone(523, 0.08, 'triangle', 0.05)
                    audioController.playTone(392, 0.12, 'triangle', 0.05, 0.06)
                } else if (e.type === 'bookNo') {
                    audioController.playTone(120, 0.14, 'square', 0.05)
                    say('THE BOOK LIES AT YOUR CASTLE')
                } else if (e.type === 'page') {
                    audioController.playTone(660, 0.03, 'triangle', 0.035)
                } else if (e.type === 'boom') {
                    audioController.playNoise(0.28, 0.11)
                    audioController.playTone(70, 0.18, 'square', 0.07)
                    audioController.playTone(58, 0.28, 'square', 0.032, 0.15)
                    audioController.playTone(46, 0.42, 'square', 0.018, 0.32)
                    shake = Math.max(shake, 4)
                } else if (e.type === 'volcano') {
                    // The ground tears open: a long sub-bass rumble under the
                    // boom chorus, the longest shake the carpet ever feels.
                    audioController.playNoise(0.9, 0.12)
                    audioController.playSweep(90, 34, 1.1, 'sawtooth', 0.1)
                    audioController.playTone(41, 0.9, 'square', 0.05, 0.25)
                    shake = 10
                    say('THE EARTH OPENS — A VOLCANO RISES')
                } else if (e.type === 'shatter') {
                    // The payoff: everything alive in the ring went at once — a
                    // glass bell cascade, no dirt, no fire. Clean death rings.
                    audioController.playNoise(0.08, 0.05)
                    audioController.playTone(1560, 0.1, 'sine', 0.05)
                    audioController.playTone(1170, 0.14, 'sine', 0.045, 0.07)
                    audioController.playTone(880, 0.22, 'sine', 0.04, 0.15)
                    say('SHATTER — THE CREATURES FALL')
                } else if (e.type === 'raise') {
                    // The ground answers: a deep upward swell and a dust shake.
                    audioController.playSweep(55, 150, 0.5, 'sawtooth', 0.09)
                    audioController.playNoise(0.3, 0.05)
                    shake = Math.max(shake, 4)
                    say('THE GROUND RISES')
                } else if (e.type === 'dissolve') {
                    // The land giving way: a long drown-undertow under the
                    // splash, and the sea claims the map from here on.
                    audioController.playNoise(0.5, 0.1)
                    audioController.playSweep(180, 44, 0.8, 'sine', 0.08)
                    shake = Math.max(shake, 5)
                    say('THE LAND DISSOLVES — THE SEA FLOODS IN')
                } else if (e.type === 'crumble') {
                    // #1697: the ground finishes dropping and says so. Routed on
                    // the muffle bus (#1612) — one-shot SFX bypass that bus, so
                    // an unmuffled thud would cut the veil's hush; these are
                    // heard *through* the carpet while veiled. Size scales the
                    // note, proximity scales everything: distant casts land silent.
                    const f = crumbleFeel(gs, e)
                    if (f.shake > 0.3) shake = Math.max(shake, f.shake)
                    if (f.vol > 0.03) {
                        const size = Math.min(1, e.mag / 12)
                        if (e.kind === 'dissolve') {
                            // the sea pouring into a new wound: a glide down into
                            // a thick low glug
                            audioController.ambSweep(300, 70, 0.42, 'sine', 0.1 * f.vol)
                            audioController.ambTone(88, 0.12, 'triangle', 0.07 * f.vol, 0.18)
                        } else {
                            // sub-bass thud: bigger craters sit lower and longer
                            audioController.ambTone(66 - size * 24, 0.14 + size * 0.24, 'square', 0.11 * f.vol)
                            audioController.ambTone(41 - size * 8, 0.3 + size * 0.3, 'square', 0.05 * f.vol, 0.08)
                        }
                    }
                } else if (e.type === 'dissolveHut') {
                    // A hut swallowed whole: one muffled gulp of water.
                    audioController.playSweep(300, 90, 0.22, 'triangle', 0.05)
                    audioController.playNoise(0.1, 0.04)
                } else if (e.type === 'clone') {
                    // The payoff: every ring it caught stands twice. One rising
                    // jade pair per copy (capped so a full ring stays musical,
                    // not noisy), then the world's verdict in words.
                    const n = Math.min(e.count, 4)
                    for (let k = 0; k < n; k++) {
                        audioController.playSweep(520 + k * 110, 1040 + k * 130, 0.14, 'triangle', 0.045, k * 0.07)
                    }
                    if (e.count > 0) {
                        say(e.count === 1 ? 'A CREATURE STANDS TWICE' : `CLONE — ${e.count} CREATURES DOUBLED`)
                        shake = Math.max(shake, 2)
                    } else {
                        say('THE MIRROR FINDS NOTHING HERE')
                    }
                } else if (e.type === 'wizHit') {
                    audioController.playTone(240, 0.07, 'square', 0.06)
                } else if (e.type === 'wizardDown') {
                    audioController.playNoise(0.5, 0.12)
                    audioController.playSweep(300, 50, 0.7, 'sawtooth', 0.09)
                    shake = 8
                    say('THE RIVAL WIZARD FALLS — HIS TREASURE SCATTERS')
                } else if (e.type === 'towerDown') {
                    audioController.playNoise(0.55, 0.12)
                    audioController.playTone(60, 0.3, 'square', 0.08)
                    shake = Math.max(shake, 6)
                    say('THE WIZARD\'S TOWER TOPPLES')
                } else if (e.type === 'wizGrow') {
                    // #1764: rising works heard before they're read — a low,
                    // unequal two-note hoist and the announcement.
                    audioController.playTone(196, 0.12, 'square', 0.05)
                    audioController.playTone(233, 0.18, 'square', 0.05, 0.12)
                    say(`THE RIVAL WIZARD FORTIFIES — STAGE ${e.n}`)
                } else if (e.type === 'coven') {
                    // #1764 stage 1: the original's five — name the number honestly.
                    say(`THE COVEN RISES — ${e.n} OTHER WIZARDS HOLD THIS WORLD`)
                    audioController.playSweep(140, 220, 0.5, 'triangle', 0.05)
                } else if (e.type === 'sibGrow') {
                    audioController.playTone(196, 0.12, 'square', 0.04)
                    audioController.playTone(233, 0.18, 'square', 0.04, 0.12)
                } else if (e.type === 'sibTopple') {
                    audioController.playNoise(0.5, 0.1)
                    audioController.playTone(60, 0.3, 'square', 0.07)
                } else if (e.type === 'sibDown') {
                    audioController.playNoise(0.5, 0.12)
                    audioController.playSweep(300, 50, 0.7, 'sawtooth', 0.09)
                    say('A SIBLING WIZARD FALLS — HIS HOARD SCATTERS')
                } else if (e.type === 'sibHoard') {
                    // #1764 stage 3: pearls drawn off the land into his castle —
                    // a rising hoard-shimmer, panned to where his site stands and
                    // softened by distance like every other cast cue (#1746).
                    const bh = castBearing(gs, e.x, e.y)
                    audioController.playSweep(620, 940, 0.16, 'triangle', 0.035 * bh.prox, bh.pan)
                } else if (e.type === 'towerFire') {
                    audioController.playSweep(520, 300, 0.08, 'triangle', 0.045)
                } else if (e.type === 'wizfire') {
                    // #1746 item 7: the bolt lights up the sky WHERE the wizard
                    // stands — the crack tilts to his side, and a cast from outside
                    // the nose reads longer and softer, heard over the shoulder.
                    const br = castBearing(gs, e.x, e.y)
                    audioController.playSweep(920, 380, br.behind ? 0.18 : 0.14, 'sawtooth',
                        (br.behind ? 0.04 : 0.05) * br.prox, br.pan)
                }
                else if (e.type === 'rocksling') { const bs = castBearing(gs, e.x, e.y); audioController.playNoise(0.07, 0.05 * bs.prox, bs.pan) }
                else if (e.type === 'bite') { const bk = castBearing(gs, e.x, e.y); audioController.playTone(170, 0.06, 'square', 0.05 * bk.prox, 0, bk.pan) }
                else if (e.type === 'hurt') {
                    audioController.playNoise(0.1, 0.07)
                    audioController.playTone(120, 0.09, 'square', 0.06)
                    hurtFlash = 8
                    shake = Math.max(shake, 3)
                } else if (e.type === 'shieldHit') audioController.playTone(980, 0.05, 'sine', 0.05)
                else if (e.type === 'respawn') {
                    audioController.playSweep(220, 540, 0.3, 'sine', 0.07)
                    say('THE CASTLE RESTORES YOU')
                } else if (e.type === 'stage') {
                    audioController.playTone(392, 0.1, 'square', 0.06)
                    audioController.playTone(523, 0.1, 'square', 0.06, 0.1)
                    audioController.playTone(659, 0.16, 'square', 0.06, 0.2)
                    say(`THE CASTLE GROWS — STAGE ${e.n}`)
                } else if (e.type === 'spawn') audioController.playTone(140, 0.1, 'triangle', 0.05)
                else if (e.type === 'win') {
                    audioController.playTone(523, 0.12, 'square', 0.07)
                    audioController.playTone(659, 0.12, 'square', 0.07, 0.12)
                    audioController.playTone(784, 0.12, 'square', 0.07, 0.24)
                    audioController.playTone(1046, 0.34, 'square', 0.07, 0.36)
                    say('EQUILIBRIUM RESTORED')
                    finish(true)
                } else if (e.type === 'dead') {
                    audioController.playSweep(320, 40, 1, 'sawtooth', 0.1)
                    say('THE CARPET FALLS…')
                    finish(false)
                } else if (e.type === 'deny' || e.type === 'nomana') {
                    audioController.playTone(90, 0.06, 'square', 0.05)
                    if (e.type === 'nomana') say('NOT ENOUGH MANA')
                }
            }
        }

        const doSim = (inp) => {
            step(gs, inp)
            const evts = gs.events.splice(0)
            if (renderer) renderer.handleEvents(evts, gs)
            handleEvents(evts)
        }

        const tickDemo = () => {
            upHold = 0; boostOn = false; boostPrev = false
            if (gs.end || demoT > 2600) { demoSeed = (demoSeed * 31 + 17) % 9973; gs = makeGame(demoSeed); demoT = 0 }
            demoT++
            const ap = autopilot(gs)
            eff.l = !!ap.left; eff.r = !!ap.right; eff.u = !!ap.up; eff.d = !!ap.down
            doSim(ap)
            // #2568: quiet-spell cadence — when no beat owns the caption line,
            // the core rules cycle through it ONE at a time.
            const nowMs = performance.now()
            if (nowMs >= attractCapUntil.current) {
                attractFb.current = (attractFb.current + 1) % FALLBACKS.length
                setAttractCap(FALLBACKS[attractFb.current])
                attractCapUntil.current = nowMs + FALLBACK_MS
            }
        }

        const doFrameSim = () => {
            const sc = screenRef.current
            if (sc === 'attract') { tickDemo(); return }
            if (sc !== 'play') return
            upHold = keys.u ? upHold + 1 : 0
            boostOn = boostKey || upHold >= 24
            let castL = throwL, castR = throwR
            if (watchingRef.current && !gs.end) {
                // #1637 WATCH: sim.js's autopilot takes the carpet — the same
                // closed-loop brain the attract demo flies and carpetcheck wins
                // all three worlds with, 60 seeds deep. It re-decides from LIVE
                // state every tick, so a watched run is a real run, not a replay.
                const ap = autopilot(gs)
                eff.l = !!ap.left; eff.r = !!ap.right; eff.u = !!ap.up; eff.d = !!ap.down
                boostOn = !!ap.boost
                castL = !!ap.a; castR = !!ap.b
            } else {
                eff.l = keys.l; eff.r = keys.r; eff.u = keys.u; eff.d = keys.d
            }
            // #1612 item 4: while veiled the world bed is heard through the carpet.
            audioController.setMuffle(muffleOf(gs))
            if (boostOn && !boostPrev) audioController.ambSweep(220, 520, 0.22, 'sine', 0.05)
            if (boostOn && gs.tick % 12 === 0) audioController.ambNoise(0.06, 0.02)
            const bed = ambBed(gs.level) // #2449 item 5: the bed deepens with the arc
            if (gs.tick % bed.period === 0) audioController.ambSweep(bed.f0, bed.f1, bed.dur, 'sine', boostOn ? 0.028 : 0.015)
            if (bankHum > 0) {
                if (gs.tick % 9 === 0) audioController.ambTone(98 + (gs.tick % 3) * 7, 0.2, 'sine', 0.022)
                bankHum--
            }
            if (gs.tick % 170 === 0) {
                const near = gs.monsters.find((m) => m.kind !== 'cow' &&
                    Math.hypot(((m.x - gs.x + MAP / 2) % MAP + MAP) % MAP - MAP / 2, ((m.y - gs.y + MAP / 2) % MAP + MAP) % MAP - MAP / 2) < 95)
                if (near) {
                    // #1764 item 7 stage 3: the growl bed is a VOICE — it stands
                    // where the creature stands, behind the veil's low-pass.
                    // Stage 4: and it growls as LOUD as it is far — a distant
                    // giant rumbles at the floor, one at your back fills it.
                    const bg = castBearing(gs, near.x, near.y)
                    audioController.ambTone(near.kind === 'giant' ? 44 : 62, 0.34, 'sawtooth', 0.026 * bg.prox, 0, bg.pan)
                    audioController.ambTone(near.kind === 'giant' ? 33 : 47, 0.5, 'sawtooth', 0.016 * bg.prox, 0.2, bg.pan)
                }
            }
            boostPrev = boostOn
            doSim({
                left: eff.l, right: eff.r, up: eff.u, down: eff.d,
                castL, castR, boost: boostOn,
            })
            throwL = throwR = false
        }

        const paintCarpetAndHands = (bk = 0) => {
            const sway = (eff.r ? 3 : 0) + (eff.l ? -3 : 0) + bk * 26 // #1637: follows the FLOWN pad
            const bob = Math.sin(gs.tick * 0.09) * 1.5
            // The veil (#1610): while invisible the carpet and hands shimmer
            // at ghost alpha; VA is 1 whenever the veil is down.
            const VA = gs.invis > 0 ? 0.35 + Math.sin(gs.tick * 0.25) * 0.08 : 1
            ctx.globalAlpha = VA
            if (boostOn) {
                ctx.globalAlpha = 0.3 * VA
                ctx.fillStyle = '#dfe8f5'
                for (let i = 0; i < 4; i++) {
                    const yy = 40 + ((gs.tick * 3 + i * 37) % (H - HUD_H - 52))
                    ctx.fillRect(6 + i * 5, yy, 1, 7)
                    ctx.fillRect(W - 7 - i * 5, yy + 11, 1, 7)
                }
                ctx.globalAlpha = VA
            }
            const stretch = boostOn ? 4 : 0
            const flut = boostOn ? 2.3 : 1.1
            const flapL = Math.sin(gs.tick * 0.26) * flut
            const flapR = Math.sin(gs.tick * 0.26 + Math.PI) * flut
            const baseY = H - HUD_H
            // #5782: the carpet's front edge is ONE shallow curve from corner to
            // corner over a BLUNT nose (a pointed ridge read as a tent; the old
            // twin triangles read as two roofs). Bank lifts one corner and dips
            // the other, flap ripples the edge, boost stretches the nose away.
            // Sky-light on the far pile fading to hem shadow is what separates
            // "carpet at a grazing angle" from a flat wall.
            const noseY = baseY - 26 - stretch + bob * 0.5
            const cLY = baseY - 9 - bk * 6 + flapL * 0.6
            const cRY = baseY - 9 + bk * 6 + flapR * 0.6
            const p0x = 14 + sway, p1x = 160 + sway, p2x = 306 + sway
            const edge = (dy) => {
                ctx.beginPath()
                ctx.moveTo(p0x, cLY + dy)
                ctx.quadraticCurveTo(70 + sway, baseY - 13 + dy - bk * 3, 132 + sway, noseY + 2 + dy + flapL * 0.4)
                ctx.quadraticCurveTo(p1x, noseY - 3 + dy, 188 + sway, noseY + 2 + dy + flapL * 0.4)
                ctx.quadraticCurveTo(250 + sway, baseY - 13 + dy + bk * 3, p2x, cRY + dy)
            }
            // y along the leading edge: the parabola through (p0,cL)-(p1,nose)-
            // (p2,cR). Fringe, nap and wear all hang off it.
            const arcY = (x) => {
                const u = (x - p0x) / (p2x - p0x)
                const l0 = (u - 0.5) * (u - 1) / 0.5
                const l1 = u * (u - 1) / -0.25
                const l2 = u * (u - 0.5) / 0.5
                return cLY * l0 + noseY * l1 + cRY * l2
            }
            const carpetHash = (n) => { const s = Math.sin(n) * 43758.5453; return s - Math.floor(s) }
            ctx.beginPath()
            edge(0)
            ctx.lineTo(p2x, baseY); ctx.lineTo(p0x, baseY); ctx.closePath()
            const field = ctx.createLinearGradient(0, noseY - 2, 0, baseY)
            field.addColorStop(0, '#9c2733')
            field.addColorStop(0.45, '#8a1f28')
            field.addColorStop(1, '#571219')
            ctx.fillStyle = field
            ctx.fill()
            // ART pass (#8213 gap 2): the hero element carries the craft. All
            // interior detail is clipped to the field path above: a plain weave
            // (fanned warp + staggered weft rows in perspective), pile-nap
            // striations with a sky sheen on the far pile and curl shadow at
            // the sides, and worn patterning — abraded patches where the dye
            // has rubbed to the base cloth. Same edge()/arcY() geometry as the
            // old band: silhouette, trim line and hands untouched. Draw-side only.
            ctx.save()
            ctx.beginPath()
            edge(0)
            ctx.lineTo(p2x, baseY); ctx.lineTo(p0x, baseY); ctx.closePath()
            ctx.clip()
            // weft: rows follow the edge curve, spacing widening toward the hem
            // (perspective compression at the far edge); dashed so adjacent
            // rows stagger over/under the warp like a plain weave.
            ctx.lineWidth = 1
            for (let r = 0; r < 6; r++) {
                const dy = 3 + r * 1.9 + r * r * 0.62
                ctx.strokeStyle = r % 2 ? 'rgba(30, 4, 9, 0.30)' : 'rgba(46, 8, 14, 0.34)'
                ctx.setLineDash([4, 3])
                ctx.lineDashOffset = r * 2.5
                edge(dy); ctx.stroke()
                ctx.setLineDash([])
                ctx.strokeStyle = 'rgba(206, 106, 88, 0.10)'
                edge(dy + 1); ctx.stroke()
            }
            // warp: threads run hem-to-nose, fanning toward the vanishing point
            // above the nose so the field reads as depth, not a wall.
            for (let x = p0x + 3; x < p2x - 1; x += 5) {
                const t = (x - 160 - sway) / 150
                ctx.strokeStyle = ((x - p0x) / 5) % 2 ? 'rgba(40, 6, 12, 0.30)' : 'rgba(196, 96, 80, 0.13)'
                ctx.beginPath()
                ctx.moveTo(x, baseY + 2)
                ctx.lineTo(160 + sway + t * 82, noseY + 1)
                ctx.stroke()
            }
            // pile nap: short striations per column, deterministic (no swim) —
            // light on the sky-facing side of each tuft, shadow in its lee.
            for (let x = p0x + 2; x < p2x - 2; x += 3) {
                const h1 = carpetHash(x * 12.9898)
                const y0 = arcY(x) + 4 + h1 * 6
                ctx.strokeStyle = h1 > 0.5 ? 'rgba(216, 122, 96, 0.12)' : 'rgba(24, 3, 7, 0.14)'
                ctx.beginPath()
                ctx.moveTo(x, y0)
                ctx.lineTo(x + (h1 - 0.5) * 1.6, y0 + 3 + h1 * 4)
                ctx.stroke()
            }
            // sky sheen on the far pile + curl shadow at the sides: the light
            // model that separates "carpet at a grazing angle" from flat fill.
            ctx.strokeStyle = 'rgba(236, 152, 118, 0.16)'
            ctx.lineWidth = 3.5
            edge(5); ctx.stroke()
            ctx.strokeStyle = 'rgba(255, 196, 150, 0.10)'
            ctx.lineWidth = 1.5
            edge(2.5); ctx.stroke()
            ctx.lineWidth = 1
            let cg = ctx.createLinearGradient(p0x, 0, p0x + 46, 0)
            cg.addColorStop(0, 'rgba(20, 2, 6, 0.34)')
            cg.addColorStop(1, 'rgba(20, 2, 6, 0)')
            ctx.fillStyle = cg
            ctx.fillRect(p0x, noseY - 4, 46, baseY - noseY + 6)
            cg = ctx.createLinearGradient(p2x, 0, p2x - 46, 0)
            cg.addColorStop(0, 'rgba(20, 2, 6, 0.34)')
            cg.addColorStop(1, 'rgba(20, 2, 6, 0)')
            ctx.fillStyle = cg
            ctx.fillRect(p2x - 46, noseY - 4, 46, baseY - noseY + 6)
            // wear: abraded patches where heels have rubbed the pile to the base
            // cloth — desaturated dust with scratch ticks across each.
            const wear = (wx, wy, rx, ry, sd) => {
                const x = p0x + wx * (p2x - p0x)
                const y = arcY(x) + wy
                const g = ctx.createRadialGradient(x, y, 0.5, x, y, rx)
                g.addColorStop(0, 'rgba(206, 142, 112, 0.30)')
                g.addColorStop(0.65, 'rgba(178, 108, 92, 0.16)')
                g.addColorStop(1, 'rgba(178, 108, 92, 0)')
                ctx.save()
                ctx.translate(x, y)
                ctx.scale(1, ry / rx)
                ctx.fillStyle = g
                ctx.beginPath()
                ctx.arc(0, 0, rx, 0, Math.PI * 2)
                ctx.fill()
                ctx.restore()
                ctx.strokeStyle = 'rgba(232, 178, 148, 0.22)'
                for (let i = 0; i < 3; i++) {
                    const a = carpetHash(sd + i * 7.3) * Math.PI
                    ctx.beginPath()
                    ctx.moveTo(x - Math.cos(a) * rx * 0.7, y - Math.sin(a) * ry * 0.5)
                    ctx.lineTo(x + Math.cos(a) * rx * 0.7, y + Math.sin(a) * ry * 0.5)
                    ctx.stroke()
                }
            }
            wear(0.26, 9, 13, 5, 3.1)
            wear(0.58, 13, 16, 6, 9.7)
            wear(0.83, 7, 10, 4, 5.9)
            ctx.restore()
            // centre medallion: a gold diamond motif breaks the flat field —
            // dashed and half-faded: traffic has worn it (gap 2 wear).
            ctx.strokeStyle = 'rgba(216, 168, 64, 0.55)'
            ctx.setLineDash([5, 2.5])
            ctx.beginPath()
            ctx.moveTo(160 + sway, baseY - 17)
            ctx.lineTo(169 + sway, baseY - 12)
            ctx.lineTo(160 + sway, baseY - 7)
            ctx.lineTo(151 + sway, baseY - 12)
            ctx.closePath()
            ctx.stroke()
            ctx.setLineDash([])
            ctx.strokeStyle = 'rgba(216, 168, 64, 0.28)'
            ctx.beginPath()
            ctx.moveTo(160 + sway, baseY - 15)
            ctx.lineTo(166 + sway, baseY - 12)
            ctx.lineTo(160 + sway, baseY - 9)
            ctx.lineTo(154 + sway, baseY - 12)
            ctx.closePath()
            ctx.stroke()
            // trim: gold band along the edge with a light thread on its crest,
            // worn through at three spots where fringe roots pull free.
            ctx.strokeStyle = '#d8a840'
            ctx.lineWidth = 2
            edge(0); ctx.stroke()
            ctx.strokeStyle = '#f2d489'
            ctx.lineWidth = 0.8
            edge(-1); ctx.stroke()
            ctx.fillStyle = '#8a1f28'
            for (const u of [0.2, 0.46, 0.79]) {
                const x = p0x + u * (p2x - p0x)
                ctx.beginPath()
                ctx.moveTo(x - 2, arcY(x) - 1.5)
                ctx.lineTo(x + 2, arcY(x) - 1)
                ctx.lineTo(x + 1.4, arcY(x) + 2)
                ctx.lineTo(x - 1.6, arcY(x) + 1.6)
                ctx.closePath()
                ctx.fill()
            }
            ctx.lineWidth = 1
            // fringe: knotted tassels hang BELOW the leading edge over the field
            // (past it they read as spikes), swaying with the flap. Each is a
            // knot plus three strands, root-dark and tip-light.
            for (let x = p0x + 8; x < p2x - 6; x += 9) {
                const w = Math.sin(gs.tick * 0.26 + x * 0.11) * 0.8
                const ay = arcY(x) + 2
                ctx.fillStyle = '#8a6420'
                ctx.fillRect(x + w * 0.4, ay, 2, 2)
                for (let s = 0; s < 3; s++) {
                    const sw = Math.sin(gs.tick * 0.26 + x * 0.11 + s * 1.7) * 0.9
                    ctx.strokeStyle = s === 1 ? '#e8c860' : '#c99a38'
                    ctx.beginPath()
                    ctx.moveTo(x + w * 0.4 + 0.5 + s * 0.7, ay + 2)
                    ctx.lineTo(x + w * 0.4 + 0.5 + s * 0.7 + sw, ay + 5.5 + (s === 1 ? 1 : 0))
                    ctx.stroke()
                }
            }
            // hands gripping the side of the pile: fingers curl OVER the gold
            // trim, forearm widens toward the hem so it reads as reaching from
            // the rider (a uniform column mid-field read as a planted post).
            const handY = (fl) => baseY - 19 + (fl > 0 ? -4 - fl : 0)
            const hand = (hx, fl) => {
                const hy = handY(fl)
                const hxx = hx + sway
                ctx.fillStyle = '#43307a'
                ctx.beginPath()
                ctx.moveTo(hxx + 3, hy + 6)
                ctx.lineTo(hxx + 13, hy + 6)
                ctx.lineTo(hxx + 16, baseY)
                ctx.lineTo(hxx, baseY)
                ctx.closePath()
                ctx.fill()
                ctx.fillStyle = '#d8a840'
                ctx.fillRect(hxx + 2, hy + 5, 12, 2)
                ctx.fillStyle = '#caa888'
                ctx.fillRect(hxx + 2, hy, 12, 5)
                ctx.fillStyle = 'rgba(90, 55, 40, 0.5)'
                ctx.fillRect(hxx + 6, hy + 1, 1, 3)
                ctx.fillRect(hxx + 9, hy + 1, 1, 3)
                ctx.fillStyle = 'rgba(90, 55, 40, 0.55)'
                ctx.fillRect(hxx + 2, hy + 4, 12, 1)
                return [hxx + 8, hy]
            }
            const [lhx, lhy] = hand(52, flashL)
            const [rhx, rhy] = hand(240, flashR)
            const orbL = gs.hands.L ? SPELL_COLORS[gs.hands.L] : null
            const orbR = gs.hands.R ? SPELL_COLORS[gs.hands.R] : null
            if (flashL > 0 && orbL) { ctx.fillStyle = orbL; ctx.beginPath(); ctx.arc(lhx, lhy - 2, 3.4, 0, Math.PI * 2); ctx.fill() }
            if (flashR > 0 && orbR) { ctx.fillStyle = orbR; ctx.beginPath(); ctx.arc(rhx, rhy - 2, 3.4, 0, Math.PI * 2); ctx.fill() }
            const orbReady = (id, cool) => id && cool <= 0 && gs.mana >= (spellById(id)?.cost ?? 99)
            if (!(flashL > 0) && orbReady(gs.hands.L, gs.coolL)) {
                ctx.globalAlpha = (0.4 + Math.sin(gs.tick * 0.15) * 0.12) * VA
                ctx.fillStyle = orbL; ctx.beginPath(); ctx.arc(lhx, lhy - 2, 2.4, 0, Math.PI * 2); ctx.fill()
                ctx.globalAlpha = VA
            }
            if (!(flashR > 0) && orbReady(gs.hands.R, gs.coolR)) {
                ctx.globalAlpha = (0.4 + Math.sin(gs.tick * 0.15 + 2) * 0.12) * VA
                ctx.fillStyle = orbR; ctx.beginPath(); ctx.arc(rhx, rhy - 2, 2.4, 0, Math.PI * 2); ctx.fill()
                ctx.globalAlpha = VA
            }
            if (gs.heldEnt) {
                ctx.fillStyle = '#58e8d8'
                ctx.beginPath(); ctx.arc(W / 2, H - HUD_H - 30 + Math.sin(gs.tick * 0.2), 4, 0, Math.PI * 2); ctx.fill()
                ctx.fillStyle = '#9a6a3a'
                ctx.beginPath(); ctx.arc(W / 2, H - HUD_H - 30 + Math.sin(gs.tick * 0.2), 2.4, 0, Math.PI * 2); ctx.fill()
            }
            ctx.fillStyle = '#e8e8f0'
            ctx.fillRect(W / 2 - 5, HORIZON + 16, 2, 1)
            ctx.fillRect(W / 2 + 3, HORIZON + 16, 2, 1)
            ctx.fillRect(W / 2, HORIZON + 13, 1, 2)
            if (gs.shield > 0) {
                ctx.globalAlpha = (0.25 + Math.sin(gs.tick * 0.2) * 0.1) * VA
                ctx.strokeStyle = '#58c8ff'
                ctx.lineWidth = 1
                ctx.beginPath(); ctx.ellipse(W / 2, H - HUD_H - 24, 46, 26, 0, 0, Math.PI * 2); ctx.stroke()
            }
            ctx.globalAlpha = 1
        }

        const paintHud = () => {
            const y0 = H - HUD_H
            const g = ctx.createLinearGradient(0, y0, 0, H)
            g.addColorStop(0, '#2c3678')
            g.addColorStop(1, '#161c48')
            ctx.fillStyle = g
            ctx.fillRect(0, y0, W, HUD_H)
            ctx.fillStyle = '#46529a'
            ctx.fillRect(0, y0, W, 1)
            ctx.fillStyle = '#0e1230'
            ctx.fillRect(0, H - 1, W, 1)
            for (let i = 6; i < W; i += 24) {
                ctx.fillStyle = '#5a66aa'
                ctx.fillRect(i, y0 + 2, 1, 1)
            }
            // radar
            ctx.fillStyle = '#0e1a38'
            ctx.beginPath(); ctx.arc(17, y0 + 14, 11, 0, Math.PI * 2); ctx.fill()
            ctx.strokeStyle = '#5a66aa'
            ctx.stroke()
            if (gs.invis > 0) {
                // Veil cue (#1612): the radar reads cyan behind the veil — tinted
                // glass plus a sweeping arc, so "they cannot see you" shows at a glance.
                ctx.fillStyle = 'rgba(168, 236, 255, 0.10)'
                ctx.beginPath(); ctx.arc(17, y0 + 14, 10, 0, Math.PI * 2); ctx.fill()
                const sweep = gs.tick * 0.07
                ctx.strokeStyle = '#a8ecff'
                ctx.lineWidth = 1
                for (let k = 0; k < 3; k++) {
                    ctx.globalAlpha = 0.5 - k * 0.15
                    ctx.beginPath()
                    ctx.moveTo(17, y0 + 14)
                    ctx.arc(17, y0 + 14, 10, sweep - k * 0.55, sweep - k * 0.55 + 0.16)
                    ctx.closePath(); ctx.stroke()
                }
                ctx.globalAlpha = 1
            }
            const sc = 11 / 240
            const dot = (wx, wy, col, sz = 1) => {
                const dx = ((wx - gs.x + MAP / 2) % MAP + MAP) % MAP - MAP / 2
                const dy = ((wy - gs.y + MAP / 2) % MAP + MAP) % MAP - MAP / 2
                const fwd = dx * Math.cos(gs.yaw) + dy * Math.sin(gs.yaw)
                const side = -dx * Math.sin(gs.yaw) + dy * Math.cos(gs.yaw)
                const rx = 17 + side * sc, ry = y0 + 14 - fwd * sc
                if ((rx - 17) ** 2 + (ry - y0 - 14) ** 2 > 100) return
                ctx.fillStyle = col
                ctx.fillRect(rx - sz / 2, ry - sz / 2, sz, sz)
            }
            for (const p of gs.pearls) if (p.alive) dot(p.x, p.y, '#e8e0c0')
            for (const m of gs.monsters) dot(m.x, m.y, m.kind === 'cow' ? '#d8d0c0' : '#e05040', 1.6)
            for (const b of gs.books) if (!b.taken) dot(b.x, b.y, '#40e0d0')
            for (const hs of gs.huts) dot(hs.x, hs.y, hs.dead ? '#5a5262' : hs.ally ? '#ffd84a' : '#c89040', 1.2)
            for (const fm of gs.fireMarks) dot(fm.x, fm.y, '#ff5030', 1.6)
            dot(gs.castle.x, gs.castle.y, '#ffd84a', 2.4)
            if (gs.wizard.alive) dot(gs.wizard.x, gs.wizard.y, '#c060ff', 2.4)
            if (gs.sibs) for (const sb of gs.sibs) if (sb.alive) dot(sb.x, sb.y, '#c060ff', 1.8) // #1764 stage 1: the coven shows on the radar

            // vault bar (banked mana = the score) + carried pouch
            ctx.fillStyle = '#0e1a38'
            ctx.fillRect(34, y0 + 6, 130, 7)
            const fill = Math.min(1, gs.bank / gs.quota)
            ctx.fillStyle = '#e8b830'
            ctx.fillRect(35, y0 + 7, 128 * fill, 5)
            ctx.fillStyle = '#0e1a38'
            for (let q = 1; q < 5; q++) ctx.fillRect(34 + (130 * q) / 5, y0 + 6, 1, 7)
            const seg = Math.min(5, Math.floor(fill * 5))
            if (seg > prevSeg) { if (prevSeg >= 0) vaultFlash = 8; bedRise() /* #11682 the bed rises with the vault */; prevSeg = seg }
            else if (seg < prevSeg) prevSeg = seg
            if (vaultFlash > 0) {
                ctx.globalAlpha = (vaultFlash / 8) * 0.8
                ctx.fillStyle = '#fff'
                ctx.fillRect(35, y0 + 7, 128 * fill, 5)
                ctx.globalAlpha = 1
                vaultFlash--
            }
            ctx.fillStyle = '#ffd860'
            ctx.font = '6px monospace'
            ctx.fillText(`VAULT ${Math.floor(gs.bank)}/${gs.quota}`, 34, y0 + 21)
            ctx.fillStyle = '#0e1a38'
            ctx.fillRect(170, y0 + 6, 34, 7)
            ctx.fillStyle = '#f0d060'
            ctx.fillRect(171, y0 + 7, 32 * Math.min(1, gs.mana / 40), 5)
            // #1764 stage 2 — the prisoner chip: while someone rides the
            // carpet, their tunic (the same three as the lanes) wears the
            // right of the carry bar — the load is a person, not just mana.
            if (gs.prisoner) {
                ctx.fillStyle = ['#8a4a3a', '#5a6a8a', '#6a7a4a'][gs.prisoner.v % 3]
                ctx.fillRect(207, y0 + 7, 6, 5)
                ctx.strokeStyle = '#ffe9a0'
                ctx.strokeRect(206.5, y0 + 6.5, 7, 6)
            }
            ctx.fillStyle = '#ffe9a0'
            ctx.fillText(`CARRY ${Math.floor(gs.mana)}`, 168, y0 + 21)
            ctx.fillStyle = 'rgba(232, 200, 96, 0.85)'
            ctx.font = '7px monospace'
            ctx.fillText(`WORLD ${gs.level + 1}/${LEVELS.length}`, 6, 12)
            // #1790 glasses reminder: two colored pips, red-over-cyan, when the
            // anaglyph is live. Small, top-left, out of the radar's way.
            // #1764 item 8: line mode is not colour-coded — it wears a striped
            // pip pair (two eyes, alternating lines) instead of red/cyan.
            if (stereo) {
                ctx.fillStyle = 'rgba(14, 26, 56, 0.8)'
                ctx.fillRect(5, 15, 30, 8)
                if (stereoMode === 'interlace') {
                    ctx.fillStyle = '#e8e8f0'
                    ctx.fillRect(8, 17, 2, 4)
                    ctx.fillRect(12, 17, 2, 4)
                    ctx.fillStyle = '#5878b8'
                    ctx.fillRect(10, 17, 2, 4)
                    ctx.fillRect(14, 17, 2, 4)
                } else {
                    ctx.fillStyle = '#ff4848'
                    ctx.fillRect(8, 17, 4, 4)
                    ctx.fillStyle = '#48e0e0'
                    ctx.fillRect(14, 17, 4, 4)
                }
                ctx.fillStyle = '#ffd860'
                ctx.font = '5px monospace'
                ctx.fillText('3D', 21, 21)
                ctx.font = '7px monospace'
            }
            // hearts
            for (let i = 0; i < 5; i++) {
                const full = gs.hp >= (i + 1) * 20
                const half = !full && gs.hp > i * 20
                ctx.fillStyle = '#401018'
                ctx.fillRect(210 + i * 9, y0 + 5, 7, 6)
                ctx.fillStyle = full ? '#e83848' : half ? '#e83848' : 'transparent'
                if (full) ctx.fillRect(211 + i * 9, y0 + 6, 5, 4)
                else if (half) ctx.fillRect(211 + i * 9, y0 + 6, 2, 4)
            }
            ctx.fillStyle = '#ffd860'
            ctx.fillText('LIFE', 212, y0 + 21)
            // hands
            const slot = (x, id, cool, label) => {
                ctx.fillStyle = '#0e1a38'
                ctx.fillRect(x, y0 + 3, 14, 14)
                const ready = id && cool <= 0 && gs.mana >= (spellById(id)?.cost ?? 0)
                ctx.strokeStyle = ready ? '#ffd84a' : '#3a4478'
                ctx.strokeRect(x + 0.5, y0 + 3.5, 13, 13)
                if (id) drawSpellIcon(ctx, id, x + 7, y0 + 10, 4)
                ctx.fillStyle = '#8890c0'
                ctx.fillText(label, x + 5, y0 + 24)
            }
            slot(262, gs.hands.L, gs.coolL, 'A')
            slot(284, gs.hands.R, gs.coolR, 'X')
            // Spellbook tab (#1612): the original equipped hands by CLICKING the
            // HUD — this gold tab is that door for touch. Tapping it (or the two
            // hand slots) works on a phone; keys 1–8/Q stay as they were.
            {
                const [bx, by, bw, bh] = TAP.book
                ctx.fillStyle = '#0e1a38'
                ctx.fillRect(bx, by, bw, bh)
                ctx.strokeStyle = gs.book ? '#ffe9a0' : '#5a66aa'
                ctx.strokeRect(bx + 0.5, by + 0.5, bw - 1, bh - 1)
                ctx.fillStyle = gs.learned.length > 1 ? '#ffd860' : '#6a6fa0'
                ctx.fillRect(bx + 4, by + 3, 6, 10)
                ctx.fillRect(bx + 11, by + 3, 6, 10)
                ctx.fillStyle = '#0e1a38'
                ctx.fillRect(bx + 9, by + 3, 3, 10)
                ctx.fillStyle = gs.book ? '#ffe9a0' : '#8890c0'
                ctx.font = '5px monospace'
                ctx.fillText('SPELLS', bx + 20, by + 11)
                if (gs.learned.length > 1 && !gs.book) {
                    ctx.globalAlpha = 0.25 + Math.sin(gs.tick * 0.12) * 0.15
                    ctx.strokeStyle = '#ffd860'
                    ctx.strokeRect(bx - 0.5, by - 0.5, bw + 1, bh + 1)
                    ctx.globalAlpha = 1
                }
            }
            if (gs.book) {
                // The tray: all twelve spells, unlearned dimmed, left-hand pick
                // boxed gold; mana cost under each icon (green-gold when payable).
                const [tx, ty, tw, th] = TRAY
                ctx.fillStyle = 'rgba(14, 20, 60, 0.92)'
                ctx.fillRect(tx - 4, ty - 4, tw + 8, th + 8)
                ctx.strokeStyle = '#5a66aa'
                ctx.strokeRect(tx - 3.5, ty - 3.5, tw + 7, th + 7)
                ctx.fillStyle = '#8890c0'
                ctx.font = 'bold 6px monospace'
                ctx.fillText('LEFT HAND', tx, ty - 6)
                SPILLS.forEach((sp, i) => {
                    const known = gs.learned.includes(sp.id)
                    const cx = tx + i * 14 + 7
                    ctx.globalAlpha = known ? 1 : 0.3
                    if (known && gs.hands.L === sp.id) {
                        ctx.strokeStyle = '#ffd84a'
                        ctx.strokeRect(tx + i * 14 + 0.5, ty + 0.5, 13, th - 1)
                    }
                    drawSpellIcon(ctx, sp.id, cx, ty + 7, 4)
                    // #1646: costs at 7px bold (the 5px digits vanished at phone
                    // scale) plus a keycap row — 1–9,0 — so RAISE-on-0 is seen,
                    // not memorized.
                    ctx.fillStyle = known && gs.mana >= sp.cost ? '#ffe9a0' : '#6a6fa0'
                    ctx.font = 'bold 7px monospace'
                    ctx.textAlign = 'center'
                    ctx.fillText(String(sp.cost), cx, ty + 15)
                    ctx.fillStyle = '#9aa2cf'
                    ctx.font = 'bold 6px monospace'
                    ctx.fillText('1234567890-='[i], cx, ty + 21)
                    ctx.textAlign = 'left'
                    ctx.globalAlpha = 1
                })
            }
            // score — a small gold-on-navy badge in the world area's top-left,
            // under the WORLD line. (#1681) the 6px strip score at [298, W]
            // clipped the X hand slot's frame on the left and the canvas edge
            // on the right; the strip is already crowded, so the value gets its
            // own clean column — readable at phone scale, never a second message
            // (bar 6: this is a value, not a message). Hidden in attract: the
            // title screen narrates its own lines and re-seeds on every throw.
            if (screenRef.current !== 'attract') {
                const sc = String(gs.score).padStart(6, '0')
                const text = 'SCORE ' + sc
                ctx.font = '7px monospace'
                const w = text.length * 4.4 + 8
                ctx.fillStyle = 'rgba(14, 26, 56, 0.78)'
                ctx.fillRect(6, 24, w, 14)
                ctx.strokeStyle = '#5a66aa'
                ctx.strokeRect(6.5, 24.5, w - 1, 13)
                ctx.fillStyle = '#ffd860'
                ctx.textAlign = 'left'
                ctx.fillText(text, 10, 34)
            }
            // #2568: attract owns ONE caption line (attract.js narrates the
            // live demo) — the play-mode toast must not double-speak on the
            // title screen. Countdown still drains so a stale toast never
            // flashes the first frame of play.
            if (toast > 0 && screenRef.current !== 'attract') {
                // #11682: reserve the WATCH pill's column on the toast line. The
                // pill is DOM over the canvas (top-right); when its box overlaps
                // the toast's band in canvas space the line centres in what is
                // left and shrinks to fit it, so no tail is ever eaten. 9px glyphs
                // on a 24 baseline sit in canvas rows 15..26; the pill's box is
                // re-measured only when the layout or the pill's visibility moved.
                if (pillDirtyRef.current && layoutRef.current) {
                    pillDirtyRef.current = false
                    const L = layoutRef.current
                    const pr = pillRef.current && pillRef.current.getBoundingClientRect()
                    const wr = stageRef.current && stageRef.current.getBoundingClientRect()
                    let reserve = 0
                    if (pr && wr && pr.width) {
                        const pTop = (pr.top - wr.top - L.ty) / L.sc
                        const pH = pr.height / L.sc
                        if (pTop < 27 && pTop + pH > 14) reserve = Math.max(0, W - (pr.left - wr.left - L.lx) / L.sc + 6)
                    }
                    pillReserveRef.current = reserve
                }
                const a = toast > 120 ? 1 : toast / 120
                ctx.globalAlpha = a
                ctx.fillStyle = '#ffe9a0'
                const reserve = pillReserveRef.current
                const avail = W - reserve - 8
                let fs = 9
                ctx.font = 'bold 9px monospace'
                const tw = ctx.measureText(toastMsg).width
                if (tw > avail && avail > 40) { fs = Math.max(6, Math.floor((9 * avail) / tw)); ctx.font = `bold ${fs}px monospace` }
                ctx.textAlign = 'center'
                ctx.fillText(toastMsg, (W - reserve) / 2, 24)
                ctx.textAlign = 'left'
                ctx.globalAlpha = 1
            }
            if (!pausedRef.current && toast > 0) toast--
            if (gs.wizSlow > 0) {
                ctx.globalAlpha = 0.08
                ctx.fillStyle = '#8040ff'
                ctx.fillRect(0, 0, W, H - HUD_H)
                ctx.globalAlpha = 1
            }
            if (gs.invis > 0) {
                // a cold cyan ripple over the view + a veil-timer bar under the vault
                ctx.globalAlpha = 0.05 + Math.sin(gs.tick * 0.18) * 0.02
                ctx.fillStyle = '#a8ecff'
                ctx.fillRect(0, 0, W, H - HUD_H)
                ctx.globalAlpha = 1
                ctx.fillStyle = '#0e1a38'
                ctx.fillRect(34, y0 + 2, 130, 2)
                ctx.fillStyle = '#a8ecff'
                ctx.fillRect(35, y0 + 2, 128 * Math.min(1, gs.invis / INVIS_T), 1)
            }
            if (hurtFlash > 0) {
                ctx.globalAlpha = hurtFlash / 24
                ctx.fillStyle = '#e02030'
                ctx.fillRect(0, 0, W, H - HUD_H)
                ctx.globalAlpha = 1
                hurtFlash--
            }
            // #1764 item 1 — the castle's spell book. A full-surface page: the
            // world sits frozen behind it (step() holds while it is open), so
            // this is the only thing that moves — and it moves with the page,
            // not with the (frozen) sim tick.
            if (gs.spellBook) {
                ctx.fillStyle = 'rgba(7, 11, 32, 0.96)'
                ctx.fillRect(0, 0, W, H)
                ctx.strokeStyle = '#ffd860'
                ctx.strokeRect(1.5, 1.5, W - 3, H - 3)
                ctx.strokeStyle = '#5a66aa'
                ctx.strokeRect(4.5, 4.5, W - 9, H - 9)
                ctx.fillStyle = '#ffe9a0'
                ctx.font = 'bold 9px monospace'
                ctx.fillText('SPELL BOOK', 10, 14)
                ctx.fillStyle = '#8890c0'
                ctx.font = '6px monospace'
                ctx.textAlign = 'right'
                ctx.fillText('AT THE CASTLE', W - 10, 14)
                ctx.textAlign = 'left'
                // the two thumb page-columns get their chevrons
                ctx.fillStyle = 'rgba(255, 216, 96, 0.85)'
                ctx.font = 'bold 12px monospace'
                ctx.fillText('\u25C4', 20, H / 2 + 4)
                ctx.textAlign = 'right'
                ctx.fillText('\u25BA', W - 20, H / 2 + 4)
                ctx.textAlign = 'left'
                SPILLS.forEach((sp, i) => {
                    const y = BOOK.row0 + i * BOOK.rowH
                    const sel = i === gs.bookPage
                    const known = gs.learned.includes(sp.id)
                    if (sel) {
                        ctx.fillStyle = 'rgba(255, 216, 96, 0.16)'
                        ctx.fillRect(BOOK.colL, y, BOOK.colR - BOOK.colL, BOOK.rowH)
                        ctx.fillStyle = '#ffd860'
                        ctx.fillRect(2, y, 2, BOOK.rowH)
                        ctx.fillRect(W - 4, y, 2, BOOK.rowH)
                    }
                    drawSpellIcon(ctx, sp.id, 9, y + 6, 4)
                    ctx.fillStyle = known ? (sel ? '#ffe9a0' : '#dfe4ff') : '#5a6088'
                    ctx.font = sel ? 'bold 6px monospace' : '6px monospace'
                    ctx.fillText(known ? sp.name : '???', 18, y + 9)
                    ctx.fillStyle = '#9aa2cf'
                    ctx.font = '5px monospace'
                    ctx.fillText('1234567890-='[i], 150, y + 9)
                    if (gs.hands.L === sp.id && known) { ctx.fillStyle = '#ffd860'; ctx.font = 'bold 6px monospace'; ctx.fillText('L', 236, y + 9) }
                    if (gs.hands.R === sp.id && known) { ctx.fillStyle = '#7fd0ff'; ctx.font = 'bold 6px monospace'; ctx.fillText('R', 246, y + 9) }
                    ctx.textAlign = 'right'
                    ctx.fillStyle = known && gs.mana >= sp.cost ? '#ffe9a0' : '#6a6fa0'
                    ctx.font = 'bold 6px monospace'
                    ctx.fillText(known ? String(sp.cost) : '\u2014', 264, y + 9)
                    ctx.textAlign = 'left'
                })
                // the bottom band: arm the hands from the selected page
                const bandBtn = (r, title, sub, tint) => {
                    ctx.fillStyle = '#0e1a38'
                    ctx.fillRect(r[0], r[1], r[2], r[3])
                    ctx.strokeStyle = tint
                    ctx.strokeRect(r[0] + 0.5, r[1] + 0.5, r[2] - 1, r[3] - 1)
                    ctx.fillStyle = tint
                    ctx.font = 'bold 7px monospace'
                    ctx.textAlign = 'center'
                    ctx.fillText(title, r[0] + r[2] / 2, r[1] + 13)
                    ctx.fillStyle = '#8890c0'
                    ctx.font = '5px monospace'
                    ctx.fillText(sub, r[0] + r[2] / 2, r[1] + 25)
                    ctx.textAlign = 'left'
                }
                const selSp = SPILLS[gs.bookPage]
                bandBtn(BOOK.btnL, 'L HAND', gs.learned.includes(selSp.id) ? selSp.name : '???', '#ffd860')
                bandBtn(BOOK.btnR, 'R HAND', gs.learned.includes(selSp.id) ? selSp.name : '???', '#7fd0ff')
                bandBtn(BOOK.btnC, 'CLOSE', 'B / ?', '#8890c0')
                ctx.fillStyle = '#8890c0'
                ctx.font = '5px monospace'
                ctx.fillText(`PAGE ${gs.bookPage + 1}/${SPILLS.length}`, 8, 192)
            } else if (screenRef.current === 'play' && atCastle(gs) && !gs.book && !pausedRef.current) {
                // the door: a pulsing prompt where the book lives
                const p = BOOK_PROMPT
                ctx.globalAlpha = 0.5 + Math.sin(gs.tick * 0.1) * 0.25
                ctx.strokeStyle = '#ffd860'
                ctx.strokeRect(p[0] + 0.5, p[1] + 0.5, p[2] - 1, p[3] - 1)
                ctx.globalAlpha = 1
                ctx.fillStyle = '#ffe9a0'
                ctx.font = 'bold 8px monospace'
                ctx.textAlign = 'center'
                ctx.fillText('THE SPELL BOOK', W / 2, H / 2 - 4)
                ctx.fillStyle = '#8890c0'
                ctx.font = '6px monospace'
                ctx.fillText('TAP \u00B7 PRESS B', W / 2, H / 2 + 8)
                ctx.textAlign = 'left'
            }
        }

        let prevYaw = gs.yaw
        let lastVisTick = -1
        const paint = () => {
            const sx = shake > 0 ? ((performance.now() % 7) - 3) * shake * 0.35 : 0
            const sy = shake > 0 ? ((performance.now() % 5) - 2) * shake * 0.35 : 0
            if (shake > 0) { shake *= 0.85; if (shake < 0.35) shake = 0 }
            const visual = gs.tick !== lastVisTick
            lastVisTick = gs.tick
            if (visual) {
                if (flashL > 0) flashL--
                if (flashR > 0) flashR--
                const steer = (eff.r ? 1 : 0) - (eff.l ? 1 : 0) // #1637: bank follows the pilot too
                const yawDelta = gs.yaw - prevYaw
                prevYaw = gs.yaw
                const bankTarget = screenRef.current === 'play' ? steer : Math.max(-1, Math.min(1, yawDelta * 14))
                bankS += (bankTarget - bankS) * 0.12
                sinkS += (Math.max(-1.2, Math.min(1.2, (gs.alt - prevAlt) * 0.6)) - sinkS) * 0.15
                prevAlt = gs.alt
            }
            if (renderer) {
                renderer.frame(gs, {
                    bank: bankS,
                    boost: boostOn || screenRef.current === 'attract',
                    pitch: 0.06 + (eff.d ? 0.05 : 0) - (eff.u ? 0.04 : 0),
                    sink: sinkS * 0.08,
                    shakeX: sx, shakeY: sy,
                    // #13083: lift the attract eye so world-select opens on open
                    // country, not a near hillside. Play keeps the cockpit eye.
                    lift: screenRef.current === 'attract' ? 16 : 0,
                })
            }
            ctx.clearRect(0, 0, W, H)
            ctx.save()
            ctx.translate(sx, sy)
            paintCarpetAndHands(screenRef.current === 'play' ? bankS : bankS * 0.5)
            ctx.restore()
            ctx.globalAlpha = 1
            paintHud()
            if (screenRef.current === 'attract') paintSelect()
        }

        // #1740 WORLD SELECT attract chrome: carved chevron plaques in the two
        // bottom corners (zones = sim.SEL, thumb-sized) with a gold pulse and
        // the picked world's name floating between them.
        const paintSelect = () => {
            const pulse = 0.55 + 0.45 * Math.sin(gs.tick * 0.1)
            const plaque = (x, dir) => {
                ctx.fillStyle = '#0e1a38'
                ctx.fillRect(x, SEL.y, SEL.zw, SEL.h)
                ctx.strokeStyle = `rgba(255, 216, 96, ${(0.35 + 0.4 * pulse).toFixed(3)})`
                ctx.lineWidth = 1
                ctx.strokeRect(x + 0.5, SEL.y + 0.5, SEL.zw - 1, SEL.h - 1)
                const cx = x + SEL.zw / 2, cy = SEL.y + SEL.h / 2
                ctx.fillStyle = '#ffd860'
                ctx.beginPath()
                if (dir === 'prev') { ctx.moveTo(cx + 5, cy - 7); ctx.lineTo(cx - 4, cy); ctx.lineTo(cx + 5, cy + 7) }
                else { ctx.moveTo(cx - 5, cy - 7); ctx.lineTo(cx + 4, cy); ctx.lineTo(cx - 5, cy + 7) }
                ctx.closePath(); ctx.fill()
            }
            plaque(0, 'prev')
            plaque(W - SEL.zw, 'next')
            ctx.textAlign = 'center'
            // #10398: the type wears the plaques' carved plate — gold-on-gold
            // hills ate the name line and the 5px hint smeared at upscale.
            // The floating WATCH pill (HTML, bottom:24%) sits below this
            // block — keep both lines ABOVE it so nothing is hidden behind
            // the CTA. Plaques stay in the sim's thumb-sized zone.
            const selName = `WORLD ${selCur + 1} OF ${LEVELS.length} — ${LEVELS[selCur].name}`
            const selHint = 'ARROWS OR TAP THE ARROWS PICK A WORLD · ANY KEY GOES'
            ctx.font = 'bold 8px monospace'
            const selNameW = ctx.measureText(selName).width
            ctx.font = '6px monospace'
            const selW = Math.max(selNameW, ctx.measureText(selHint).width) + 14
            ctx.fillStyle = 'rgba(14, 26, 56, 0.82)'
            ctx.fillRect(W / 2 - selW / 2, 114, selW, 24)
            ctx.strokeStyle = `rgba(255, 216, 96, ${(0.35 + 0.4 * pulse).toFixed(3)})`
            ctx.strokeRect(W / 2 - selW / 2 + 0.5, 114.5, selW - 1, 23)
            ctx.font = 'bold 8px monospace'
            ctx.fillStyle = '#0e1a38'
            ctx.fillText(selName, W / 2 + 1, 124)
            ctx.fillStyle = '#ffd860'
            ctx.fillText(selName, W / 2, 123)
            ctx.font = '6px monospace'
            ctx.fillStyle = 'rgba(232, 200, 96, 0.9)'
            ctx.fillText(selHint, W / 2, 134)
            ctx.textAlign = 'left'
        }

        const startPlay = (level = 0) => {
            // #1740: launch at the world picked with ◀ ▶ (or a chevron tap).
            // The pin from ?seed=N keeps meaning with any level: makeGame
            // starts the rng stream identically and genWorld runs the same
            // deterministic order.
            const lv = Math.max(0, Math.min(LEVELS.length - 1, level >>> 0))
            const pin = seedFromQuery()
            gs = makeGame(pin != null ? pin >>> 0 : (performance.now() * 977) >>> 0, lv)
            demoT = 0
            if (renderer) renderer.resetWorld()
            keys.l = keys.r = keys.u = keys.d = false
            eff.l = eff.r = eff.u = eff.d = false
            throwL = throwR = false
            boostKey = boostOn = boostPrev = false; upHold = 0
            vaultFlash = 0; prevSeg = -1
            watchingRef.current = false; setWatching(false) // #1637 a new run starts in your hands
            setMode('play')
            bedStart(lv) // #11682 the run's bed: this world's arc
            say(`WORLD ${lv + 1} — ${LEVELS[lv].name} · FILL THE VAULT`)
            audioController.playSweep(330, 660, 0.25, 'square', 0.07)
        }

        const onDown = (e) => {
            const code = e.shiftKey && e.code === 'Slash' ? 'Question' : e.code
            if (code === 'Question') {
                // #1764 item 1: at an open book, ? closes the book, not the world
                if (gs.spellBook && screenRef.current === 'play') { bookClose(gs); return }
                pausedRef.current = !pausedRef.current; setPaused(pausedRef.current)
                audioController.setMusicLevel(pausedRef.current ? 0.18 : bedLevelRef.current) // #11682 the bed steps back while the book reads
                return
            }
            // #1790: V is the glasses switch — it works on any screen, paused
            // included (nothing else claims KeyV, and a chart never needs 3D).
            if (e.code === 'KeyV' && !e.repeat) {
                stereo = !stereo
                if (renderer) renderer.setStereo(stereo)
                try { localStorage.setItem('mc-stereo', stereo ? '1' : '0') } catch { /* private mode */ }
                audioController.playTone(stereo ? 880 : 620, 0.05, 'square', 0.05)
                say(stereo ? (stereoMode === 'interlace' ? 'INTERLACED 3D ON' : 'ANAGLYPH ON — WEAR THE GLASSES') : 'STEREO OFF')
                return
            }
            // #1764 item 8: T cycles the glass type — red/cyan anaglyph to
            // row-alternate line mode and back. Pressing it while the glasses are
            // off puts them ON at the new glass (a mode press must show you the
            // mode). Same any-screen law as V.
            if (e.code === 'KeyT' && !e.repeat) {
                stereoMode = stereoMode === 'anaglyph' ? 'interlace' : 'anaglyph'
                if (renderer) renderer.setStereoMode(stereoMode)
                stereo = true
                if (renderer) renderer.setStereo(true)
                try {
                    localStorage.setItem('mc-stereo-mode', stereoMode)
                    localStorage.setItem('mc-stereo', '1')
                } catch { /* private mode */ }
                audioController.playTone(stereoMode === 'interlace' ? 980 : 880, 0.05, 'square', 0.05)
                say(stereoMode === 'interlace' ? 'INTERLACED 3D — ROWS ALTERNATE EYES' : 'ANAGLYPH ON — WEAR THE GLASSES')
                return
            }
            if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Space'].includes(e.code)) e.preventDefault()
            const sc = screenRef.current
            if (sc === 'attract') {
                // #1740 WORLD SELECT: ◀ ▶ pick the starting world (the pad sends
                // the same arrows); any other key/tap launches from the cursor.
                if (e.code === 'ArrowLeft' && !e.repeat) { selCur = cursorStep(selCur, -1); audioController.playTone(520, 0.06, 'square', 0.05); return }
                if (e.code === 'ArrowRight' && !e.repeat) { selCur = cursorStep(selCur, 1); audioController.playTone(660, 0.06, 'square', 0.05); return }
                startPlay(selCur); return
            }
            if (sc === 'over') { if (performance.now() - overAtRef.current > 900) { audioController.stopMusic(); setMode('attract') } return }
            if (pausedRef.current || e.repeat) return
            // #1764 item 1: while the book is open the keyboard belongs to the
            // book — arrows page (wrap), digits jump, L/R arm the hands,
            // Space/Escape close. Nothing else flies, casts or seats the watch.
            if (gs.spellBook) {
                if (e.code === 'ArrowLeft') bookKey(gs, 'left')
                else if (e.code === 'ArrowRight') bookKey(gs, 'right')
                else if (e.code === 'KeyL') bookKey(gs, 'L')
                else if (e.code === 'KeyR') bookKey(gs, 'R')
                else if (e.code === 'Space' || e.code === 'Escape') bookClose(gs)
                else {
                    const d = ['Digit1', 'Digit2', 'Digit3', 'Digit4', 'Digit5', 'Digit6', 'Digit7', 'Digit8', 'Digit9', 'Digit0', 'Minus', 'Equal'].indexOf(e.code)
                    if (d >= 0) bookKey(gs, d)
                }
                return
            }
            // B is the door to the castle's book (the tray tab stays the
            // mid-air quick-equip; the book is the menu at home).
            if (e.code === 'KeyB' && !e.repeat) { if (gs.spellBook) bookClose(gs); else bookOpen(gs); return }
            // #1637 WATCH: Y seats sim.js's autopilot (carpetcheck's 60-seed
            // winner) at any live position; any driving key takes the carpet
            // back — and that key still steers, so takeover is lossless.
            if (isWatchKey(e)) {
                if (watchingRef.current) { watchingRef.current = false; setWatching(false); playWatchStop() }
                else if (!gs.end) { watchingRef.current = true; setWatching(true); playWatchStart() }
                return
            }
            if (watchingRef.current && isTakeoverKey(e)) { watchingRef.current = false; setWatching(false); playWatchStop() }
            if (e.code === 'ArrowLeft') keys.l = true
            if (e.code === 'ArrowRight') keys.r = true
            if (e.code === 'ArrowUp') keys.u = true
            if (e.code === 'ArrowDown') keys.d = true
            if (e.code === 'ShiftLeft' || e.code === 'ShiftRight') boostKey = true
            if (e.code === 'Space') throwL = true
            if (e.code === 'KeyX' || e.code === 'KeyZ') throwR = true
            if (e.code === 'KeyQ') cycleR(gs)
            const digit = ['Digit1', 'Digit2', 'Digit3', 'Digit4', 'Digit5', 'Digit6', 'Digit7', 'Digit8', 'Digit9', 'Digit0', 'Minus', 'Equal'].indexOf(e.code)
            if (digit >= 0 && SPILLS[digit]) setHand(gs, 'L', SPILLS[digit].id)
        }
        const onUp = (e) => {
            if (e.code === 'ArrowLeft') keys.l = false
            if (e.code === 'ArrowRight') keys.r = false
            if (e.code === 'ArrowUp') keys.u = false
            if (e.code === 'ArrowDown') keys.d = false
            if (e.code === 'ShiftLeft' || e.code === 'ShiftRight') boostKey = false
        }
        const onBlur = () => { keys.l = keys.r = keys.u = keys.d = false; boostKey = false; upHold = 0; boostOn = false; boostPrev = false }
        const onPointer = (e) => {
            if (e.target instanceof Element && e.target.closest('[data-vc], button')) return
            const sc = screenRef.current
            if (sc === 'attract') {
                // #1740 WORLD SELECT: taps on the corner chevrons pick the world;
                // any other tap launches from the cursor (thumb-sized zones, sim).
                const rect = canvas.getBoundingClientRect()
                const hit = selectTap(
                    ((e.clientX - rect.left) / rect.width) * W,
                    ((e.clientY - rect.top) / rect.height) * H)
                if (hit === 'prev') { selCur = cursorStep(selCur, -1); audioController.playTone(520, 0.06, 'square', 0.05); return }
                if (hit === 'next') { selCur = cursorStep(selCur, 1); audioController.playTone(660, 0.06, 'square', 0.05); return }
                startPlay(selCur); return
            }
            if (sc === 'over') { if (performance.now() - overAtRef.current > 900) { audioController.stopMusic(); setMode('attract') } return }
            if (sc === 'play' && !pausedRef.current) {
                // #1637 WATCH: a tap on the world means you want the carpet —
                // hand back; that tap does NOT also cast (lode-runner rule: the
                // wheel is the prize, the spell comes with the next tap).
                if (watchingRef.current) { watchingRef.current = false; setWatching(false); playWatchStop(); return }
                // Map the tap into HUD space (the canvas is letterboxed in the
                // stage) and let sim.js route it: world taps cast, strip taps
                // cycle the hands, the book tab opens the tray (#1612).
                const rect = canvas.getBoundingClientRect()
                const hx = ((e.clientX - rect.left) / rect.width) * W
                const hy = ((e.clientY - rect.top) / rect.height) * H
                if (gs.spellBook) { bookTap(gs, hx, hy); return } // #1764: the open book owns the whole surface
                // #1764 item 1: at the castle the world's centre IS the book —
                // a tap there opens it and never casts (the thumb-sized door).
                if (!gs.book && atCastle(gs) &&
                    hx >= BOOK_PROMPT[0] && hx < BOOK_PROMPT[0] + BOOK_PROMPT[2] &&
                    hy >= BOOK_PROMPT[1] && hy < BOOK_PROMPT[1] + BOOK_PROMPT[3]) {
                    bookOpen(gs)
                    return
                }
                const hit = hudTap(gs, hx, hy)
                if (hit === 'world') {
                    if (e.button === 2) throwR = true
                    else throwL = true
                }
            }
        }
        const onCtx = (e) => e.preventDefault()
        window.addEventListener('keydown', onDown)
        window.addEventListener('keyup', onUp)
        window.addEventListener('blur', onBlur)
        glCanvas.addEventListener('pointerdown', onPointer)
        canvas.addEventListener('pointerdown', onPointer)
        glCanvas.addEventListener('contextmenu', onCtx)

        const resize = () => {
            const r = wrap.getBoundingClientRect()
            if (!r.width || !r.height) return
            const dprCap = lite ? 1 : 1.5
            const dpr = Math.min(window.devicePixelRatio || 1, dprCap)
            // One frame law (scout round 1, #11662): the GL pass shares the HUD
            // overlay's rect instead of bleeding to the wrap edges, so the
            // blue-stone band always anchors the bottom of the world (the look
            // page's law) and no bare 3D strip surrounds the HUD stage.
            //
            // Scout round 2 (#13219): on a wrap TALLER than wide the 16:10
            // letterbox stranded the whole stage — world and HUD alike — in a
            // ~240px band with two black deserts above and below (the shape
            // RotateHint #1147 asks around). The stage now takes the whole
            // column above the pad band and the HUD keeps its ONE rect inside
            // it: a bottom-anchored band at the stage's own width (uniform
            // pixel scale), the world filling everything above it. The band's
            // bottom still IS the stage's bottom; on landscape/desktop wraps
            // the two rects still coincide exactly, as before.
            const tall = r.height > r.width * 1.15
            let sc, hw, hh, lx, ty, gw, gh, glx, gty
            if (!tall) {
                sc = Math.min(r.width / W, r.height / H)
                hw = Math.round(W * sc); hh = Math.round(H * sc)
                lx = Math.round((r.width - hw) / 2); ty = Math.round((r.height - hh) / 2)
                gw = hw; gh = hh; glx = lx; gty = ty
            } else {
                sc = r.width / W
                hw = Math.round(r.width); hh = Math.round(H * sc)
                // reserve the pad band: VirtualControls mounts with play, so its
                // dpad defines how much column the stage may take (no dpad yet =
                // the whole column; the play-mount effect re-runs resize()).
                let sh = r.height
                const dpad = wrap.parentElement?.querySelector('[data-vc="dpad"]')
                const db = dpad && dpad.getBoundingClientRect()
                if (db && db.top - r.top > 80) sh = Math.min(r.height, db.top - r.top - 8)
                sh = Math.max(hh, sh)
                gw = hw; gh = Math.round(sh); glx = 0; gty = 0
                lx = 0; ty = gh - hh // the band hugs the stage's bottom edge
            }
            // #11682: keep the letterbox so the toast can reserve the WATCH
            // pill's column in canvas space (measured lazily, see the HUD draw).
            layoutRef.current = { sc, lx, ty }
            pillDirtyRef.current = true
            canvas.style.width = `${hw}px`
            canvas.style.height = `${hh}px`
            canvas.style.left = `${lx}px`
            canvas.style.top = `${ty}px`
            glCanvas.style.width = `${gw}px`
            glCanvas.style.height = `${gh}px`
            glCanvas.style.left = `${glx}px`
            glCanvas.style.top = `${gty}px`
            if (renderer) renderer.resize(Math.round(gw * dpr), Math.round(gh * dpr))
        }
        resizeRef.current = resize
        window.addEventListener('resize', resize)
        resize()

        const frame = (ts) => {
            raf = requestAnimationFrame(frame)
            if (!last) last = ts
            const ft = Math.min(ts - last, 250)
            last = ts
            if (!pausedRef.current) {
                if (contractHoldsLoop()) { acc = 0 }
                else {
                    acc += ft
                    while (acc >= FIXED_DT) { doFrameSim(); acc -= FIXED_DT }
                }
            }
            paint()
        }
        raf = requestAnimationFrame(frame)

        // #1473 seedpin: the world is a seeded LCG heightmap (sim.js) and the
        // human start used wall-clock entropy — ?seed=N now outranks it, and
        // every build reports the seed so filed notes replay the exact world.
        exposeFeedbackState(() => ({
            tick: gs.tick, score: gs.score, done: gs.end !== null,
            seed: gs.seed, level: gs.level, bank: Math.floor(gs.bank),
        }))

        if (import.meta.env.DEV) {
            window.__carpetTest = {
                probe: () => ({
                    screen: screenRef.current, tick: gs.tick, end: gs.end, score: gs.score,
                    mana: gs.mana, hp: gs.hp, deaths: gs.deaths, kills: gs.kills,
                    bank: Math.floor(gs.bank), level: gs.level, quota: gs.quota,
                    wizAlive: gs.wizard.alive, wizHp: gs.wizard.hp,
                    learned: [...gs.learned], hands: { ...gs.hands },
                    x: +gs.x.toFixed(2), y: +gs.y.toFixed(2), alt: +gs.alt.toFixed(2), yaw: +gs.yaw.toFixed(4),
                    pearlsAlive: gs.pearls.filter((p) => p.alive).length,
                    villagers: gs.villagers.length,
                    prisoner: gs.prisoner ? { hut: gs.prisoner.hut, v: gs.prisoner.v } : null, // #1764 stage 2
                    allyHuts: gs.huts.filter((h) => h.ally && !h.dead).length, // #1764 stage 2
                    projs: gs.projs.length, keys: { ...keys }, boost: boostOn,
                    towerDown: gs.towerDown, craters: gs.craters.length,
                    wizStage: gs.wizStage, worldT: gs.worldT,
                    // #1764 item 4 stage 1: the ocean's palette cycle is deterministic —
                    // index = floor(tick / stepTicks) % levels, and the shader's clock is
                    // the sim tick (never wall time).
                    waveIdx: Math.floor(gs.tick / WAVE_CYCLE.stepTicks) % WAVE_CYCLE.levels,
                    waveTick: renderer ? renderer.waveUniform() : -1,
                    // #1764 item 4 stage 2: units below sea (diveOf) and the mix the
                    // shader actually painted with — the live gate compares the two.
                    sub: +diveOf(gs).toFixed(2), subU: renderer ? +renderer.subUniform().toFixed(3) : -1,
                    invis: gs.invis, book: gs.book,
                    spellBook: gs.spellBook, bookPage: gs.spellBook ? gs.bookPage : -1,
                    atCastle: atCastle(gs), castle: { x: gs.castle.x, y: gs.castle.y },
                    casts: castsSeen, seed: gs.seed,
                    sel: selCur, // #1740 WORLD SELECT cursor
                }),
                selectTap: (x, y) => selectTap(x, y),
                cursor: (d) => { selCur = cursorStep(selCur, d | 0); return selCur },
                watching: () => watchingRef.current,
                watchSfx: watchSfxLog,
                start: startPlay,
                tap: (x, y) => hudTap(gs, x, y),
                hash: () => stateHash(gs),
                gl2: () => !!renderer,
                muffle: () => audioController.ambTarget,
                // #1764 stage 2: the village economy in the LIVE world —
                // 'grab' drops the carpet to the floor of the first lane and
                // steps once (the shield so the wizard's bolt can't rewrite
                // the gate); 'deliver' carries the grip to the castle. The
                // probe fields (prisoner/allyHuts) read the same gs the paint
                // path renders — state-based, holds on the degraded box.
                villageEconomy: (mode) => {
                    gs.shield = 1e9
                    if (mode === 'grab') {
                        const vl = gs.villagers[0]
                        if (!vl) return { err: 'no villagers' }
                        gs.x = vl.x; gs.y = vl.y; gs.yaw = 0; gs.alt = 0
                        step(gs, {})
                        return { prisoner: gs.prisoner ? { hut: gs.prisoner.hut, v: gs.prisoner.v } : null, villagers: gs.villagers.length }
                    }
                    if (mode === 'deliver') {
                        gs.x = gs.castle.x; gs.y = gs.castle.y; gs.alt = 52
                        step(gs, {})
                        return { prisoner: gs.prisoner ? { hut: gs.prisoner.hut, v: gs.prisoner.v } : null, allyHuts: gs.huts.filter((h) => h.ally && !h.dead).length }
                    }
                    return { err: 'unknown mode' }
                },
                // #4091: hold a burning village in view at cruise altitude for the
                // bloom-halo before/after shots. The fire itself is the sim's own
                // (burn = 200 is igniteNear's value; the renderer spawns the flames
                // from hut state) — this only positions the carpet, so the shots are
                // deterministic. Presentation-only, DEV-only, like every hook.
                burnScene: (dist = 60, alt = 30, radius = 20) => {
                    gs.shield = 1e9 // the wizard's bolt must not rewrite the scene
                    const wm = (v) => ((v % MAP) + MAP) % MAP
                    const wd = (v) => ((v + MAP / 2) % MAP + MAP) % MAP - MAP / 2
                    // #4091 take 2: pick the first village the camera can actually
                    // see — terrain once hid the whole burn behind a ridge — and
                    // anchor the carpet on a fixed radial so re-anchoring never drifts.
                    const losClear = (ax, ay, bx, by) => {
                        for (let t = 0.06; t < 0.94; t += 0.04) {
                            const x = wm(ax + wd(bx - ax) * t), y = wm(ay + wd(by - ay) * t)
                            if (sampleH(gs, x, y) + 2.5 > alt) return false
                        }
                        return true
                    }
                    let hs = null, ux = 1, uy = 0
                    for (const h of gs.huts) {
                        if (h.dead) continue
                        const rx = wd(h.x - MAP / 2), ry = wd(h.y - MAP / 2)
                        const rd = Math.hypot(rx, ry) || 1
                        const cx = wm(h.x - (rx / rd) * dist), cy = wm(h.y - (ry / rd) * dist)
                        if (alt > sampleH(gs, cx, cy) + 4 && alt > sampleH(gs, h.x, h.y) + 2 && losClear(cx, cy, h.x, h.y)) {
                            hs = h; ux = rx / rd; uy = ry / rd; break
                        }
                    }
                    hs = hs || gs.huts.find((h) => !h.dead)
                    if (!hs) return { err: 'no huts' }
                    gs.x = wm(hs.x - ux * dist); gs.y = wm(hs.y - uy * dist)
                    gs.alt = alt; gs.yaw = Math.atan2(uy, ux)
                    let n = 0
                    for (const o of gs.huts) {
                        if (o.dead || o.burn > 0) continue
                        if (Math.hypot(wd(o.x - hs.x), wd(o.y - hs.y)) < radius) { o.burn = 200; n++ }
                    }
                    return { huts: n, dist, alt: gs.alt, hx: hs.x, hy: hs.y }
                },
                digHot: () => {
                    gs.quota = 999999
                    crater(gs, gs.x + Math.cos(gs.yaw) * 70, gs.y + Math.sin(gs.yaw) * 70, 16, 10, 1)
                    settleGround(gs) // #1694: the dig gates read the LANDED crater, not the window
                    return gs.craters.length
                },
                // #1764 item 4 stage 2: sink a dry pool under the carpet — digs (the
                // crater bowl falls off toward its rim, so one dig rarely reaches)
                // until the floor sits under the sea, giving the live world a diveable
                // pit. crater() is rng-free: the dig and the dive replay identically.
                diveDig: () => {
                    gs.shield = 1e9 // the wizard's bolt must not rewrite the gate mid-dive
                    let n = 0
                    while (sampleH(gs, gs.x, gs.y) > WATER - 4 && n < 12) {
                        crater(gs, gs.x, gs.y, 14, 24, 0)
                        settleGround(gs)
                        n++
                    }
                    const h1 = sampleH(gs, gs.x, gs.y)
                    return { floor: +h1.toFixed(2), flooded: h1 < WATER, digs: n }
                },
                // #1764 item 5 stage 5: the aerial law sampled at the live camera
                // — the JS mirror of the exact GLSL the shaders run (AIR_GLSL
                // bakes these same literals), so the live gate compares what the
                // law says at the carpet's altitude against what the pixels show.
                aerial: (d = 200) => ({
                    low: +aerialFog(d, WATER, gs.alt).toFixed(4),
                    peak: +aerialFog(d, 90, gs.alt).toFixed(4),
                    camY: +gs.alt.toFixed(2),
                }),
                // #1764 item 5 stage 6: the cloud deck as data — the same wind
                // and recirculation wrap the vertex shader rides, mirrored in JS
                // against gs.tick, plus what the GL pass actually carries.
                cloudDeck: (dt = 0) => {
                    const t = gs.tick + dt
                    const R = CLOUD_FIELD.r
                    const wm = (v) => (((v + R) % (2 * R)) + 2 * R) % (2 * R) - R
                    return {
                        tick: gs.tick, dt,
                        sub: +Math.max(0, Math.min(1, (WATER - gs.alt) / 6)).toFixed(3),
                        cells: buildCloudCells().length,
                        puffs: renderer ? renderer.cloudBodyCount() : -1,
                        bodies: buildCloudCells().map((b) => ({
                            x: +wm(b.x + CLOUD_WIND.x * t).toFixed(3),
                            z: +wm(b.z + CLOUD_WIND.y * t).toFixed(3),
                            y: +b.y.toFixed(2), d: +b.d.toFixed(4),
                        })),
                    }
                },
                // #1703 (phone proof): queue the same crater digHot lands — but
                // leave the crumble window OPEN so a pass can capture mid-window
                // (rim peak) vs settled. deforms() reports each deform's age so
                // the caller can step to a=CRUMBLE_T/2 and no further.
                craterAt: (x, y, r, depth, hot = 0) => { crater(gs, x, y, r, depth, hot); return gs.deforms.length },
                deforms: () => gs.deforms.map((d) => ({ a: d.a, kind: d.kind, x: d.x, y: d.y, mag: d.mag, rimAmp: d.rimAmp })),
                // #1703: pin the carpet (pos/alt) after a step so the loop-hold
                // world renders from ONE fixed viewpoint — the phone-proof gates
                // compare rim-peak vs settled frames at the same camera.
                holdCarpet: (x, y, alt) => {
                    const wmap = (v) => ((v % MAP) + MAP) % MAP
                    gs.x = wmap(x); gs.y = wmap(y)
                    if (Number.isFinite(alt)) gs.alt = alt
                    return { x: gs.x, y: gs.y, alt: gs.alt }
                },
                fx: (e) => { handleEvents([e]); if (renderer) renderer.handleEvents([e], gs) },
                sfx: () => audioController.sfx,
                carpet: () => ({ x: gs.x, y: gs.y, seed: gs.seed }),
                veil: () => { gs.invis = 400; return gs.invis },
                killHut: () => { const hs = gs.huts[0]; hs.burn = 0; hs.dead = true; return 1 },
                // #1673 (phone pass): the browser-side tray/tap gates need a spell
                // learned without chasing grimoire RNG, and HUD->CSS px mapping for
                // real touchscreen taps at 390x844.
                arm: (id) => { if (!gs.learned.includes(id)) gs.learned.push(id); gs.mana = 100; gs.coolL = 0; gs.coolR = 0; return [...gs.learned] },
                // learn ≠ equip (sim #1612): gates that cast after reset must equip
                // explicitly, exactly as the tray tap or Minus key would.
                equipL: (id) => { if (gs.learned.includes(id)) gs.hands.L = id; return gs.hands.L },
                hudRect: () => { const r = canvas.getBoundingClientRect(); return { left: r.left, top: r.top, w: r.width, h: r.height } },
                smokePuffs: () => (renderer ? renderer.smokeCount() : -1),
                crumbles: () => (renderer ? renderer.ashCount() : -1),
                trailMotes: () => (renderer ? renderer.particleCount() : -1),
                glowCells: () => (renderer ? renderer.glowCells() : -1),
                scorchCells: () => (renderer ? renderer.scorchCells() : -1),
                // #1790: the harness drives glasses the way a player does.
                // setStereo here flips the mode WITHOUT touching localStorage —
                // persistence gates press the real V key instead.
                stereo: () => stereo,
                setStereo: (on) => { stereo = !!on; if (renderer) renderer.setStereo(stereo); return stereo },
                // #1764 item 8: glass type is a separate lever for the harness.
                stereoMode: () => stereoMode,
                setStereoMode: (m) => {
                    stereoMode = m === 'interlace' ? 'interlace' : 'anaglyph'
                    if (renderer) renderer.setStereoMode(stereoMode)
                    return stereoMode
                },
                ipd: () => (renderer ? renderer.stereoIPD() : 0),
                pixels: (x, y, w, h) => {
                    if (!renderer) return null
                    const g = renderer.gl
                    const cw = renderer.renderer.domElement.width, ch = renderer.renderer.domElement.height
                    const px0 = Math.min(Math.max(0, Math.floor(x * cw)), cw - 1)
                    const py0 = Math.min(Math.max(0, Math.floor(ch - y * ch)), ch - 1)
                    const pw = Math.min(Math.max(1, w), cw - px0)
                    const ph = Math.min(Math.max(1, h), ch - py0)
                    const buf = new Uint8Array(pw * ph * 4)
                    g.readPixels(px0, py0, pw, ph, g.RGBA, g.UNSIGNED_BYTE, buf)
                    return Array.from(buf)
                },
                forceDeath: () => {
                    gs.shield = 0; gs.bank = 0; gs.mana = 0; gs.hp = 0; gs.end = 'dead'
                    gs.events.push({ type: 'dead' })
                },
            }
            mountDbg({
                title: 'MAGIC CARPET',
                getState: () => [
                    `VAULT ${Math.floor(gs.bank)}/${gs.quota} CARRY ${Math.floor(gs.mana)} WORLD ${gs.level + 1}/${LEVELS.length} stage ${gs.castleStage} hp ${Math.round(gs.hp)} shield ${gs.shield} deaths ${gs.deaths}`,
                    `wizard ${gs.wizard.alive ? `hp ${gs.wizard.hp} hoard ${gs.wizard.mana}` : 'SLAIN'} learned ${gs.learned.join(',')} hands ${gs.hands.L}/${gs.hands.R}`,
                    `veil ${gs.invis} ticks remaining`,
                    `pos ${gs.x.toFixed(0)},${gs.y.toFixed(0)} alt ${gs.alt.toFixed(0)} yaw ${gs.yaw.toFixed(2)} pearls ${gs.pearls.filter((p) => p.alive).length} monsters ${gs.monsters.length}`,
                    `screen ${screenRef.current} paused ${pausedRef.current} end ${gs.end} score ${gs.score}`,
                ],
                actions: [
                    {
                        label: 'PROGNOSIS', run: () => {
                            if (gs.end) return `already ${gs.end}`
                            const clone = JSON.parse(JSON.stringify(gs))
                            clone.events = []
                            // #1925/#2419: the cap rides the campaign — a full win runs
                            // ~17k ticks/world at the deep end, so a fixed 60k (or the old
                            // 12k/world) would call world 1 unwinnable or time out late arcs.
                            let t = 0
                            while (!clone.end && t < CAMPAIGN_CAP) { step(clone, autopilot(clone)); t++ }
                            return clone.end === 'win'
                                ? `WINNABLE from here: vault quota banked at tick ${clone.tick} (${clone.score} pts)`
                                : `NOT winnable by the autopilot from here: end=${clone.end || 'timeout'} vault ${Math.floor(clone.bank)}/${clone.quota}`
                        },
                    },
                    { label: '+30 CARRY', run: () => { gs.mana += 30; return `carry ${Math.floor(gs.mana)}` } },
                    { label: 'LEARN ALL SPELLS', run: () => { for (const sp of SPILLS) if (!gs.learned.includes(sp.id)) gs.learned.push(sp.id); if (!gs.hands.R) gs.hands.R = 'lightning'; return 'spellbook full' } },
                    { label: 'WIZARD -20', run: () => { gs.wizard.hp -= 20; return `wizard hp ${gs.wizard.hp}` } },
                ],
            })
            let contractSeed = 0
            exposeGame({
                id: 'magic-carpet',
                buttons: ['left', 'right', 'up', 'down', 'a', 'b', 'boost', 'cycleL', 'cycleR', 'book', 'spellbook'],
                reset: (seed) => {
                    contractSeed = seed >>> 0
                    gs = makeGame(contractSeed)
                    demoT = 0
                    if (renderer) renderer.resetWorld()
                    keys.l = keys.r = keys.u = keys.d = false
                    eff.l = eff.r = eff.u = eff.d = false
                    throwL = throwR = false
                    boostKey = boostOn = boostPrev = false; upHold = 0
                    vaultFlash = 0; prevSeg = -1
                    watchingRef.current = false; setWatching(false) // #1637 a harness reset starts in your hands
                    setMode('play')
                },
                tick: (pad) => {
                    if (gs.end) { gs.tick += 1; handleEvents(gs.events.splice(0)); return }
                    boostOn = !!pad.boost
                    audioController.setMuffle(muffleOf(gs))
                    if (boostOn && !boostPrev) audioController.ambSweep(220, 520, 0.22, 'sine', 0.05)
                    boostPrev = boostOn
                    if (pad.cycleL) cycleL(gs)
                    if (pad.cycleR) cycleR(gs)
                    if (pad.book) gs.book = !gs.book
                    if (pad.spellbook) { if (gs.spellBook) bookClose(gs); else bookOpen(gs) }
                    doSim({ left: pad.left, right: pad.right, up: pad.up, down: pad.down, castL: pad.a, castR: pad.b, boost: boostOn })
                },
                state: () => ({
                    tick: gs.tick, score: gs.score, done: gs.end !== null,
                    seed: contractSeed, mana: Math.floor(gs.mana), hp: Math.round(gs.hp),
                    bank: Math.floor(gs.bank), level: gs.level,
                    deaths: gs.deaths, kills: gs.kills, wizAlive: gs.wizard.alive,
                    stage: gs.castleStage, hash: stateHash(gs), book: gs.book,
                    spellBook: gs.spellBook, bookPage: gs.spellBook ? gs.bookPage : -1,
                }),
                canvas: () => glCanvas,
                snapshot: () => JSON.parse(JSON.stringify(gs)),
                restore: (s) => { gs = s },
            })
        }

        return () => {
            unexposeFeedbackState()
            audioController.setMuffle(OPEN_CUTOFF) // leave the shared ambience bus open
            if (import.meta.env.DEV) { if (window.__carpetTest) delete window.__carpetTest; unexposeGame(); unmountDbg() }
            window.removeEventListener('keydown', onDown)
            window.removeEventListener('keyup', onUp)
            window.removeEventListener('blur', onBlur)
            window.removeEventListener('resize', resize)
            glCanvas.removeEventListener('pointerdown', onPointer)
            canvas.removeEventListener('pointerdown', onPointer)
            glCanvas.removeEventListener('contextmenu', onCtx)
            audioController.stopMusic() // #11682 the bed never outlives the component
            cancelAnimationFrame(raf)
            if (renderer) renderer.dispose()
            canvas.remove()
            glCanvas.remove()
        }
    }, [setMode])

    const handleResume = useCallback(() => {
        setPaused(false); pausedRef.current = false
        audioController.setMusicLevel(bedLevelRef.current) // #11682 the bed returns to the vault's level
    }, [])

    // #11682: the WATCH pill appears and disappears with screen+pause — whenever
    // that happens the toast's reserved column must be re-measured.
    useEffect(() => { pillDirtyRef.current = true }, [screen, paused])
    // #13219 scout r2: VirtualControls mounts with play — its dpad reserves the
    // bottom of a tall wrap; re-measure after commit so the HUD band keeps clear
    // of the pad instead of sitting under it.
    useEffect(() => {
        const id = requestAnimationFrame(() => { if (resizeRef.current) resizeRef.current() })
        return () => cancelAnimationFrame(id)
    }, [screen, paused])
    const play = screen === 'play'

    return (
        <div className="fixed inset-0 bg-black flex items-center justify-center overflow-hidden select-none" style={{ touchAction: 'none', left: 'var(--rail-w, 0px)', right: 'var(--rail-w, 0px)' }}>
            <div ref={stageRef} className="absolute inset-0 flex items-center justify-center" />

            {screen === 'attract' && (
                <div className="absolute inset-x-0 top-4 text-center pointer-events-none">
                    <h1 className="text-4xl font-black" style={{ color: '#e8c860', textShadow: '0 0 18px #6a4ad0, 3px 3px 0 #3a1a5a' }}>MAGIC CARPET</h1>
                    <p className="text-purple-200/90 font-mono mt-1 text-sm">fly . gather mana . fly it home . restore forty-five worlds</p>
                    <p className="text-white font-mono font-bold mt-2 animate-pulse">TAP / PRESS ANY KEY TO START</p>
                    {/* #2568 (#2449 item 4): the nine-line rule-wall is gone —
                        one caption line narrates what the live demo is doing,
                        cycling one-at-a-time when quiet (docs/ART.md bar 6). */}
                    <p id="mc-attract-cap" className="text-purple-100/85 font-mono text-[11px] mt-2 px-8 leading-4 min-h-4">{attractCap}</p>
                    <span className="block mt-2 text-purple-200/70 font-mono font-bold tracking-wider">{WATCH_ATTRACT_HINT}</span>
                </div>
            )}

            {screen === 'over' && end && (
                <div className="absolute inset-0 bg-black/70 flex flex-col items-center justify-center text-purple-50 font-mono px-6">
                    <h2 className={`text-4xl font-black mb-1 ${end.win ? 'text-yellow-300' : 'text-red-400'}`}>{end.win ? 'EQUILIBRIUM RESTORED' : 'THE WORLDS KEEP THEIR MANA'}</h2>
                    <p className="text-lg mb-2">{end.score} pts · {end.deaths} fall{end.deaths === 1 ? '' : 's'} · {end.worlds}/{LEVELS.length} worlds</p>
                    <p className="text-purple-200/80 mb-4 text-sm">{end.win ? 'every vault holds its quota — the worlds are whole' : 'dying with an empty vault unravels the flight'}</p>
                    <p className="mt-2 animate-pulse font-bold">TAP / PRESS ANY KEY</p>
                </div>
            )}

            {/* #1637 WATCH — the prover flies the proven worlds; any input takes over. */}
            {screen === 'play' && watching && <WatchToast className="absolute z-50" />}
            {/* #1656 — the forgotten-how-to-play tap: start AND watch, one button. */}
            {screen === 'attract' && (
                <div className="absolute inset-x-0 z-[70] flex justify-center pointer-events-none" style={{ bottom: '24%' }}>
                    <AttractWatchButton />
                </div>
            )}
            {screen === 'play' && !paused && (
                <div ref={pillRef} className="absolute z-50 pointer-events-auto" style={{ top: 'calc(4.75rem + var(--sat, 0px))', right: 'calc(0.75rem + var(--sar, 0px))' }}>
                    <WatchButton on={watching} />
                </div>
            )}
            {paused && <PauseOverlay game={GAMES.find((g) => g.label === 'MAGIC CARPET')} onResume={handleResume} />}
            <VirtualControls visible={play && !paused} secondAction={{ label: '✦', code: 'KeyX' }} />
        </div>
    )
}

export default MagicCarpetGame
