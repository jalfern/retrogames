// ARMOR OPTIONAL — the arcade shell over ./sim.js (the pure, audited
// simulation: the two-hit economy, the arcing one-torch law, the fixed
// stage), ./planner.js (the autopilot the attract demo flies and armorcheck
// graduates on), ./art.js (the night-rampart pixel look) and ./sounds.js
// (the synthesized cabinet voice). The sim owns the knight, the spikers and
// the gate; this file paints, listens, rumbles and wires the harness.
// Verify with `npm run armorcheck` (Node, no browser).

import React, { useEffect, useRef, useState } from 'react'
import PauseOverlay from '../../components/PauseOverlay'
import VirtualControls from '../../components/VirtualControls'
import AttractMessage from '../../components/AttractMessage'
import { rumble } from '../../components/gamepadMap'
import { MESSAGES, PRESS } from './attract.js'
import { GAMES } from '../../config/games'
import { audioController } from '../../utils/AudioController'
import { mountDbg, unmountDbg } from '../../utils/DebugKit'
import { exposeGame, unexposeGame, contractHoldsLoop, exposeFeedbackState, unexposeFeedbackState } from '../../utils/gameContract'
import { fitFill } from '../../utils/fitCanvas'
import { makeGame, step, stateHash, publicState, ringBellAt, smashPotAt, smashSecretAt, grantPower, CFG, W, H, FIXED_DT } from './sim.js'
import { plan } from './planner.js'
import { SFX } from './sounds.js'
import { paintWorld, paintHud, paintKnight, drawText, textWidth, camXOf, RIVAL_SKIN, P2_SKIN } from './art.js'
import { ORRIC_FALL, ORRIC_CRY, KEEPER_FALL, HUSK_FALL, ORRIC_SEAL, ORRIC_HOLD, SENTRY_FALL, SHRIKE_FALL, cycle } from './voice.js'

const SIM_MS = FIXED_DT

const ArmorOptionalGame = () => {
    const stageRef = useRef(null)
    const [screen, setScreen] = useState('attract')
    const [paused, setPaused] = useState(false)
    const [finalInfo, setFinalInfo] = useState(null)
    const [raceInfo, setRaceInfo] = useState(null)
    const screenRef = useRef('attract')
    const pausedRef = useRef(false)
    const overAtRef = useRef(0)
    const startRef = useRef(null) // the attract menu's route into a run (solo / rival)

    useEffect(() => {
        const wrap = stageRef.current
        if (!wrap) return undefined
        const setSc = (s) => { screenRef.current = s; setScreen(s) }

        const canvas = document.createElement('canvas')
        canvas.dataset.armoroptionalStage = '1'
        canvas.width = W
        canvas.height = H
        canvas.className = 'block'
        canvas.style.touchAction = 'none'
        wrap.appendChild(canvas)
        const ctx = canvas.getContext('2d')
        ctx.imageSmoothingEnabled = false // a pixel title keeps its grid

        let gs = null
        let demo = null
        // the rival run (#7753 item 6): a CPU knight on a same-seed twin of the
        // stage, flown by the planner — the same autopilot the attract demo
        // rides. Opt-in; the solo path above stays byte-identical for the
        // contract and armorcheck's pins.
        let rivalG = null
        // …and its desktop half (slice 21): the two-player race puts a second
        // HUMAN on a same-seed twin, on the WASD + F pad. One or the other —
        // a race never carries both an automaton and a player two.
        let p2G = null
        let twoP = false
        let raceDone = false
        let raceRes = null
        let contractSeed = 0
        let raf = 0, last = 0, acc = 0
        let keys = { l: false, r: false, u: false, b: false }
        let keys2 = { l: false, r: false, u: false, b: false }
        let shake = 0
        let flash = 0
        let popups = []
        // the cast's own words (#8067, item 4): deterministic counters,
        // never RNG — the sim's seed stream stays untouched
        let voiceFall = 0
        let voiceCryAct = -1
        let voiceKeeper = 0
        let voiceHusk = 0
        let voiceSeal = 0
        let voiceHold = 0
        // the sentries' murmur counters (#8306, item 3): one per kind that
        // speaks its own fall, cycled deterministically like the rest
        let voiceSentry = 0
        let voiceShrike = 0
        let parts = []
        let topScore = 0
        try { topScore = Number(localStorage.getItem('arcade.armoroptional.top') || 0) || 0 } catch { /* private mode */ }

        const playSfx = (id) => {
            const recipe = SFX[id]
            if (!recipe) return
            for (const v of recipe) {
                if (v.k === 'tone') { if (v.f > 0) audioController.playTone(v.f, v.d, v.w, v.v, v.delay) }
                else if (v.k === 'sweep') audioController.playSweep(v.f0, v.f1, v.d, v.w, v.v, undefined, v.delay)
                else if (v.k === 'noise') audioController.playNoise(v.d, v.v)
                else if (v.k === 'fnoise') audioController.playFilteredNoise(v.d, v.v, v.freq, v.delay)
                else if (v.k === 'fanfare') audioController.playFanfare()
                else if (v.k === 'death') audioController.playDeath()
            }
        }

        // particles live in WORLD coordinates; the camera comes off before
        // the ink or every flash detaches from its cause by +camX
        const burst = (x, y, col, n = 8, spd = 1) => {
            for (let i = 0; i < n; i++) {
                const a = (i / n) * Math.PI * 2
                parts.push({ x, y, vx: Math.cos(a) * (0.8 + (i % 3) * 0.5) * spd, vy: Math.sin(a) * (0.8 + (i % 3) * 0.5) * spd - 0.4, ttl: 18 + (i % 3) * 8, col })
            }
        }

        const handleEvents = (s, audible) => {
            while (s.fx.length) {
                const e = s.fx.shift()
                if (e.t === 'jump') {
                    burst(e.x, e.y, '#8890a8', 4, 0.5)
                    if (audible) playSfx('jump')
                } else if (e.t === 'throw') {
                    burst(e.x, e.y - 12, '#f8d040', 5, 0.8) // sparks at the hand-off
                    if (audible) playSfx('throw')
                    // SIR ORRIC's act cry (#8067): the first torch of the
                    // act, once per act, keyed on the act number — the same
                    // act always speaks the same line, no RNG
                    if (voiceCryAct !== s.loop) {
                        voiceCryAct = s.loop
                        popups = [{ msg: cycle(ORRIC_CRY, s.loop), ttl: 80, col: '#f8d048' }]
                    }
                } else if (e.t === 'torchland') {
                    burst(e.x, e.y, '#f08020', 6, 0.7)
                    if (audible) playSfx('torchland')
                } else if (e.t === 'iconland') {
                    // the gift settles in its own colour (#8142 item 4): the
                    // bell's drop / the gift pot's gift lands and speaks — a
                    // scatter of the gift's hue over a pale glint, one beat
                    // quieter than the pickup that follows it
                    const col = e.type === 'spread' ? '#f08020' : e.type === 'shield' ? '#a8d8f8' : '#f8f8b0'
                    burst(e.x, e.y - 2, col, 6, 0.7)
                    burst(e.x, e.y - 2, '#e8e0d0', 3, 0.5)
                    shake = Math.max(shake, 1)
                    if (audible) playSfx('iconland')
                } else if (e.t === 'soulrise') {
                    // scout round 2 (#12051): the soul lands — pale wisps in
                    // the moon's own colour, the one light that answers a
                    // death, over a low murmur
                    burst(e.x, e.y - 4, '#a8c8e0', 10, 0.6)
                    burst(e.x, e.y - 10, '#e8f0f8', 4, 0.4)
                    shake = Math.max(shake, 1)
                    if (audible) playSfx('soulrise')
                } else if (e.t === 'pop') {
                    burst(e.x, e.y - 6, '#909aa8', 10, 1.1)
                    burst(e.x, e.y - 6, '#f04040', 4, 0.8)
                    shake = Math.max(shake, 3)
                    if (audible) playSfx('pop')
                    // the ground sentries answer their own fall (#8306,
                    // item 3) — a low murmur under the main line, pushed
                    // not assigned, so a banner never loses its voice
                    popups.push({ msg: cycle(SENTRY_FALL, voiceSentry++), ttl: 60, col: '#909aa8', y: 70 })
                } else if (e.t === 'shrikedie') {
                    // the sky kind falls (slice 17): iron fragments over the
                    // eye's red — the pop's slam, a register thinner
                    burst(e.x, e.y, '#4c5a70', 10, 1.1)
                    burst(e.x, e.y, '#f04040', 4, 0.8)
                    shake = Math.max(shake, 3)
                    if (audible) playSfx('shrikedie')
                    // and the sky kind speaks its own name as it falls
                    // (#8306, item 3) — in its red-eye red
                    popups.push({ msg: cycle(SHRIKE_FALL, voiceShrike++), ttl: 60, col: '#f04040', y: 70 })
                } else if (e.t === 'bellbreak') {
                    // the bell takes the bite: bronze shards, a ring, a shake
                    burst(e.x, e.y + 6, '#c89848', 10, 1.0)
                    burst(e.x, e.y + 6, '#f8f8b0', 5, 0.7)
                    shake = Math.max(shake, 4)
                    if (audible) playSfx('bell')
                } else if (e.t === 'potbreak') {
                    // the pot breaks on the walk: cool clay shards, a dry
                    // crack, a small shake — the walkway's own voice
                    burst(e.x, e.y - 8, '#8d7f74', 10, 1.0)
                    burst(e.x, e.y - 5, '#576070', 6, 0.8)
                    shake = Math.max(shake, 3)
                    if (audible) playSfx('potbreak')
                } else if (e.t === 'secretbreak') {
                    // the niche gives (slice 19): mortar dust over stone
                    // shards, a shard-cache glint, the wall's own shake —
                    // bigger than the pot's, quieter than the bell's
                    burst(e.x, e.y - 6, '#687080', 10, 1.1)
                    burst(e.x, e.y - 8, '#a8b0c0', 6, 0.9)
                    burst(e.x, e.y - 6, '#c8d0e0', 4, 0.7)
                    shake = Math.max(shake, 4)
                    if (audible) playSfx('secretbreak')
                } else if (e.t === 'pickup') {
                    // the gift takes hold — one line per gift, our own
                    const col = e.type === 'spread' ? '#f08020' : e.type === 'shield' ? '#a8d8f8' : '#f8f8b0'
                    const msg = e.type === 'spread' ? 'SPREAD TORCHES!' : e.type === 'shield' ? 'THE SHIELD HOLDS' : 'HOLY LIGHT!'
                    burst(e.x, e.y - 6, col, 12, 1.1)
                    popups = [{ msg, ttl: 80, col }]
                    if (audible) playSfx('pickup')
                } else if (e.t === 'shieldpop') {
                    // the bubble takes it for the plates: a blue scatter, no rattle
                    burst(e.x, e.y - 12, '#a8d8f8', 12, 1.2)
                    burst(e.x, e.y - 12, '#e8f0f8', 6, 0.8)
                    shake = Math.max(shake, 3)
                    if (audible) playSfx('shieldpop')
                } else if (e.t === 'strip') {
                    // the plates leave: steel shards, a rattle, our one line
                    burst(e.x, e.y - 12, '#c0c8d8', 12, 1.2)
                    burst(e.x, e.y - 10, '#8890a8', 6, 0.9)
                    shake = Math.max(shake, 5)
                    flash = 4
                    rumble(180, 1)
                    popups = [{ msg: 'MY PLATES!', ttl: 70, col: '#f8f0a0' }]
                    if (audible) playSfx('strip')
                } else if (e.t === 'death') {
                    burst(e.x, e.y - 10, '#e8e0d0', 14, 1.3)
                    burst(e.x, e.y - 10, '#c83838', 8, 1)
                    shake = 9
                    flash = 6
                    rumble(280, 1)
                    if (audible) playSfx('death')
                    // the knight's own word for the fall (#8067) — his voice
                    // so far is the strip cry alone; the collapse theater
                    // (deathland/deathstrip) carries no lines of its own,
                    // so this one survives to the end
                    popups = [{ msg: cycle(ORRIC_FALL, voiceFall++), ttl: 90, col: '#f8f0a0' }]
                } else if (e.t === 'deathland') {
                    // the collapse lands: dust off the walkway, the world flinches
                    burst(e.x, e.y - 2, '#8890a8', 6, 0.8)
                    shake = Math.max(shake, 5)
                    rumble(140, 1)
                    if (audible) playSfx('deathland')
                } else if (e.t === 'deathstrip') {
                    // THE peel: the plates leave mid-collapse — the signature,
                    // no cry this time (the knight is past shouting)
                    burst(e.x, e.y - 12, '#c0c8d8', 12, 1.2)
                    burst(e.x, e.y - 10, '#8890a8', 6, 0.9)
                    shake = Math.max(shake, 6)
                    flash = 4
                    rumble(200, 1)
                    if (audible) playSfx('deathstrip')
                } else if (e.t === 'finale') {
                    // the ember is spent — slice 5 moved the act's cry here:
                    // the FINALE pays the clear bonus the gate used to pay
                    burst(e.x, e.y - 16, '#f8d048', 16, 1.2)
                    popups = [
                        { msg: `STAGE HELD  +${CFG.CLEAR_SCORE}`, ttl: 110, col: '#f8d048' },
                        // the knight's own word for the held stage (#8142),
                        // under the banner — the peak finally has a voice
                        { msg: cycle(ORRIC_HOLD, voiceHold++), ttl: 110, col: '#f8f0a0', y: 80 },
                    ]
                    if (audible) playSfx('clear')
                } else if (e.t === 'gate') {
                    // the seal drops behind the knight — the yard is the whole
                    // world now, and something in it is already awake. Slice 18:
                    // the parity law — the cry names the cap (even acts: the
                    // empty suit; odd acts: the keeper)
                    burst(e.x, e.y - 20, '#8890a8', 12, 1.0)
                    burst(e.x, e.y - 8, '#5a6270', 8, 0.8)
                    shake = Math.max(shake, 6)
                    flash = 3
                    rumble(240, 1)
                    popups = [{
                        msg: s.keeper && s.keeper.kind === 'husk' ? 'THE HUSK WAKES' : 'THE KEEPER WAKES',
                        ttl: 110, col: '#f04040',
                    }, {
                        // the knight speaks as the seal drops (#8142) — the
                        // gate moment had no line of its own until now
                        msg: cycle(ORRIC_SEAL, voiceSeal++), ttl: 110, col: '#f8f0a0', y: 80,
                    }]
                    if (audible) playSfx('gate')
                } else if (e.t === 'keeperhit') {
                    // one torch, one bite — stone chips off the shell
                    burst(e.x, e.y, '#8890a8', 6, 0.9)
                    burst(e.x, e.y, '#485060', 4, 0.7)
                    shake = Math.max(shake, 2)
                    if (audible) playSfx('keeperhit')
                } else if (e.t === 'keeperbreak') {
                    // THE shell breaks — shards, a ring of stone, a shake
                    burst(e.x, e.y - 20, '#8890a8', 16, 1.3)
                    burst(e.x, e.y - 20, '#c8d0f0', 8, 1.0)
                    burst(e.x, e.y - 16, '#f08020', 6, 0.9)
                    shake = Math.max(shake, 8)
                    flash = 5
                    rumble(300, 1)
                    popups = [{ msg: 'THE SHELL BREAKS', ttl: 110, col: '#c8d0f0' }]
                    if (audible) playSfx('keeperbreak')
                } else if (e.t === 'revive') {
                    // …and RISES AGAIN: the ember within takes the stage
                    burst(e.x, e.y - 18, '#f08020', 14, 1.1)
                    burst(e.x, e.y - 18, '#f8d040', 8, 0.9)
                    shake = Math.max(shake, 4)
                    popups = [{ msg: 'AND RISES AGAIN', ttl: 110, col: '#f08020' }]
                    if (audible) playSfx('revive')
                } else if (e.t === 'keeperdown') {
                    // the ember is spent — the colossus goes down for good
                    burst(e.x, e.y - 18, '#f08020', 12, 1.2)
                    burst(e.x, e.y - 18, '#f8d048', 10, 1.0)
                    shake = Math.max(shake, 8)
                    flash = 4
                    rumble(320, 1)
                    popups = [{ msg: cycle(KEEPER_FALL, voiceKeeper++), ttl: 110, col: '#c8d0f0' }]
                    if (audible) playSfx('keeperdown')
                } else if (e.t === 'huskhit') {
                    // one torch, one bite (slice 18) — the empty suit takes it
                    // like struck iron: plate shavings off a cavity with
                    // nothing in it, and no cry inside to answer
                    burst(e.x, e.y, '#7a8294', 6, 0.9)
                    burst(e.x, e.y, '#3a4150', 4, 0.7)
                    shake = Math.max(shake, 2)
                    if (audible) playSfx('huskhit')
                } else if (e.t === 'huskcharge') {
                    // the release: the telegraph became motion — dust bursts
                    // out from under the suit and the yard flinches
                    burst(e.x, e.y - 2, '#8890a8', 10, 1.1)
                    burst(e.x, e.y - 4, '#5a6272', 6, 0.8)
                    shake = Math.max(shake, 5)
                    rumble(220, 1)
                    if (audible) playSfx('huskcharge')
                } else if (e.t === 'huskdown') {
                    // the empty suit goes down — nothing was ever inside, so
                    // there is no fire to pay: iron hitting iron, one last
                    // time (the finale pays the clear behind this)
                    burst(e.x, e.y - 16, '#7a8294', 14, 1.2)
                    burst(e.x, e.y - 12, '#3a4150', 8, 1.0)
                    shake = Math.max(shake, 8)
                    flash = 4
                    rumble(300, 1)
                    // the empty suit's line is a witness of its silence
                    // (#8067): no cry was ever inside to answer, so the
                    // yard names the emptiness — authored, counter-cycled
                    popups = [{ msg: cycle(HUSK_FALL, voiceHusk++), ttl: 110, col: '#8890a8' }]
                    if (audible) playSfx('huskdown')
                } else if (e.t === 'bonethrow') {
                    burst(e.x, e.y - 12, '#e8e0d0', 5, 0.7)
                    if (audible) playSfx('bonethrow')
                } else if (e.t === 'boneland') {
                    burst(e.x, e.y - 2, '#e8e0d0', 4, 0.6)
                    if (audible) playSfx('boneland')
                } else if (e.t === 'bonehit') {
                    // a bone on the plates — the ledger's own rattle follows
                    burst(e.x, e.y, '#e8e0d0', 6, 0.9)
                    shake = Math.max(shake, 3)
                    if (audible) playSfx('bonehit')
                } else if (e.t === 'coil') {
                    // slice 11: the wind before the bound — dust shivers at the
                    // feet and the coil's ratchet clicks: the telegraph is audible
                    burst(e.x, e.y + 4, '#5c7088', 3, 0.4)
                    if (audible) playSfx('coil')
                } else if (e.t === 'leap') {
                    // the launch: cold sparks and a puff under the springs
                    burst(e.x, e.y + 4, '#98a8bc', 6, 0.8)
                    burst(e.x, e.y + 5, '#5c7088', 4, 0.5)
                    shake = Math.max(shake, 2)
                    if (audible) playSfx('leap')
                } else if (e.t === 'leapland') {
                    // the thud: a dust ring at the authored end of the band
                    burst(e.x, e.y + 4, '#5c7088', 8, 0.9)
                    shake = Math.max(shake, 3)
                    if (audible) playSfx('leapland')
                } else if (e.t === 'loop') {
                    // law 4's cry: the act starts over — harder. One line per
                    // tier, our own; the HUD's ACT readout counts below.
                    // Slice 4: the tiers past the sixth cry the new law — the
                    // needles move (per-tier authored watches, faster march).
                    const line = e.loop === 1 ? 'THE SENTRIES TAKE THE LEDGES'
                        : e.loop === 2 ? 'THE HIGH ROAD IS HELD'
                        : e.loop === 3 ? 'EVERY LEDGE IS WATCHED'
                        : e.loop === 6 ? 'THE NEEDLES MOVE'
                        : e.loop === 7 ? 'THEY MOVE FASTER'
                        : e.loop === 8 ? 'THE FAST WATCH'
                            : 'THEY DO NOT TIRE'
                    popups = [{ msg: line, ttl: 130, col: '#f8d048' }]
                    if (audible) playSfx('loopup')
                }
            }
        }

        const finish = (s) => {
            if (s.phase !== 'over') return
            if (s.score > topScore) {
                topScore = s.score
                try { localStorage.setItem('arcade.armoroptional.top', String(topScore)) } catch { /* private mode */ }
            }
            overAtRef.current = performance.now()
            setFinalInfo({ score: s.score, top: topScore, act: s.loop + 1, kills: s.kills, hits: s.hitsTaken, throws: s.throws })
            setSc('over')
            playSfx('over')
        }

        const startPlay = (opts = {}) => {
            const seed = (Date.now() % 0xffffffff) >>> 0
            gs = makeGame({ seed })
            // the rival run: a second, same-seed instance — the same authored
            // stage, the same hazard schedule. The rival starts 12 px behind:
            // a give against a flawless planner (the no-hit attract bar), and
            // it keeps the two knights from spawning on top of each other.
            rivalG = opts.rival ? makeGame({ seed }) : null
            if (rivalG) rivalG.k.x = CFG.RESPAWN_X - 12
            // the two-player race (slice 21): the same twin, the same spawn
            // offset — separation for two sprites, a give nobody needs but
            // the overlap. P2 is a human; the sim's laws are the fair part.
            twoP = !!opts.twoPlayer
            p2G = twoP ? makeGame({ seed }) : null
            if (p2G) p2G.k.x = CFG.RESPAWN_X - 12
            raceDone = false
            raceRes = null
            parts = []
            popups = []
            shake = 0
            flash = 0
            voiceFall = 0
            voiceCryAct = -1
            voiceKeeper = 0
            voiceHusk = 0
            voiceSeal = 0
            voiceHold = 0
            voiceSentry = 0
            voiceShrike = 0
            keys = { l: false, r: false, u: false, b: false }
            keys2 = { l: false, r: false, u: false, b: false }
            setFinalInfo(null)
            setRaceInfo(null)
            setSc('play')
        }

        // the race's verdict, resolved inside the loop iteration that crosses
        // a boundary (the same discipline finish() keeps): first to the gate
        // (phase 'boss') wins; a down knight loses the race where it stands.
        // A same-tick double crossing goes to the player — home edge, and it
        // is a tick neither of them can feel. The opponent is the rival or
        // player two depending on the mode; the nouns follow the mode.
        const resolveRace = () => {
            const oppG = twoP ? p2G : rivalG
            const noun = twoP ? 'PLAYER TWO' : 'THE RIVAL'
            const pDone = gs.phase !== 'play'
            const rDone = oppG.phase !== 'play'
            if (!pDone && !rDone) return
            raceDone = true
            const gap = Math.abs(Math.round(gs.k.x - oppG.k.x))
            let win = false
            let line = ''
            if (pDone && gs.phase === 'boss') {
                win = true
                line = rDone ? `${noun} WAS ${gap} PX BEHIND` : 'AT THE GATE — FIRST THROUGH'
            } else if (pDone && gs.phase === 'over') {
                line = `DOWN — ${noun} RIDES ON`
            } else if (rDone && oppG.phase === 'boss') {
                line = `${noun} TOOK THE GATE — ${gap} PX AHEAD`
            } else {
                win = true // the opponent's own run ended — nothing left to race
                line = `${noun} IS DOWN — THE GATE IS YOURS`
            }
            raceRes = { win, line, twoP, winner: win ? 'P1' : 'P2' }
            overAtRef.current = performance.now()
            setRaceInfo(raceRes)
            setSc('race')
            playSfx(win ? 'clear' : 'over')
        }

        // the attract demo is the planner's proof run: seed 1, deterministic —
        // the same autopilot armorcheck graduates on (a no-hit clear)
        const buildDemo = () => { demo = makeGame({ seed: 1 }) }

        // the menu's route into a run, for the attract overlay's button
        startRef.current = { solo: () => startPlay(), rival: () => startPlay({ rival: true }) }

        // ---------------------------------------------------- paint ----
        const paint = () => {
            ctx.save()
            if (shake > 0) {
                ctx.translate(((shake * 7919) % 5) - 2, ((shake * 104729) % 5) - 2)
                shake--
            }
            ctx.fillStyle = '#000'
            ctx.fillRect(-4, -4, W + 8, H + 8)
            const s = screenRef.current === 'attract' ? demo : gs
            if (!s) { ctx.restore(); return }
            const camX = camXOf(s)
            paintWorld(ctx, s, s.tick, camX)
            // the opponent knight rides the same world: same stage, same
            // camera. The rival is a ghost — translucency, cool steel, a sky
            // nameplate. Player two is a player — full opacity, green heraldry
            // through art.js's skin hook, a green nameplate. Drawn only while
            // on screen — the camera follows the player.
            const oppG = twoP ? p2G : rivalG
            if (oppG && (screenRef.current === 'play' || screenRef.current === 'race')) {
                const ox = Math.round(oppG.k.x - camX)
                if (ox > -28 && ox < W + 28) {
                    ctx.save()
                    if (!twoP) ctx.globalAlpha = 0.66
                    paintKnight(ctx, { ...oppG.k, grace: 0 }, oppG.tick, camX, twoP ? P2_SKIN : RIVAL_SKIN)
                    ctx.globalAlpha = 1
                    const oy = Math.round(oppG.k.y)
                    const plate = twoP ? 'P2' : 'RIVAL'
                    const col = twoP ? '#78d888' : '#7ab8f0'
                    drawText(ctx, plate, ox - textWidth(plate, 1) / 2, oy - 38, 1, col)
                    ctx.fillStyle = col
                    ctx.fillRect(ox - 1, oy - 31, 3, 3)
                    ctx.restore()
                }
                if (screenRef.current === 'play' && !raceDone) {
                    const d = Math.round(gs.k.x - oppG.k.x)
                    const tag = `${twoP ? 'TWO PLAYERS' : 'RIVAL RUN'} · ${d === 0 ? 'LEVEL' : d > 0 ? `AHEAD ${d}` : `BEHIND ${-d}`}`
                    // second line: the HUD's own SCORE readout owns the top row
                    drawText(ctx, tag, W / 2 - textWidth(tag, 1) / 2, 22, 1, '#f8d048')
                }
            }
            parts = parts.filter((p) => p.ttl > 0)
            for (const p of parts) {
                p.x += p.vx; p.y += p.vy; p.ttl--
                ctx.globalAlpha = Math.min(1, p.ttl / 12)
                ctx.fillStyle = p.col
                ctx.fillRect(Math.round(p.x - camX - 1.5), Math.round(p.y - 1.5), 3, 3)
            }
            ctx.globalAlpha = 1
            popups = popups.filter((p) => p.ttl > 0)
            for (const p of popups) {
                p.ttl--
                ctx.globalAlpha = p.ttl > 25 ? 1 : p.ttl / 25
                drawText(ctx, p.msg, W / 2 - textWidth(p.msg, 2) / 2, p.y ?? 56, 2, p.col)
            }
            ctx.globalAlpha = 1
            if (flash > 0) {
                ctx.fillStyle = `rgba(248,248,255,${flash / 30})`
                ctx.fillRect(0, 0, W, H)
                flash--
            }
            ctx.restore()
            paintHud(ctx, s, topScore)
            // the collapse rides OVER the cabinet chrome (#7505): a pit death
            // freezes the knight at y≈215 and the HUD band (y≥H-16) would
            // otherwise swallow the whole theater — the death is the show.
            if (s.k.dead) paintKnight(ctx, s.k, s.tick, camX)
        }

        // ---------------------------------------------------- frame ----
        const frame = (ts) => {
            raf = requestAnimationFrame(frame)
            if (!last) last = ts
            const ft = Math.min(ts - last, 250)
            last = ts
            if (pausedRef.current) return
            if (contractHoldsLoop()) acc = 0
            else {
                acc += ft
                while (acc >= SIM_MS) {
                    acc -= SIM_MS
                    if (screenRef.current === 'attract' && demo) {
                        step(demo, plan(demo))
                        handleEvents(demo, false)
                        if (demo.phase === 'over') buildDemo()
                    } else if (screenRef.current === 'play' && gs && gs.phase !== 'over') {
                        step(gs, { left: keys.l, right: keys.r, up: keys.u, b: keys.b })
                        handleEvents(gs, true)
                        if (rivalG && !raceDone) {
                            // the rival rides the same laws: the planner's pad,
                            // the sim's step. Its fx stay silent — the rival's
                            // cabinet is a ghost's one.
                            step(rivalG, plan(rivalG))
                            rivalG.fx.length = 0
                            resolveRace()
                        }
                        if (twoP && p2G && !raceDone) {
                            // player two rides the same laws on the same stage:
                            // the WASD + F pad, the sim's step. Its fx drain
                            // silently like the rival's — the race reads through
                            // the nameplates and the AHEAD/BEHIND tag, not a
                            // second cabinet of popups and shakes.
                            step(p2G, { left: keys2.l, right: keys2.r, up: keys2.u, b: keys2.b })
                            p2G.fx.length = 0
                            resolveRace()
                        }
                        if (!raceDone) finish(gs)
                    }
                }
            }
            paint()
        }

        // ---------------------------------------------------- input ----
        const onDown = (e) => {
            const code = e.shiftKey && e.code === 'Slash' ? 'Question' : e.code
            if (code === 'Question') {
                if (screenRef.current === 'play') { pausedRef.current = !pausedRef.current; setPaused(pausedRef.current) }
                return
            }
            if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Space'].includes(code)) e.preventDefault()
            const sc = screenRef.current
            if (sc === 'attract') {
                // 1 (or anything else) = the solo run; 2 = the rival run;
                // 3 = the two-player race — the desktop keyboard option. No
                // attract button and no touchpad for it: Jon's law keeps the
                // second human off the phone (CPU is the default).
                if (code === 'Digit2' || code === 'Numpad2') startPlay({ rival: true })
                else if (code === 'Digit3' || code === 'Numpad3') startPlay({ twoPlayer: true })
                else startPlay()
                return
            }
            if (sc === 'over') {
                if (performance.now() - overAtRef.current < 800) return
                if (code === 'Enter' || code === 'KeyR' || code === 'Space') { startPlay(); return }
                setSc('attract'); return
            }
            if (sc === 'race') {
                if (performance.now() - overAtRef.current < 800) return
                // the run-back keeps the mode: a two-player race runs back
                // two-player, a rival run runs back against the automaton
                if (code === 'Enter' || code === 'KeyR' || code === 'Space') { startPlay(twoP ? { twoPlayer: true } : { rival: true }); return }
                setSc('attract'); return
            }
            if (pausedRef.current) return
            if (code === 'ArrowLeft') keys.l = true
            else if (code === 'ArrowRight') keys.r = true
            else if (code === 'ArrowUp') keys.u = true
            else if (code === 'Space') keys.b = true // the torch is the action button
            // P2's pad — the repo's two-player convention (WASD + F, per
            // Contra/RType). Live only in the two-player race; in every other
            // mode these keys do nothing.
            else if (twoP) {
                if (code === 'KeyA') keys2.l = true
                else if (code === 'KeyD') keys2.r = true
                else if (code === 'KeyW') keys2.u = true
                else if (code === 'KeyF') keys2.b = true
            }
        }
        const onUp = (e) => {
            if (e.code === 'ArrowLeft') keys.l = false
            else if (e.code === 'ArrowRight') keys.r = false
            else if (e.code === 'ArrowUp') keys.u = false
            else if (e.code === 'Space') keys.b = false
            else if (e.code === 'KeyA') keys2.l = false
            else if (e.code === 'KeyD') keys2.r = false
            else if (e.code === 'KeyW') keys2.u = false
            else if (e.code === 'KeyF') keys2.b = false
        }
        const onPointer = (e) => {
            const sc = screenRef.current
            if (sc === 'attract') {
                // the menu's own button answers for itself (see the JSX)
                if (e.target && e.target.closest && e.target.closest('[data-armor-rival]')) return
                startPlay(); return
            }
            if (sc === 'over') {
                if (performance.now() - overAtRef.current < 800) return
                startPlay()
            } else if (sc === 'race') {
                if (performance.now() - overAtRef.current < 800) return
                startPlay(twoP ? { twoPlayer: true } : { rival: true })
            }
        }

        window.addEventListener('keydown', onDown)
        window.addEventListener('keyup', onUp)
        window.addEventListener('pointerdown', onPointer)

        const resize = () => {
            const r = wrap.getBoundingClientRect()
            if (!r.width || !r.height) return
            const s = fitFill(W, H, r.width - 8, r.height - 60)
            canvas.style.width = `${W * s}px`
            canvas.style.height = `${H * s}px`
        }
        window.addEventListener('resize', resize)

        buildDemo()
        resize()
        raf = requestAnimationFrame(frame)

        // the economy's two notches, on demand: zero the mercy and step the
        // knight INTO the nearest patrol — the sim's own bounds clamp would
        // snap a teleported spiker straight back to its authored range, so
        // the knight is the one that moves. notch() twice is strip-then-death.
        const notch = () => {
            if (!gs || gs.phase !== 'play' || gs.k.dead) return false
            gs.k.grace = 0
            let nearest = null
            for (const s of gs.spikers) {
                if (!s.alive) continue
                if (nearest === null || Math.abs(s.x - gs.k.x) < Math.abs(nearest.x - gs.k.x)) nearest = s
            }
            if (!nearest) return false
            gs.k.x = nearest.x
            step(gs, {})
            return true
        }

        // ---------------------------------------------------- DEV ----
        if (import.meta.env.DEV) {
            window.__armoroptionalTest = {
                probe: () => {
                    const s = screenRef.current === 'attract' ? demo : gs
                    if (!s) return { screen: screenRef.current }
                    return {
                        screen: screenRef.current,
                        tick: s.tick, phase: s.phase,
                        x: Math.round(s.k.x), y: Math.round(s.k.y),
                        armor: s.k.armor, grace: s.k.grace, dead: s.k.dead,
                        lives: s.lives, loop: s.loop, score: s.score,
                        hits: s.hitsTaken, throws: s.throws, kills: s.kills,
                        spikers: s.spikers.filter((sp) => sp.alive).length,
                        torch: !!s.torch,
                        spread: s.power.spread, shield: s.power.shield, invT: s.power.invT,
                        bells: s.bells.filter((b) => b.alive).length,
                        pots: s.pots.filter((p) => p.alive).length,
                        secrets: s.secrets.filter((sec) => sec.alive).length,
                        icons: s.icons.length, fan: s.fan.length,
                        rival: rivalG ? { x: Math.round(rivalG.k.x), phase: rivalG.phase, tick: rivalG.tick } : null,
                        p2: p2G ? { x: Math.round(p2G.k.x), phase: p2G.phase, tick: p2G.tick } : null,
                        twoP,
                        p2keys: { ...keys2 },
                        race: raceRes ? { win: raceRes.win, winner: raceRes.winner } : null,
                        hash: stateHash(s),
                    }
                },
                start: () => startPlay(),
                // the rival run on demand (item 6): the CPU opponent's default
                rival: () => startPlay({ rival: true }),
                // the two-player race on demand (slice 21): the desktop
                // keyboard option — P2 rides WASD + F, never the touchpad
                twoP: () => startPlay({ twoPlayer: true }),
                // the harness shortcut for the two-player verdict: put P2 at
                // the gate's edge and let the LIVE loop resolve the race (the
                // same discipline the drain hook keeps for the curtain)
                p2warp: () => { if (twoP && p2G) { p2G.k.x = CFG.EXIT_X - 8; return true } return false },
                // slice 32: the second arena's harness shortcuts — seat the
                // knight at the seal (the same discipline p2warp keeps) and
                // set the act, so the browser drive can photograph BOTH
                // arenas without walking the march. The seat is EXIT_X exactly
                // (armorcheck's atGate): the spiker loop runs before the gate
                // check inside step(), so a short grace covers the one tick
                // between seat and seal — after the seal the watch holds its
                // breath and the fight's own laws keep the knight safe.
                warpGate: () => { if (gs && gs.phase === 'play') { gs.k.x = CFG.EXIT_X; gs.k.grace = 24; return true } return false },
                setAct: (n) => { if (gs) { gs.loop = n >>> 0; return true } return false },
                raceResult: () => raceRes,
                notch,
                // slice 2's knobs: ring a bell through the sim's own laws, or
                // hand the knight a gift directly (the browser drive's route)
                ring: (i) => (gs ? ringBellAt(gs, i) : false),
                // the polish pass: smash a pot through the sim's own laws —
                // the same convenience the bells get (a real walk-in is the
                // proof; this is the harness shortcut)
                smash: (i) => (gs ? smashPotAt(gs, i) : false),
                // slice 19: the same convenience for the hidden niches — a real
                // platform jump is the proof; this is the harness shortcut
                secret: (i) => (gs ? smashSecretAt(gs, i) : false),
                give: (type) => { if (!gs) return false; grantPower(gs, type); return true },
                // the browser drive's deterministic game over: one life,
                // plates off, one contact — then the LIVE loop runs the death
                // spin and the curtain (a hook that flips the phase itself
                // would step past finish(), which only runs inside a loop
                // iteration that crosses the boundary)
                drain: () => {
                    if (!gs || gs.phase !== 'play' || gs.k.dead) return false
                    gs.lives = 1
                    gs.k.armor = 0
                    return notch()
                },
                hash: () => (gs ? stateHash(gs) : 0),
                gameTime: () => (gs ? gs.tick / 60 : 0),
                simSleep: (secs) => new Promise((res) => {
                    const target = gs ? gs.tick + Math.round(secs * 60) : 0
                    const iv = setInterval(() => {
                        if (!gs || gs.tick >= target || screenRef.current !== 'play') { clearInterval(iv); res() }
                    }, 16)
                }),
            }
            exposeGame({
                id: 'armor-optional',
                // one action button, two vocabularies: the physical A button
                // (Space — the torch) and the sim's pad field, named 'b' since
                // slice 1. The contract reads 'a', the nightly bot synthesizes
                // what it sees — both names are true of this button.
                buttons: ['left', 'right', 'up', 'a', 'b'],
                reset: (seed) => {
                    contractSeed = seed >>> 0
                    gs = makeGame({ seed: contractSeed })
                    parts = []; popups = []; shake = 0; flash = 0
                    voiceFall = 0; voiceCryAct = -1; voiceKeeper = 0; voiceHusk = 0
                    voiceSeal = 0; voiceHold = 0; voiceSentry = 0; voiceShrike = 0
                    keys = { l: false, r: false, u: false, b: false }
                    setSc('play')
                },
                tick: (pad) => {
                    if (!gs || gs.phase === 'over') return
                    // the action answers to either vocabulary (see buttons above)
                    const act = !!(pad.b || pad.a)
                    step(gs, { left: !!pad.left, right: !!pad.right, up: !!pad.up, b: act })
                    handleEvents(gs, false)
                },
                state: () => publicState(gs),
                canvas: () => canvas,
                snapshot: () => JSON.parse(JSON.stringify(gs)),
                restore: (s) => { gs = s },
            })
            mountDbg({
                title: 'ARMOR OPTIONAL',
                getState: () => {
                    const s = gs || demo
                    if (!s) return ['no state']
                    return [
                        `screen ${screenRef.current} · phase ${s.phase} · tick ${s.tick} · act ${s.loop + 1}`,
                        `x ${Math.round(s.k.x)} y ${Math.round(s.k.y)} · armor ${s.k.armor === 1 ? 'PLATES' : 'UNDERSHORTS'} · grace ${s.k.grace}`,
                        `lives ${s.lives} · score ${s.score} · hits ${s.hitsTaken} · throws ${s.throws} · kills ${s.kills}`,
                        `foes ${s.spikers.filter((sp) => sp.alive).length}/${s.spikers.length} · bounds ${s.spikers.filter((sp) => sp.alive && sp.kind === 'leaper').map((sp) => sp.st).join(',') || 'none'} · torch ${s.torch ? 'in flight' : 'held'}${s.fan.length ? ` · fan ${s.fan.length}` : ''}`,
                        `gifts: ${[s.power.spread ? 'SPREAD' : null, s.power.shield ? 'SHIELD' : null, s.power.invT > 0 ? `LIGHT ${s.power.invT}` : null].filter(Boolean).join(' ') || 'none'} · bells ${s.bells.filter((b) => b.alive).length}/3 · pots ${s.pots.filter((p) => p.alive).length}/${s.pots.length} · drops ${s.icons.length}`,
                        ...(rivalG ? [`rival run · rival x ${Math.round(rivalG.k.x)} · phase ${rivalG.phase}${raceDone ? ` · ${raceRes.win ? 'WON' : 'LOST'}` : ''}`] : []),
                        ...(twoP && p2G ? [`two-player · P2 x ${Math.round(p2G.k.x)} · phase ${p2G.phase}${raceDone ? ` · ${raceRes.winner === 'P1' ? 'P1' : 'P2'} TAKES THE GATE` : ''}`] : []),
                        `hash ${(stateHash(s) >>> 0).toString(16)}`,
                    ]
                },
                actions: [
                    { label: 'NOTCH (plates off)', run: () => (notch() ? `hits ${(gs.hitsTaken)}` : 'no run') },
                    { label: 'GRACE 999', run: () => { if (gs) { gs.k.grace = 999; return 'mercy lit' } return 'no run' } },
                    { label: 'RING BELL 1', run: () => (gs && ringBellAt(gs, 0) ? 'the bell drops its gift' : 'no bell / no run') },
                    { label: 'RING BELL 2', run: () => (gs && ringBellAt(gs, 1) ? 'the bell drops its gift' : 'no bell / no run') },
                    { label: 'RING BELL 3', run: () => (gs && ringBellAt(gs, 2) ? 'the bell drops its gift' : 'no bell / no run') },
                    { label: 'SMASH POT', run: () => { if (!gs) return 'no run'; for (let i = 0; i < gs.pots.length; i++) if (smashPotAt(gs, i)) return 'the pot breaks'; return 'no pot / no run' } },
                    { label: 'SMASH SECRET', run: () => { if (!gs) return 'no run'; for (let i = 0; i < gs.secrets.length; i++) if (smashSecretAt(gs, i)) return 'the niche gives: gift drops, +150 shards'; return 'no secret / no run' } },
                    { label: 'GIVE: SPREAD', run: () => { if (!gs) return 'no run'; grantPower(gs, 'spread'); return 'the fan rides every throw' } },
                    { label: 'GIVE: SHIELD', run: () => { if (!gs) return 'no run'; grantPower(gs, 'shield'); return 'the next hit is somebody else\'s' } },
                    { label: 'GIVE: HOLY LIGHT', run: () => { if (!gs) return 'no run'; grantPower(gs, 'inv'); return 'nothing lands for six seconds' } },
                    { label: 'WARP: GATE', run: () => { if (gs) { gs.k.x = CFG.EXIT_X; return 'at the gate' } return 'no run' } },
                    { label: 'ACT: NEXT', run: () => { if (gs) { gs.loop++; return `act ${gs.loop + 1}` } return 'no run' } },
                    { label: 'P2: WARP TO GATE', run: () => { if (twoP && p2G) { p2G.k.x = CFG.EXIT_X - 8; return 'P2 at the gate' } return 'no two-player run' } },
                    { label: 'PLANNER ×60', run: () => { if (!gs) return 'no run'; for (let i = 0; i < 60; i++) step(gs, plan(gs)); return `tick ${gs.tick}` } },
                ],
            })
        }

        exposeFeedbackState(() => ({
            tick: gs ? gs.tick : 0, score: gs ? gs.score : 0,
            done: !!gs && gs.phase === 'over', phase: gs ? gs.phase : 'attract',
        }))

        return () => {
            unexposeFeedbackState()
            if (import.meta.env.DEV) {
                if (window.__armoroptionalTest) delete window.__armoroptionalTest
                unmountDbg()
                unexposeGame()
            }
            window.removeEventListener('keydown', onDown)
            window.removeEventListener('keyup', onUp)
            window.removeEventListener('pointerdown', onPointer)
            window.removeEventListener('resize', resize)
            cancelAnimationFrame(raf)
            canvas.remove()
        }
    }, [])

    const handleResume = () => { setPaused(false); pausedRef.current = false }
    const play = screen === 'play'

    return (
        <div className="fixed inset-0 bg-black flex items-center justify-center overflow-hidden select-none" style={{ touchAction: 'none' }}>
            <div ref={stageRef} className="absolute inset-0 flex items-center justify-center" />

            {screen === 'attract' && (
                <div className="absolute inset-0 bg-black/55 flex flex-col items-center justify-center text-center px-6 pointer-events-none">
                    <AttractMessage className="mb-6 text-amber-100/80" messages={MESSAGES} />
                    <p className="text-lg font-mono font-bold animate-pulse text-amber-300">{PRESS}</p>
                    <button
                        data-armor-rival
                        className="pointer-events-auto mt-5 px-4 py-2 border border-sky-400/60 text-sky-300 font-mono text-sm font-bold hover:bg-sky-400/10 active:bg-sky-400/20"
                        onPointerDown={(e) => { e.stopPropagation(); startRef.current?.rival() }}
                    >
                        RIVAL RUN — RACE THE AUTOMATON
                    </button>
                    <p className="mt-2 text-xs font-mono text-amber-100/50">PRESS 2 FOR THE RIVAL RUN</p>
                    <p className="mt-1 text-xs font-mono text-emerald-300/60">PRESS 3 FOR TWO PLAYERS — P2: WASD + F</p>
                </div>
            )}

            {screen === 'race' && raceInfo && (
                <div className="absolute inset-0 bg-black/70 flex flex-col items-center justify-center text-center font-mono px-6">
                    <h2 className={`text-4xl font-black mb-2 ${(raceInfo.twoP || raceInfo.win) ? 'text-amber-300' : 'text-red-400'}`} style={{ textShadow: '3px 3px 0 #000' }}>
                        {raceInfo.twoP
                            ? (raceInfo.winner === 'P1' ? 'PLAYER ONE TAKES THE GATE' : 'PLAYER TWO TAKES THE GATE')
                            : (raceInfo.win ? 'THE GATE IS YOURS' : 'THE RIVAL RIDES ON')}
                    </h2>
                    <p className="text-sm text-amber-100/80 mb-4">{raceInfo.line}</p>
                    <p className="text-sm text-amber-100/80 mb-2">ENTER / R runs it back</p>
                    <p className="animate-pulse font-bold">TAP / PRESS ANY KEY</p>
                </div>
            )}

            {screen === 'over' && finalInfo && (
                <div className="absolute inset-0 bg-black/70 flex flex-col items-center justify-center text-center font-mono px-6">
                    <h2 className="text-4xl font-black mb-2 text-red-400" style={{ textShadow: '3px 3px 0 #000' }}>NO PLATES. NO KNIGHT.</h2>
                    <p className="text-lg">{String(finalInfo.score).padStart(6, '0')}</p>
                    <p className="text-sm text-amber-300/80 mb-4">TOP {String(finalInfo.top).padStart(6, '0')} &middot; ACT {finalInfo.act} &middot; {finalInfo.kills} spikers &middot; {finalInfo.hits} hit{finalInfo.hits === 1 ? '' : 's'} taken</p>
                    <p className="text-sm text-amber-100/80 mb-2">ENTER / R runs it back</p>
                    <p className="animate-pulse font-bold">TAP / PRESS ANY KEY</p>
                </div>
            )}

            {paused && <PauseOverlay game={GAMES.find((g) => g.label === 'ARMOR OPTIONAL')} onResume={handleResume} />}
            <VirtualControls visible={play && !paused} />
        </div>
    )
}

export default ArmorOptionalGame