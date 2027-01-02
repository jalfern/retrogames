// SMASH TV — the cabinet shell: top-down arena over the pure sim, twin-stick
// input (Arrows move, IJKL fires, Space fires the way you face, B firebombs),
// HUD strip with 1UP/HI board + weapon rack + energy meter, announcer barks,
// attract mode replaying the autopilot's OWN proven run tick-for-tick (the
// same run smashcheck grades), all art and audio synthesized at runtime.
//
// Layout: 1. setup 2. effects/events 3. render 4. loop 5. input
// 6. DEV hook + DebugKit 7. React.

import React, { useEffect, useRef, useState, useCallback } from 'react'
import { fitStage } from '../../utils/fitCanvas'
import PauseOverlay from '../../components/PauseOverlay'
import VirtualControls from '../../components/VirtualControls'
import { GAMES } from '../../config/games'
import { audioController } from '../../utils/AudioController'
import { mountDbg, unmountDbg } from '../../utils/DebugKit'
import { exposeGame, unexposeGame, contractHoldsLoop, exposeFeedbackState, unexposeFeedbackState, seedFromQuery } from '../../utils/gameContract'
import { CW, CH, HUD_H, CELL, GW, GH, exitsOf, ENEMIES, WEAPONS, TOTAL_ROOMS, PRIZE_PTS, POWER_PTS, BLADE_R, SNAKE_TELEGRAPH } from './levels.js'
import { makeGame, step, stateHash, CFG, comboColor, flickerPhase, FLAME_LIFE, MISSILE_LIFE, trainSegs } from './sim.js'
import { plan, decidePad, padToInp } from './planner.js'
import { isWatchKey, isTakeoverKey, playWatchStart, playWatchStop, watchSfxLog } from '../../utils/watch'
import WatchButton, { WatchToast, AttractWatchButton } from '../../components/WatchButton'
import { makeSlot, setSlotKind, padFor } from '../../utils/slotSources'
import { pressSlot, releaseSlot, slotActive, clearSlot, currentPad, connectedSlots } from '../../utils/onePad'
import { buildSprites, buildFloor, KEY } from './art.js'
import { wallCell, NEON_TOP, CHROME, borderRivet } from './walls.js'
import { playerFrame, GUN, STOCK, gunPose } from './sprite.js'
import { enemyFrame, ENEMY_FRAMES, CHARGE, TELEGRAPH, OUTLINE, bossMouth, ADD_TELEGRAPH, BOSS_DEATH_T } from './enemies.js'
import { muzzleFlash, casingCol, killShake, recoilKick, shutterPhase, SHUTTER_TICKS, shellKick, barrelHot, GLINT_TICKS, glintPhase, goreSet, shardSet, SHARD_TICKS, GORE_TICKS, STAIN_TICKS, stainRadius, scorchSet, SCORCH_TICKS, scorchSize, camPan, FAR_EXIT_PX, farExitPx, SHUTTER_CONFIRM, MARK, markSide, edgeMarks, camLead, SPAWN_CUE, edgeRow, LAND_FLASH_TICKS, landFlashPhase, THREAT_MARK_TICKS, threatMarkPhase, entryRingPhase, entryRingR, entryScale, ZOOM_SETTLE } from './juice.js'
import { BAR, PIP, POWER_LABEL, ICON, bombReady, hiRoll, RACK_FLASH, respawnState, powerLow, LOW_SHIFT, LOW_LABEL_SHIFT } from './hud.js'
import { fireTimbre, BONUS_JINGLE, MURMUR, MURMUR_SWELL, MURMUR_HYPE_FREQ, WHOOSH, ALERT, POWER_PING } from './audio.js'
import { attractFrame, DIM } from './attract.js'

const SIM_MS = 1000 / 60
const ROOM_NAMES = [
    'DOME OF THE CAMERAS', 'TURRET ALLEY', 'THE GRANADIERS', 'BONUS! RUN, CONTESTANTS, RUN!',
    'HEAVY WEATHER', 'THE KILL FLOOR', 'BONUS! THE AUDIENCE DEMANDS IT', 'GAUNTLET OF THE STARS',
    'THE ANNOUNCER',
]
const BARKS = [
    'DA DA-DA-DA-DAAAA!', 'I\u2019D LIKE TO THANK MY AGENT!', 'THE AUDIENCE ADORES YOU!',
    'RATING: EXTREME!', 'THAT\u2019S THE STUFF!', 'SMASH! SMASH! SMASH!',
]
let proven = null
const provenRun = () => { if (!proven) proven = plan(0); return proven }

const SmashTVGame = () => {
    const stageRef = useRef(null)
    const [screen, setScreen] = useState('attract')
    const [paused, setPaused] = useState(false)
    const screenRef = useRef('attract')
    const pausedRef = useRef(false)
    const overAtRef = useRef(0)
    const [watching, setWatching] = useState(false) // #1637 WATCH: the proven brain runs seat 1
    const watchingRef = useRef(false)
    const setMode = useCallback((m) => { screenRef.current = m; setScreen(m) }, [])
    const hudRef = useRef({})
    const setHud = (k) => (el) => { hudRef.current[k] = el }
    const board = () => { try { return JSON.parse(localStorage.getItem('smashtv.board') || '[]') } catch { return [] } }

    useEffect(() => {
        const wrap = stageRef.current
        if (!wrap) return undefined
        const SP = buildSprites()
        const canvas = document.createElement('canvas')
        canvas.dataset.smashStage = '1'
        canvas.width = CW; canvas.height = CH
        canvas.className = 'block w-full h-full'
        canvas.style.imageRendering = 'pixelated'
        canvas.style.touchAction = 'none'
        wrap.appendChild(canvas)
        const ctx = canvas.getContext('2d')
        ctx.imageSmoothingEnabled = false

        let gs = makeGame(0)
        let floor = buildFloor(0, 0, gs.roomData.gw * CELL)
        let raf = 0, last = 0, acc = 0
        let demoAt = 0, toast = 0, toastMsg = '', shake = 0, flash = 0, roomTotal = 0, roomBump = 0, clearedAt = -1, rackFlash = 0, hiShown = board()[0]?.score || 0
        let camX = 0 // #1973: arena camera — big rooms run wider than the screen
        let camF = -1e9 // #1978: float camera position (the uniform pan); -1e9 = snap on the first frame
        // #2521: the entry pull-back. zs is the view scale, zt ticks since the
        // room opened (juice.js entryScale owns the curve). Prototype knob:
        // ?scale=<f> pins the scale (clamped 0.5..1, 1 = the old framing) and
        // ?nozoom=1 turns the reveal off — side-by-side shots of both boards.
        let zs = 1, zt = ZOOM_SETTLE
        const qZoomOff = new URLSearchParams(window.location.search).has('nozoom')
        const qZoomPin = (() => {
            const v = parseFloat(new URLSearchParams(window.location.search).get('scale'))
            return Number.isFinite(v) ? Math.min(1, Math.max(0.5, v)) : null
        })()
        const glint = [0, 0] // #1950: per-seat mount-glint countdown (draw frames)
                const held = new Set()
        let bombEdge = false
        // #13305 gap 2: the continue ask answers on a fresh press — a trigger
        // held through the death must not skip the countdown beat.
        let contAskPrev = { fire: false, bomb: false }
        const evLog = []
        const parts = []
        const pops = []
        // #2044 bonus gibs + floor stains (draw layer only; the sim never sees them)
        const gibs = []
        const stains = []
        // #4722 droid scorch marks (draw layer only): a charred burn under every
        // machine wreck, so the kill site reads as hot studio floor, not bare tile.
        const scorches = []
        // #2028 off-camera add-entry cues (draw layer only): {x, y, t} from the
        // boss's spawn events; the chip's side is re-read per frame so it dies
        // the tick the camera pans onto the add
        const spawnCues = []
        // #2507 item 2 landing beat (draw layer only): landFx = the shrinking
        // ring where a dodged respawn came down; threatFx = the bracket on the
        // body that owns the old door cell. Fed by the respawn event's beat.
        const landFx = []
        const threatFx = []
        // #2507 item 1 entry rings (draw layer only): every enemy the studio
        // throws in — room openers included — wears the add-ring language on
        // arrival, so nothing materializes silently inside the frame.
        const bornFx = []

        // #496 seat 2 is a SLOT (off / human / cpu / model). A human seat reads
        // onePad slot 2 (gamepad 2 via the bridge, or P2 keys mapped below);
        // the cpu seat emits pads from the planner; the model seat is fed by
        // __game.step([p1, p2]). Every source folds into the same pad shape.
        const p2slot = makeSlot('off', {
            padIndex: 2,
            emit: () => decidePad(gs, 1),
        })
        let seatMode = 'off'
        let modelP2 = null
        let p2BombEdge = false
        const say = (m) => { toastMsg = m; toast = 140 }
        const burst = (x, y, n, col, sp = 2.4) => {
            for (let i = 0; i < n; i++) {
                const a = Math.random() * Math.PI * 2, s = 0.5 + Math.random() * sp
                parts.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, t: 0, col })
            }
        }
        const pop = (x, y, txt, col) => pops.push({ x, y, txt, col, t: 0 })

        const handleEvents = (evts) => {
            for (const e of evts) evLog.push({ ...e, tick: gs.tick })
            if (evLog.length > 240) evLog.splice(0, evLog.length - 240)
            for (const e of evts) {
                if (e.type === 'room') {
                    floor = buildFloor(e.room, gs.seed, gs.roomData.gw * CELL)
                    say(ROOM_NAMES[e.room])
                    roomTotal = 0; roomBump = 0; clearedAt = -1; zt = 0
                    if (e.bonus) {
                        for (const [fq, dl, d, v] of BONUS_JINGLE) audioController.playTone(fq, d, 'square', v, dl)
                        flash = 8
                    }
                    else audioController.playSweep(140, 320, 0.25, 'sawtooth', 0.06)
                } else if (e.type === 'score') { roomTotal += e.pts; roomBump = 8 }
                else if (e.type === 'shoot') {
                    const t = fireTimbre(e.weapon)
                    if (t.sweep) audioController.playSweep(t.sweep.f0, t.sweep.f1, t.sweep.dur, t.type, t.vol)
                    else for (const [fq, dl, d] of t.notes) audioController.playTone(fq, d, t.type, t.vol, dl)
                    const p = gs.players[e.pi || 0] || gs.player, [ax, ay] = p.aim
                    const col = casingCol(e.weapon || gs.weapon)
                    // #1950: the heavies rattle the whole shell — the carriage
                    // kick alone vanishes at phone scale
                    shake = Math.max(shake, shellKick(e.weapon || gs.weapon))
                    for (let i = 0; i < 3; i++) parts.push({ x: p.x + ax * 6, y: p.y + ay * 6, vx: -ax * (1 + Math.random()) + (Math.random() - 0.5) * 1.6, vy: -ay * (1 + Math.random()) - 0.6, t: 0, col, grav: 0.18 })
                }
                else if (e.type === 'enemyHit') { audioController.playNoise(0.03, 0.05); burst(e.x || gs.player.x, e.y || gs.player.y, 3, '#ffd23f') }
                else if (e.type === 'kill') {
                    audioController.playSweep(420, 90, 0.16, 'square', 0.07)
                    // #4722: a machine wreck burns the studio floor. The spark burst
                    // fades in 20 ticks; this scorch keeps the kill site painted as the
                    // wreck cools, so the room never shows an unpainted tile under a
                    // downed droid. Presentation-only — the sim never sees it.
                    // (#4725 rebase note: hoisted above the steel family so the
                    // scorch stays inside #4722's source-pin distance budget.)
                    scorches.push({ x: e.x, y: e.y + 2, r: scorchSize(e.kind, e.bossAdd), set: scorchSet(), t: 0 })
                    while (scorches.length > 12) scorches.shift()
                    if (e.kind === 'boss') {
                        burst(e.x, e.y, 9, '#ffd23f', 4)
                    } else {
                        // #4725: hardware does not bleed — the droid breaks into
                        // steel plates on the spark line, and the walkcam skews
                        // one glass lens chip (its eye). The host keeps his
                        // pinned multi-explosion; the crowd keeps its red.
                        burst(e.x, e.y, 9, '#b8c6dc', 2.2)
                        audioController.playNoise(0.08, 0.12)
                        audioController.playTone(70, 0.09, 'square', 0.05)
                        if (e.kind === 'walkcam') audioController.playSweep(1500, 950, 0.06, 'triangle', 0.05)
                        for (const g of shardSet(undefined, e.kind === 'walkcam')) gibs.push({ x: e.x, y: e.y, ...g, t: 0, fam: 'metal', life: SHARD_TICKS })
                    }
                    while (gibs.length > 48) gibs.shift()
                    shake = Math.max(shake, killShake(e.kind, e.bossAdd))
                    if (e.kind === 'boss') flash = 16
                } else if (e.type === 'civKill') {
                    // #2044: the cabinet's splatter — red gibs with a bone chip, a
                    // floor stain, and a wet thud under the combo chime (the old
                    // blue spark made the bonus round read like an enemy pop).
                    audioController.playSweep(300 + e.combo * 60, 90, 0.12, 'square', 0.06)
                    audioController.playNoise(0.1, 0.14)
                    audioController.playSweep(150, 55, 0.1, 'triangle', 0.08)
                    for (const g of goreSet()) gibs.push({ x: e.x, y: e.y, ...g, t: 0, fam: 'red', life: GORE_TICKS })
                    stains.push({ x: e.x, y: e.y + 3, r: stainRadius(e.combo), t: 0 })
                    while (stains.length > 14) stains.shift()
                    if (e.combo === 5) say('THE CROWD GOES WILD!')
                } else if (e.type === 'scream') audioController.playSweep(760 + Math.random() * 320, 1500, 0.09, 'square', 0.04)
                else if (e.type === 'crateBreak') {
                    audioController.playNoise(0.14, 0.08); burst(e.x, e.y, 10, '#5dc8ff')
                    say(`${WEAPONS[e.weapon].name}!`)
                } else if (e.type === 'pickup') {
                    if (e.t === 'weapon') { audioController.playSweep(500, 1500, 0.2, 'square', 0.08); const q = gs.players[e.pi || 0] || gs.player; pop(q.x, q.y - 12, WEAPONS[e.w].name, '#8fff9f'); if (!e.pi) rackFlash = RACK_FLASH; glint[e.pi || 0] = GLINT_TICKS }
                    else if (e.t === 'prize') {
                        // the prize chime: a coin climb under the +5010 floater —
                        // the cabinet's "big money" beat, one sweep per grab.
                        audioController.playSweep(880, 1760, 0.16, 'square', 0.07)
                        audioController.playSweep(1320, 2640, 0.12, 'square', 0.04)
                        const q = gs.players[e.pi || 0] || gs.player
                        pop(q.x, q.y - 12, `+${PRIZE_PTS}`, '#ffd23f')
                        burst(e.x ?? q.x, e.y ?? q.y, 6, '#ffd23f', 1.6)
                    }
                    else if (e.t === 'power') {
                        // the manual's other pick-ups (#11680): each wears its own
                        // voice under the +5010 floater — a whoosh for the quick
                        // steps, a shimmer for the dome; the heart's beat is the
                        // 1UP chime the sim's own event speaks.
                        const col = e.v === 'fast' ? '#ffb04f' : e.v === 'shield' ? '#5dc8ff' : '#ff8787'
                        if (e.v === 'fast') { audioController.playSweep(240, 1400, 0.14, 'sawtooth', 0.05); audioController.playSweep(1200, 2400, 0.08, 'square', 0.03) }
                        else if (e.v === 'shield') { audioController.playSweep(520, 1040, 0.25, 'triangle', 0.07); audioController.playTone(1560, 0.12, 'sine', 0.03) }
                        else { audioController.playSweep(880, 1320, 0.1, 'square', 0.05) }
                        const q = gs.players[e.pi || 0] || gs.player
                        pop(q.x, q.y - 12, `+${POWER_PTS}`, col)
                        burst(e.x ?? q.x, e.y ?? q.y, 6, col, 1.6)
                    }
                    else if (e.t === 'blades') {
                        // #13238: the ring's own voice — a spin-up shimmer under the
                        // +5010 floater, in the manual's steel-blue.
                        audioController.playSweep(660, 1980, 0.2, 'triangle', 0.06)
                        audioController.playTone(2640, 0.1, 'sine', 0.03)
                        const q = gs.players[e.pi || 0] || gs.player
                        pop(q.x, q.y - 12, `+${POWER_PTS}`, '#c8d8e8')
                        burst(e.x ?? q.x, e.y ?? q.y, 6, '#c8d8e8', 1.6)
                    }
                    else { audioController.playSweep(220, 880, 0.25, 'triangle', 0.08) }
                } else if (e.type === 'wallHit') burst(e.x, e.y, 2, '#8d99b5', 1.2)
                else if (e.type === 'bladepop') { audioController.playTone(1760, 0.05, 'square', 0.04); burst(e.x, e.y, 4, '#c8d8e8', 1.4) }
                else if (e.type === 'missileHit') { audioController.playNoise(0.12, 0.09); burst(e.x, e.y, 8, '#ffb04f', 2.4); shake = Math.max(shake, 2) }
                else if (e.type === 'missileFizzle') burst(e.x, e.y, 4, '#8d99b5', 1)
                else if (e.type === 'eshoot') audioController.playSweep(300, 140, 0.06, 'sawtooth', 0.03)
                else if (e.type === 'charge') audioController.playSweep(120, 460, 0.3, 'sawtooth', 0.035)
                else if (e.type === 'throw') audioController.playSweep(180, 320, 0.1, 'triangle', 0.04)
                else if (e.type === 'blast') { audioController.playNoise(0.2, 0.09); burst(e.x, e.y, 10, '#ff8a3f', 3); shake = 4 }
                else if (e.type === 'spawn') {
                    audioController.playSweep(90, 240, 0.12, 'triangle', 0.04)
                    // #2028: a boss add thrown past the frame edge gets the flare
                    if (e.bossAdd) spawnCues.push({ x: e.x, y: e.y, t: SPAWN_CUE })
                    // #2507 item 1: EVERY entry wears the ring — the chip above
                    // speaks for off-frame cells; the ring answers for in-frame
                    // materializations, room openers included.
                    bornFx.push({ x: e.x, y: e.y, t: 0 })
                }
                else if (e.type === 'murmur') audioController.playFilteredNoise(MURMUR.dur, MURMUR.vol + MURMUR_SWELL * (e.hype || 0), MURMUR.freq + MURMUR_HYPE_FREQ * (e.hype || 0))
                else if (e.type === 'alert') audioController.playTone(ALERT.freq, ALERT.dur, ALERT.type, ALERT.vol)
                else if (e.type === 'death') {
                    audioController.playDeath(); shake = 10; flash = 14
                    // #4725: the contestant bursts like the crowd he gunned — the
                    // cabinet blew its own star apart too. The seat stands at its
                    // kill spot through the death freeze (the renderer skips dead
                    // seats, so the gore IS the body leaving). Sim untouched: no
                    // shield, no landing change — dress, not mercy.
                    const seat = gs.players[e.pi || 0] || gs.player
                    for (const g of goreSet()) gibs.push({ x: seat.x, y: seat.y, ...g, t: 0, fam: 'red', life: GORE_TICKS })
                    stains.push({ x: seat.x, y: seat.y + 3, r: stainRadius(0), t: 0 })
                    while (stains.length > 14) stains.shift()
                    say(BARKS[Math.floor(Math.random() * BARKS.length)])
                }
                else if (e.type === 'respawn') {
                    audioController.playSweep(110, 440, 0.3, 'triangle', 0.07)
                    // #2507 item 2: the seat stepped off the door cell — flash
                    // the landing, thud the step, bracket the cell-stealer.
                    if (e.shift) {
                        const q = gs.players[e.pi || 0]
                        landFx.push({ x: q.x, y: q.y, t: 0 })
                        audioController.playTone(85, 0.05, 'square', 0.06)
                        audioController.playNoise(0.05, 0.05)
                        if (e.tx != null) threatFx.push({ x: e.tx, y: e.ty, t: 0 })
                    }
                }
                else if (e.type === 'clear') {
                    audioController.playSweep(330, 990, 0.35, 'square', 0.09)
                    // #1978: on the wide boards the nearest open door can sit a
                    // whole cross-screen walk away — that door gets the heavier
                    // clank + noise confirm; one already in view keeps the blip.
                    const q = gs.player
                    const doors = exitsOf(gs.roomData.gw).map((d) => ({ x: d.c * CELL + 8, y: HUD_H + d.r * CELL + 8 }))
                    if (farExitPx(q.x, q.y, doors) > FAR_EXIT_PX) {
                        for (const [fq, dl, d] of SHUTTER_CONFIRM.notes) audioController.playTone(fq, d, SHUTTER_CONFIRM.type, SHUTTER_CONFIRM.vol, dl)
                        audioController.playNoise(SHUTTER_CONFIRM.noise, 0.07)
                    }
                    say(e.bonus ? 'THAT WAS BEAUTIFUL!' : 'ROOM CLEAR! EXIT OPEN!')
                } else if (e.type === 'advance') { stains.length = 0; gibs.length = 0; scorches.length = 0; spawnCues.length = 0; bornFx.length = 0; audioController.playSweep(220, 660, 0.25, 'square', 0.07) }
                else if (e.type === 'bomb') { audioController.playFilteredNoise(WHOOSH.dur, WHOOSH.vol, WHOOSH.freq); audioController.playNoise(0.4, 0.12); audioController.playSweep(80, 900, 0.4, 'sawtooth', 0.1); shake = 8; flash = 12; say('FIREBOMB! THE AUDIENCE ROARS!') }
                else if (e.type === 'bombFail') { audioController.playTone(110, 0.12, 'square', 0.05); say('NOT ENOUGH POWER!') }
                // #2507 dry tank: the trigger just entered the reload zone — a
                // falling two-note siren + bark, so a player looks at the meter
                // before the gun goes silent on them (#2491's dry-pilot rule).
                else if (e.type === 'powerLow') { audioController.playTone(196, 0.12, 'square', 0.06); audioController.playTone(147, 0.16, 'square', 0.06, 0.14); say('POWER LOW! FIND FUEL!') }
                else if (e.type === '1up') audioController.playSweep(440, 1760, 0.5, 'square', 0.08)
                else if (e.type === 'bossKill') {
                    audioController.playSweep(120, 40, 0.5, 'sawtooth', 0.12)
                    audioController.playTone(523.25, 0.12, 'square', 0.09, 0.15)
                    audioController.playTone(659.25, 0.12, 'square', 0.09, 0.29)
                    audioController.playTone(783.99, 0.12, 'square', 0.09, 0.43)
                    audioController.playTone(1046.5, 0.3, 'square', 0.1, 0.57)
                    shake = Math.max(shake, 22); flash = Math.max(flash, 26)
                    say('THE ANNOUNCER IS DOWN!')
                } else if (e.type === 'win') { audioController.playSweep(220, 1760, 0.9, 'square', 0.1); say('YOU WON THE SHOW!') }
                // #13305 gap 2 — the ask lands as a falling call over the frozen
                // room; the YES answer rises back (the room banner follows).
                else if (e.type === 'cont-start') { audioController.playSweep(660, 165, 0.55, 'square', 0.09) }
                else if (e.type === 'cont-yes') { audioController.playSweep(165, 660, 0.4, 'square', 0.08) }
            }
        }

        const finish = (win) => {
            const sc = gs.score
            if (win) localStorage.setItem('smashtv.board', JSON.stringify([...board(), { score: sc, date: new Date().toISOString().slice(2, 10) }].sort((a, b) => b.score - a.score).slice(0, 8)))
            overAtRef.current = performance.now()
            setMode('over')
        }

        const doSim = (inp, inp2 = null) => {
            step(gs, inp, inp2)
            handleEvents(gs.events.splice(0))
            // #2507 dry-tank ping: the steady red-zone heartbeat between barks.
            if (powerLow(gs.weapon, gs.energy, CFG.dryLimit) && gs.tick % POWER_PING.every === 0) audioController.playTone(POWER_PING.freq, POWER_PING.dur, POWER_PING.type, POWER_PING.vol)
            if (gs.cleared && clearedAt < 0) clearedAt = gs.tick
            if (!gs.cleared) clearedAt = -1
            if (roomBump > 0) roomBump--
            // THE ANNOUNCER's death sequence: while the arena holds, a cascade of
            // explosions rips through his corpse, staggered on the sim clock
            if (gs.bossDeath && gs.bossDeath.t > 0) {
                const el = BOSS_DEATH_T - gs.bossDeath.t
                if (el % 15 === 0) {
                    const cols = ['#ffd23f', '#ff8a3f', '#ff4f4f']
                    burst(gs.bossDeath.x + (Math.random() - 0.5) * 26, gs.bossDeath.y + (Math.random() - 0.5) * 18, 18, cols[el % 3], 3.6)
                }
            }
            if (gs.end) finish(gs.end === 'win')
        }

        const tickDemo = () => {
            const run = provenRun()
            if (demoAt >= run.script.length) { gs = makeGame(0); demoAt = 0; floor = buildFloor(0, 0); return }
            const inp = run.script[demoAt++]
            doSim(inp)
            if (gs.end) { gs = makeGame(0); demoAt = 0; floor = buildFloor(0, 0) }
        }

        const computeInput = () => {
            const pad1 = currentPad('stick')
            const mx = (held.has('ArrowRight') ? 1 : 0) - (held.has('ArrowLeft') ? 1 : 0) ||
                (pad1.right ? 1 : 0) - (pad1.left ? 1 : 0)
            const my = (held.has('ArrowDown') ? 1 : 0) - (held.has('ArrowUp') ? 1 : 0) ||
                (pad1.down ? 1 : 0) - (pad1.up ? 1 : 0)
            // the aim stick: IJKL on the keys, the right stick on a pad (#496)
            const fx = (held.has('KeyL') ? 1 : 0) - (held.has('KeyJ') ? 1 : 0) ||
                (pad1.aimRight ? 1 : 0) - (pad1.aimLeft ? 1 : 0) || Math.sign(pad1.ax)
            const fy = (held.has('KeyK') ? 1 : 0) - (held.has('KeyI') ? 1 : 0) ||
                (pad1.aimDown ? 1 : 0) - (pad1.aimUp ? 1 : 0) || Math.sign(pad1.ay)
            const fire = held.has('Space') || held.has('KeyZ') || pad1.a || fx !== 0 || fy !== 0
            const bomb = bombEdge || pad1.b
            bombEdge = false
            // #13305 gap 2: while the show asks CONTINUE?, only a fresh press
            // answers — the beat IS the ask, so a held trigger can't skip it.
            if (gs.cont) {
                const f = fire && !contAskPrev.fire
                const b = bomb && !contAskPrev.bomb
                contAskPrev = { fire, bomb }
                return { mx: 0, my: 0, fx: 0, fy: 0, fire: f, bomb: b }
            }
            contAskPrev = { fire: false, bomb: false }
            return { mx, my, fx, fy, fire, bomb }
        }

        // seat 2 pad -> sim input: identical fold for human thumbs, gamepad 2,
        // the cpu emitter and a model-driven __game.step([p1, p2])
        const p2BombPrev = { b: false }
        const seatPadToInp = (pad) => {
            const inp = padToInp(pad)
            inp.bomb = p2slot.kind === 'model' ? !!pad.b : (!!pad.b && !p2BombPrev.b) || p2BombEdge
            p2BombPrev.b = !!pad.b
            p2BombEdge = false
            return inp
        }

        const doFrameSim = () => {
            const sc = screenRef.current
            if (sc === 'attract') { pollSeatPad2(); tickDemo(); return }
            if (sc !== 'play') return
            // #1637 WATCH: seat 1 runs the same twin-stick brain smashcheck
            // audits through nine rooms; seat 2 keeps whatever it has.
            const inp = watchingRef.current ? padToInp(decidePad(gs, 0)) : computeInput()
            let inp2 = null
            if (p2slot.kind !== 'off' && gs.players.length > 1) {
                const pad = modelP2 || padFor(p2slot, { method: 'stick', tick: gs.tick })
                inp2 = seatPadToInp(pad)
            }
            doSim(inp, inp2)
        }

        // ---------------------------------------------------------------- render ----
        const text = (s, x, y, size, col, glow, align = 'center') => {
            ctx.font = `bold ${size}px monospace`
            ctx.textAlign = align
            if (glow) { ctx.shadowColor = col; ctx.shadowBlur = glow }
            ctx.fillStyle = col
            ctx.fillText(s, x, y)
            ctx.shadowBlur = 0
        }

        const roomPx = () => (gs.roomData ? gs.roomData.gw : GW) * CELL
        const cellWall = (c, r) => c < 0 || r < 0 || c >= roomPx() / CELL || r >= GH || gs.walls.has(`${c},${r}`)

        const drawWalls = () => {
            // border frame — drawn in BOARD space so a big room's far wall
            // shows when the camera pans to it (#1973)
            const bw = roomPx()
            ctx.fillStyle = '#0c0e16'
            ctx.fillRect(0, 0, bw, HUD_H)
            for (const [bx, by, bw2, bh] of [[0, HUD_H, bw, 8], [0, CH - 8, bw, 8], [0, HUD_H, 8, CH - HUD_H], [bw - 8, HUD_H, 8, CH - HUD_H]]) {
                ctx.fillStyle = '#2b3348'
                ctx.fillRect(bx, by, bw2, bh)
                for (let i = bx + 4; i < bx + bw2; i += 16) for (let j = by + 3; j < by + bh; j += 8) {
                    ctx.fillStyle = borderRivet.body
                    ctx.fillRect(i, j, 2, 2)
                    ctx.fillStyle = borderRivet.hi
                    ctx.fillRect(i, j, 1, 1)
                }
                ctx.fillStyle = '#161b2a'
                ctx.fillRect(bx, by + bh - 2, bw2, 2)
            }
            // #8577 stroke language: the border's top rail catches the same warm
            // tungsten key the squad and crates wear on their upward faces — one
            // lamp reads across actors and architecture (the interior cells keep
            // their per-room neon top; the border is untinted chrome, so it takes
            // the global lamp instead)
            ctx.fillStyle = KEY
            ctx.fillRect(0, HUD_H, bw, 1)
            // interior wall cells: two-tone chrome brick with mortar seams, a
            // per-room neon top edge, and corner rivets that catch a highlight
            const neon = NEON_TOP[gs.room]
            for (let r = 0; r < GH; r++) {
                for (let c = 0; c < roomPx() / CELL; c++) {
                    if (!cellWall(c, r)) continue
                    const x = c * CELL, y = HUD_H + r * CELL
                    const w = wallCell(c, r, neon)
                    ctx.fillStyle = CHROME.shade
                    ctx.fillRect(x + 2, y + 2, CELL, CELL - 1)
                    ctx.fillStyle = w.base
                    ctx.fillRect(x, y, CELL, CELL - 2)
                    ctx.fillStyle = w.neon
                    ctx.fillRect(x, y, CELL, 2)
                    ctx.fillStyle = w.mortar
                    ctx.fillRect(x, y + 5, CELL, 1); ctx.fillRect(x, y + 10, CELL, 1)
                    ctx.fillRect(x + ((r % 2) * 8) + 4, y + 2, 1, CELL - 4)
                    ctx.fillRect(x, y + CELL - 2, CELL, 2)
                    for (const [rx, ry] of [[2, 3], [12, 3], [2, 12], [12, 12]]) {
                        ctx.fillStyle = w.rivet
                        ctx.fillRect(x + rx, y + ry, 2, 2)
                        ctx.fillStyle = w.rivetHi
                        ctx.fillRect(x + rx, y + ry, 1, 1)
                    }
                }
            }
        }

        const chevron = (x, y, dx, dy, col, a) => {
            const px = -dy, py = dx
            ctx.strokeStyle = col; ctx.globalAlpha = a; ctx.lineWidth = 2
            ctx.beginPath()
            ctx.moveTo(x - dx * 2 + px * 3, y - dy * 2 + py * 3)
            ctx.lineTo(x + dx * 2, y + dy * 2)
            ctx.lineTo(x - dx * 2 - px * 3, y - dy * 2 - py * 3)
            ctx.stroke()
            ctx.lineWidth = 1; ctx.globalAlpha = 1
        }
        const drawExits = () => {
            for (const e of exitsOf(gs.roomData.gw)) {
                const x = e.c * CELL, y = HUD_H + e.r * CELL
                if (!gs.cleared) {
                    // sealed: a dark red shutter of horizontal slats + a warning pip
                    ctx.fillStyle = '#3a1216'
                    ctx.fillRect(x, y, CELL, CELL)
                    for (let i = 0; i < 4; i++) {
                        ctx.fillStyle = i % 2 ? '#4a1a20' : '#571e26'
                        ctx.fillRect(x + 1, y + 1 + i * 4, CELL - 2, 3)
                    }
                    ctx.fillStyle = (gs.tick >> 3) % 2 ? '#ff5d5d' : '#a12828'
                    ctx.fillRect(x + 6, y + 6, 4, 4)
                    continue
                }
                // open: the shutter rolls out from the border edge, the green pit shows,
                // and a set of chevrons marches in to point the way
                const ph = shutterPhase(clearedAt >= 0 ? gs.tick - clearedAt : SHUTTER_TICKS)
                ctx.fillStyle = (gs.tick >> 3) % 2 ? '#2e8f4f' : '#1d5c32'
                ctx.fillRect(x, y, CELL, CELL)
                ctx.fillStyle = 'rgba(143,255,159,0.18)'
                ctx.fillRect(x - 3, y - 3, CELL + 6, CELL + 6)
                const shut = Math.round(CELL * (1 - ph))
                ctx.fillStyle = '#1c3a24'
                if (e.side === 'up') ctx.fillRect(x, y, CELL, shut)
                else if (e.side === 'down') ctx.fillRect(x, y + CELL - shut, CELL, shut)
                else if (e.side === 'left') ctx.fillRect(x, y, shut, CELL)
                else ctx.fillRect(x + CELL - shut, y, shut, CELL)
                if (ph > 0.35) {
                    const into = { up: [0, 1], down: [0, -1], left: [1, 0], right: [-1, 0] }[e.side]
                    const ccx = x + CELL / 2, ccy = y + CELL / 2
                    for (let i = 0; i < 3; i++) {
                        const off = 2 + ((gs.tick % 10) + i * 3) % 10
                        chevron(ccx + into[0] * off, ccy + into[1] * off, into[0], into[1], '#8fff9f', Math.min(1, (ph - 0.35) / 0.4) * (1 - i * 0.28))
                    }
                }
            }
        }

        const drawSpawns = () => {
            if (gs.roomData.bonus || gs.cleared) return
            if (gs.roomData.spawns.length && (gs.tick >> 2) % 2 === 0) {
                for (const s of gs.roomData.spawns.slice(0, 6)) {
                    const x = s.c * CELL, y = HUD_H + s.r * CELL
                    ctx.strokeStyle = '#ffd23f'
                    ctx.strokeRect(x + 2.5, y + 2.5, CELL - 5, CELL - 5)
                    ctx.fillStyle = '#ffd23f'
                    ctx.fillRect(x + 7, y + 7, 2, 2)
                }
            }
        }

        const drawContestant = (idx) => {
            const p = gs.players[idx]
            if (!p || p.deadT > 0 || p.out) return
            // the floor's mercy (#11680): while a shield grab holds, a cyan dome
            // rides the seat — the blink below is the old invuln tell, the ring
            // names WHAT is mercy now. Never a spawn shield (#2491 keeps those
            // at zero); this dome is only ever earned on the floor.
            if (p.invuln > 0) {
                const pul = 0.5 + 0.25 * Math.sin(gs.tick / 5)
                ctx.strokeStyle = `rgba(93,200,255,${pul.toFixed(2)})`
                ctx.lineWidth = 1.5
                ctx.beginPath(); ctx.arc(p.x, p.y - 2, 10, 0, Math.PI * 2); ctx.stroke()
                ctx.lineWidth = 1
            }
            // quick steps (#11680): motion lines trail the seat while the burst
            // holds — the walk finally has a faster gear to see.
            if (p.fastT > 0) {
                const [ax0, ay0] = p.aim
                ctx.strokeStyle = (gs.tick >> 1) % 2 ? 'rgba(255,138,63,0.55)' : 'rgba(255,176,79,0.35)'
                for (let s = 1; s <= 3; s++) {
                    const bx = p.x - ax0 * (6 + s * 3), by = p.y - 2 - ay0 * (6 + s * 3)
                    ctx.beginPath(); ctx.moveTo(bx - ay0 * 2.5, by + ax0 * 2.5); ctx.lineTo(bx + ax0 * 2.5, by - ay0 * 2.5); ctx.stroke()
                }
            }
            if (p.invuln > 0 && (gs.tick >> 2) % 2 === 0) return
            // LAYERS order: the body (boots lowest) renders under the gun layer
            const mv = p.walk !== (p._w0 || 0)
            p._w0 = p.walk
            ctx.drawImage(SP[`${idx === 0 ? 'player' : 'player2_'}${playerFrame(p.walk, mv)}`], p.x - 6, p.y - 8)
            const spec = GUN[p.weapon]
            const [ax, ay] = p.aim
            const ox = -ay, oy = ax
            // the over-the-shoulder carriage (#1945), snapped back by the recoil
            const kick = recoilKick(WEAPONS[p.weapon].interval - p.fireT)
            const mf = muzzleFlash(p.weapon)
            const firing = p.fireT > WEAPONS[p.weapon].interval - 3
            // #1950: the barrel glows in its own muzzle colour on report, and a
            // fresh swap blooms the carriage with a mount glint that fades out
            const hot = barrelHot(kick)
            const gl = glintPhase(glint[idx])
            if (glint[idx] > 0) glint[idx]--
            for (const bar of gunPose(p.weapon, p.aim, kick, p.x, p.y)) {
                // stock stub trailing the mount
                ctx.strokeStyle = STOCK.col
                ctx.lineWidth = 2
                ctx.beginPath(); ctx.moveTo(bar.base.x, bar.base.y); ctx.lineTo(bar.stock.x, bar.stock.y); ctx.stroke()
                // barrel from shoulder to muzzle — hot on report (#1950)
                ctx.strokeStyle = hot ? spec.tip : spec.col
                ctx.lineWidth = spec.w
                ctx.beginPath(); ctx.moveTo(bar.base.x, bar.base.y); ctx.lineTo(bar.muz.x, bar.muz.y); ctx.stroke()
                ctx.lineWidth = 1
                ctx.fillStyle = spec.tip
                ctx.fillRect(bar.muz.x - 1, bar.muz.y - 1, 2, 2)
                if (spec.mag) { ctx.fillStyle = '#4a5568'; ctx.fillRect(bar.base.x + ax * 3 - 1 + ox * 1.5, bar.base.y + ay * 3 - 1 + oy * 1.5, 2, 3) }
                if (spec.dots) { ctx.fillStyle = spec.tip; ctx.fillRect(bar.muz.x - 1 + ox, bar.muz.y - 1 + oy, 1, 1); ctx.fillRect(bar.muz.x - 1 - ox, bar.muz.y - 1 - oy, 1, 1) }
                if (spec.box) { ctx.fillStyle = '#3a4157'; ctx.fillRect(bar.muz.x - ax * 3 - 2, bar.muz.y - ay * 3 - 2, 4, 4); ctx.fillStyle = spec.tip; ctx.fillRect(bar.base.x + ox * spec.cells - 0.5, bar.base.y + oy * spec.cells - 0.5, 1, 1); ctx.fillRect(bar.base.x - ox * spec.cells - 0.5, bar.base.y - oy * spec.cells - 0.5, 1, 1) }
                if (gl > 0) {
                    // mount glint (#1950): white star at the shoulder mount plus a
                    // muzzle-colour bloom along the new barrel, fading over GLINT_TICKS
                    ctx.globalAlpha = gl
                    ctx.strokeStyle = spec.tip
                    ctx.lineWidth = spec.w + 1
                    ctx.beginPath(); ctx.moveTo(bar.base.x, bar.base.y); ctx.lineTo(bar.muz.x, bar.muz.y); ctx.stroke()
                    ctx.lineWidth = 1
                    ctx.fillStyle = '#ffffff'
                    ctx.fillRect(bar.base.x - 1, bar.base.y - 1, 2, 2)
                    ctx.fillRect(bar.base.x - 3, bar.base.y, 1, 1)
                    ctx.fillRect(bar.base.x + 2, bar.base.y, 1, 1)
                    ctx.fillRect(bar.base.x, bar.base.y - 3, 1, 1)
                    ctx.fillRect(bar.base.x, bar.base.y + 2, 1, 1)
                    ctx.globalAlpha = 1
                }
                if (firing) { ctx.fillStyle = mf.col; ctx.beginPath(); ctx.arc(bar.flash.x, bar.flash.y, mf.r, 0, Math.PI * 2); ctx.fill() }
            }
        }

        // #13238: the manual's ninja blades — a ring of spun cutters orbiting
        // each seat that wears the ring; a worn blade is simply not drawn.
        const drawBlades = () => {
            for (const q of gs.players) {
                if (!q.blades) continue
                for (let i = 0; i < q.blades.n; i++) {
                    if (q.blades.hits[i] <= 0) continue
                    const a = q.blades.ang + (i * Math.PI * 2) / q.blades.n
                    const bx = q.x + Math.cos(a) * BLADE_R
                    const by = q.y + Math.sin(a) * BLADE_R
                    ctx.save()
                    ctx.translate(bx, by)
                    ctx.rotate(a + gs.tick * 0.25)
                    ctx.fillStyle = '#9fb4c8'; ctx.fillRect(-3, -1, 6, 2)
                    ctx.fillStyle = '#5dc8ff'; ctx.fillRect(-3, -1, 6, 1)
                    ctx.fillStyle = '#e8f7ff'; ctx.fillRect(2, -1, 1, 2)
                    ctx.restore()
                }
            }
        }

        const drawEnemies = () => {
            for (const e of gs.enemies) {
                const frame = enemyFrame(e, gs.tick)
                const img = SP[`${e.kind}${frame}`]
                if (!img) continue
                // #13305 gap 1 stage 2 — the orb-train's body: every segment sits
                // at a trainSegs position (the same accessor the contact law kills
                // on), painted farthest-first so the chain tucks under the head.
                // Each segment's frame is phase-shifted down the chain, so the lens
                // pulse and the blade notches ripple BACKWARD from the head as it
                // weaves — the rim rides the chain.
                if (e.kind === 'train') {
                    const segs = trainSegs(e, ENEMIES.train)
                    for (let i = segs.length - 1; i >= 0; i--) {
                        const [sx, sy] = segs[i]
                        const simg = SP[`trainseg${(frame + i) % ENEMY_FRAMES}`]
                        ctx.drawImage(simg, sx - simg.width / 2, sy - simg.height / 2)
                    }
                }
                // #13305 gap 1 — the snake in the dirt: underground it wears no
                // silhouette, only a dust wake that ripples along its run (the
                // trail samples its last dozen positions); the mound is the
                // rise telegraph — the sprite stands and the dirt recedes off
                // it as the clock counts down, crest-first at t=0, clear at
                // t=1. The same phase the contact law reads: in the dirt, no
                // kill; risen, the ambush is live.
                if (e.kind === 'snake' && e.phase === 1) {
                    const tr = e.trail || []
                    ctx.globalAlpha = 0.5
                    ctx.fillStyle = '#6b5d42'
                    ctx.fillRect(e.x - 3, e.y - 1, 6, 3)
                    ctx.fillStyle = '#8a7a5a'
                    for (let i = 2; i < Math.min(tr.length / 2, 5); i++) {
                        ctx.fillRect(tr[i * 2] - 1, tr[i * 2 + 1] - 1, 2, 2)
                    }
                    ctx.globalAlpha = 1
                    continue
                }
                if (e.kind === 'snake' && e.phase === 2) {
                    const t = 1 - e.t / SNAKE_TELEGRAPH
                    ctx.drawImage(img, e.x - img.width / 2, e.y - img.height / 2)
                    const cover = Math.round(14 * (1 - t))
                    if (cover > 0) {
                        ctx.fillStyle = '#6b5d42'
                        ctx.fillRect(e.x - 9, e.y + 8 - cover, 18, cover + 2)
                        ctx.fillStyle = '#8a7a5a'
                        ctx.fillRect(e.x - 7, e.y + 8 - cover, 14, 2)
                        ctx.globalAlpha = 0.35 + 0.4 * (1 - t)
                        ctx.fillStyle = '#a89468'
                        ctx.fillRect(e.x - 10, e.y + 5, 2, 2)
                        ctx.fillRect(e.x + 8, e.y + 4, 2, 2)
                        ctx.globalAlpha = 1
                    }
                    continue
                }
                if (e.hitT > 0) { ctx.shadowColor = '#ffffff'; ctx.shadowBlur = 10 }
                ctx.drawImage(img, e.x - img.width / 2, e.y - img.height / 2)
                ctx.shadowBlur = 0
                // the telegraph: while a turret/heavy charges, its barrel
                // tracks the player and the muzzle glow grows to full
                if (CHARGE[e.kind] && e.chg > 0 && e.aim) {
                    const cspec = CHARGE[e.kind]
                    const t = 1 - e.chg / TELEGRAPH
                    ctx.strokeStyle = cspec.col
                    ctx.lineWidth = 2
                    ctx.beginPath()
                    ctx.moveTo(e.x, e.y)
                    ctx.lineTo(e.x + e.aim[0] * cspec.len, e.y + e.aim[1] * cspec.len)
                    ctx.stroke()
                    ctx.lineWidth = 1
                    ctx.globalAlpha = 0.35 + 0.65 * t
                    ctx.fillStyle = cspec.glow
                    ctx.beginPath(); ctx.arc(e.x + e.aim[0] * cspec.len, e.y + e.aim[1] * cspec.len, 1 + 2.5 * t, 0, Math.PI * 2); ctx.fill()
                    ctx.globalAlpha = 1
                }
                if (e.kind === 'boss') {
                    text('THE ANNOUNCER', e.x, e.y - 30, 6, OUTLINE.boss, 4)
                    ctx.fillStyle = '#301010'
                    ctx.fillRect(e.x - 20, e.y - 24, 40, 4)
                    ctx.fillStyle = '#e83a3a'
                    ctx.fillRect(e.x - 20, e.y - 24, 40 * Math.max(0, e.hp / ENEMIES.boss.hp), 4)
                    // the mouth flaps open in sync with the fire cadence: it sits
                    // open for the FLAP ticks straight after each shot
                    if (bossMouth(e.cd, ENEMIES.boss.cd)) {
                        ctx.fillStyle = '#10141f'
                        ctx.fillRect(e.x - 6, e.y - 1, 12, 7)
                        ctx.fillStyle = '#ff4f4f'
                        ctx.fillRect(e.x - 3, e.y + 3, 6, 2)
                    }
                }
                // THE ANNOUNCER's adds materialize under a ring for ADD_TELEGRAPH
                // ticks (a boss add is the only kind that carries a born marker)
                if (e.born !== undefined) {
                    const age = gs.tick - e.born
                    if (age < ADD_TELEGRAPH) {
                        const t = age / ADD_TELEGRAPH
                        ctx.strokeStyle = OUTLINE.boss
                        ctx.globalAlpha = 1 - t
                        ctx.lineWidth = 2
                        ctx.beginPath(); ctx.arc(e.x, e.y, 4 + 11 * t, 0, Math.PI * 2); ctx.stroke()
                        ctx.globalAlpha = 1
                        ctx.lineWidth = 1
                    }
                }
            }
        }

        const drawCratesItems = () => {
            for (const k of gs.crates) {
                if (k.hp <= 0) continue
                const frame = (gs.tick >> 4) % 2
                const sx = k.shake > 0 ? (Math.random() - 0.5) * 3 : 0
                if (k.shake > 0) k.shake--
                ctx.drawImage(SP[`crate${frame}`], k.x - 8 + sx, k.y - 8)
                if (k.hp === 1) { ctx.strokeStyle = 'rgba(233,247,255,0.6)'; ctx.beginPath(); ctx.moveTo(k.x - 4, k.y - 5); ctx.lineTo(k.x + 3, k.y + 4); ctx.stroke() }
            }
            for (const it of gs.items) {
                const bob = Math.sin(gs.tick / 8) * 2
                if (it.t === 'weapon') {
                    ctx.drawImage(SP[`icon_${it.w}`], it.x - 6, it.y - 4 + bob)
                    ctx.shadowColor = '#5dc8ff'; ctx.shadowBlur = 6
                    ctx.drawImage(SP[`icon_${it.w}`], it.x - 6, it.y - 4 + bob)
                    ctx.shadowBlur = 0
                } else if (it.t === 'prize') {
                    // the cabinet's prize floor: a bill, a bar, a box — the
                    // manual's 5010 points lying in plain sight on the boards.
                    const y = it.y + bob
                    if (it.v === 'cash') {
                        ctx.fillStyle = '#2f9e44'; ctx.fillRect(it.x - 5, y - 3, 10, 6)
                        ctx.fillStyle = '#14522a'; ctx.fillRect(it.x - 5, y - 3, 10, 1); ctx.fillRect(it.x - 5, y + 2, 10, 1)
                        ctx.fillStyle = '#d3f9d8'; ctx.fillRect(it.x - 1, y - 1, 2, 2)
                    } else if (it.v === 'gold') {
                        ctx.fillStyle = '#ffd23f'; ctx.fillRect(it.x - 5, y - 1, 10, 4)
                        ctx.fillStyle = '#ffe98a'; ctx.fillRect(it.x - 3, y - 3, 6, 2)
                        ctx.fillStyle = '#b8860b'; ctx.fillRect(it.x - 5, y + 2, 10, 1)
                    } else {
                        ctx.fillStyle = '#e64980'; ctx.fillRect(it.x - 4, y - 3, 8, 7)
                        ctx.fillStyle = '#fff0f6'; ctx.fillRect(it.x - 1, y - 3, 2, 7); ctx.fillRect(it.x - 4, y - 1, 8, 2)
                        ctx.fillStyle = '#ffd23f'; ctx.fillRect(it.x - 2, y - 5, 1, 2); ctx.fillRect(it.x + 1, y - 5, 1, 2)
                    }
                    if ((gs.tick >> 4) % 7 === 0) { ctx.fillStyle = '#fff'; ctx.fillRect(it.x + 4, y - 5, 1, 1) }
                } else if (it.t === 'power') {
                    // the manual's other pick-ups (#11680): quick-step chevrons,
                    // a shield dome, a pixel heart — one lies on every board and
                    // the table prices it at 5010 like the prizes.
                    const y = it.y + bob
                    if (it.v === 'fast') {
                        // two forward chevrons and a speed line: quick steps,
                        // drawn in the floor's own pixel language
                        ctx.fillStyle = '#ff8a3f'
                        for (const cx0 of [it.x - 5, it.x - 1]) {
                            ctx.fillRect(cx0, y - 3, 1, 1); ctx.fillRect(cx0 + 1, y - 2, 1, 1)
                            ctx.fillRect(cx0 + 2, y - 1, 1, 2); ctx.fillRect(cx0 + 1, y + 1, 1, 1)
                            ctx.fillRect(cx0, y + 2, 1, 1)
                        }
                        ctx.fillStyle = '#ffd8a8'; ctx.fillRect(it.x + 2, y - 1, 1, 2)
                        ctx.fillStyle = '#ffb04f'; ctx.fillRect(it.x - 7, y - 2, 1, 1); ctx.fillRect(it.x - 7, y + 1, 1, 1)
                    } else if (it.v === 'shield') {
                        ctx.strokeStyle = '#5dc8ff'; ctx.lineWidth = 1.5
                        ctx.beginPath(); ctx.arc(it.x, y, 5, 0, Math.PI * 2); ctx.stroke()
                        ctx.strokeStyle = 'rgba(174,227,255,0.7)'; ctx.lineWidth = 1
                        ctx.beginPath(); ctx.arc(it.x, y, 2.5, 0, Math.PI * 2); ctx.stroke()
                        ctx.lineWidth = 1
                        ctx.fillStyle = '#fff'; ctx.fillRect(it.x + 3, y - 4, 1, 1)
                    } else {
                        // the manual's extra-life prize: a pixel heart
                        const hx = it.x - 3, hy = y - 3
                        ctx.fillStyle = '#fa5252'
                        ctx.fillRect(hx + 1, hy, 2, 1); ctx.fillRect(hx + 4, hy, 2, 1)
                        ctx.fillRect(hx, hy + 1, 7, 2); ctx.fillRect(hx + 1, hy + 3, 5, 1)
                        ctx.fillRect(hx + 2, hy + 4, 3, 1); ctx.fillRect(hx + 3, hy + 5, 1, 1)
                        ctx.fillStyle = '#ffc9c9'; ctx.fillRect(hx + 1, hy + 1, 1, 1)
                    }
                    if ((gs.tick >> 4) % 7 === 0) { ctx.fillStyle = '#fff'; ctx.fillRect(it.x + 4, y - 5, 1, 1) }
                } else {
                    ctx.fillStyle = (gs.tick >> 3) % 2 ? '#ffd23f' : '#ff8a3f'
                    ctx.fillRect(it.x - 3, it.y - 5 + bob, 6, 10)
                    ctx.fillStyle = '#10141f'
                    ctx.fillRect(it.x - 1, it.y - 3 + bob, 2, 6)
                }
            }
        }

        // #2044 floor stains: a dark-red pizza that dries out over STAIN_TICKS.
        // Drawn at floor level (before crates/civans) inside the camera transform.
        const drawStains = () => {
            for (const s of stains) {
                s.t++
                const a = 0.55 * (1 - s.t / STAIN_TICKS)
                if (a <= 0) continue
                ctx.globalAlpha = a
                ctx.fillStyle = '#6e1018'
                ctx.fillRect(Math.round(s.x - s.r), Math.round(s.y - 1), s.r * 2, 3)
                ctx.fillRect(Math.round(s.x - 1), Math.round(s.y - s.r), 3, s.r * 2)
                ctx.globalAlpha = 1
            }
            while (stains.length && stains[0].t >= STAIN_TICKS) stains.shift()
        }

        // #4722 droid scorch: a charred burn that cools out over SCORCH_TICKS. Drawn
        // at floor level (like the gore stains) inside the camera transform, so the
        // wreck reads as painted onto the studio floor. Snapped to the pixel grid
        // (#2043 lesson) — a fractional fill anti-alias the char away at 1× canvas.
        const drawScorches = () => {
            for (const s of scorches) {
                s.t++
                const a = 0.85 * (1 - s.t / SCORCH_TICKS)
                if (a <= 0) continue
                ctx.globalAlpha = a
                for (const m of s.set) {
                    ctx.fillStyle = m.col
                    const w = Math.max(1, m.w + (s.r - 1))
                    const h = Math.max(1, m.h + (s.r - 1))
                    ctx.fillRect(Math.round(s.x - (w >> 1) + m.dx * s.r), Math.round(s.y - (h >> 1) + m.dy * s.r), w, h)
                }
                ctx.globalAlpha = 1
            }
            while (scorches.length && scorches[0].t >= SCORCH_TICKS) scorches.shift()
        }

        const drawCivilians = () => {            for (const v of gs.civilians) {
                const frame = Math.floor(v.walk / 5) % 2
                ctx.drawImage(SP[`civ${v.id % 3}${frame}`], v.x + v.sdir[0] * v.soff - 5, v.y + v.sdir[1] * v.soff - 7)
            }
        }

        // the studio lights: for the ten seconds of the bonus the house lights
        // flicker (a darkening dip + a white spike) and a film-grain floor rolls
        // over the arena, hunting for a blackout as the clock runs to zero
        const drawBonusLights = () => {
            if (!gs.roomData.bonus || gs.bonusT <= 0) return
            const bw = roomPx()
            const phase = flickerPhase(gs.bonusT, gs.roomData.bonusTime)
            ctx.fillStyle = `rgba(6,4,14,${(phase * 0.5).toFixed(3)})`
            ctx.fillRect(0, HUD_H, bw, CH - HUD_H)
            if (phase > 0.14) {
                ctx.fillStyle = `rgba(212,232,255,${((phase - 0.14) * 0.3).toFixed(3)})`
                ctx.fillRect(0, HUD_H, bw, CH - HUD_H)
            }
            const gcount = Math.floor((60 + phase * 260) * bw / CW)
            ctx.fillStyle = `rgba(226,240,255,${(0.03 + phase * 0.06).toFixed(3)})`
            let v = (gs.tick * 2654435761 + 17) | 0
            const rnd = () => { v = (Math.imul(v, 1103515245) + 12345) & 0x7fffffff; return v / 0x7fffffff }
            for (let i = 0; i < gcount; i++) {
                const x = Math.floor(rnd() * bw), y = HUD_H + Math.floor(rnd() * (CH - HUD_H))
                ctx.fillRect(x, y, 1, 1)
            }
        }

        // the bonus combo: a big BONUS ×N board top-centre that climbs the warm
        // end of the spectrum as the streak grows
        const drawCombo = () => {
            if (!gs.roomData.bonus || gs.combo < 2) return
            const n = gs.combo
            const col = comboColor(n)
            const pulse = 1 + 0.08 * Math.sin(gs.tick / 3)
            ctx.save()
            ctx.translate(CW / 2 + camX, HUD_H + 48) // #1978: below the sealed-door row (r0) so the pop never fights the chevrons — #2521: window-centre anchor keeps it screen-centred through the reveal
            ctx.scale(pulse, pulse)
            text(`BONUS ×${n}`, 0, 0, 20 + Math.min(8, n), col, 14)
            ctx.restore()
        }

        const drawShots = () => {
            for (const b of gs.bullets) {
                if (b.kind === 'laser') {
                    ctx.strokeStyle = '#ff4f4f'
                    ctx.lineWidth = 2
                    ctx.beginPath(); ctx.moveTo(b.x - b.dx, b.y - b.dy); ctx.lineTo(b.x + b.dx, b.y + b.dy); ctx.stroke()
                    ctx.lineWidth = 1
                } else if (b.kind === 'homing') {
                    // #2032 the heat-seeker: a pale warhead on a hot orange
                    // body, dragging a thin smoke line — you can READ the curve.
                    // Snap the warhead to the pixel grid: a fractional 3×3 fill
                    // anti-aliases into 2..9 exact-colour px (the live gate rode
                    // that coin-flip), and a crisp square is the pixel truth anyway.
                    ctx.strokeStyle = 'rgba(255,176,79,0.45)'
                    ctx.beginPath(); ctx.moveTo(b.x - b.dx * 2.5, b.y - b.dy * 2.5); ctx.lineTo(b.x, b.y); ctx.stroke()
                    ctx.fillStyle = '#ffb04f'
                    ctx.fillRect(Math.round(b.x - 1.5), Math.round(b.y - 1.5), 3, 3)
                    ctx.fillStyle = '#ffe9cf'
                    ctx.fillRect(Math.round(b.x + b.dx * 0.4 - 0.5), Math.round(b.y + b.dy * 0.4 - 0.5), 1.5, 1.5)
                } else if (b.kind === 'flame') {
                    // #2032 fire: a puff that starts bright and dies out —
                    // size and colour ride the age, so the ~45 px reach is
                    // visible on the screen, not just a law in the sim
                    const heat = 1 - b.age / FLAME_LIFE
                    ctx.fillStyle = heat > 0.66 ? '#ffd23f' : heat > 0.33 ? '#ff8a3f' : '#b8482c'
                    const s = 2 + b.age * 0.32
                    ctx.fillRect(b.x - s / 2, b.y - s / 2, s, s)
                } else {
                    ctx.fillStyle = b.kind === 'gun' ? '#8fff9f' : b.kind === 'spread' ? '#ffd23f' : '#e9f7ff'
                    ctx.fillRect(b.x - 1.5, b.y - 1.5, 3, 3)
                }
            }
            for (const b of gs.ebullets) {
                ctx.fillStyle = '#ff8a3f'
                ctx.shadowColor = '#ff4f4f'; ctx.shadowBlur = 5
                ctx.beginPath(); ctx.arc(b.x, b.y, 2.4, 0, Math.PI * 2); ctx.fill()
                ctx.shadowBlur = 0
            }
            for (const g of gs.grenades) {
                ctx.fillStyle = (gs.tick >> 2) % 2 ? '#ffd23f' : '#ff4f4f'
                ctx.beginPath(); ctx.arc(g.x, g.y, 3, 0, Math.PI * 2); ctx.fill()
                if (g.t < 20) { ctx.strokeStyle = 'rgba(255,79,79,0.4)'; ctx.beginPath(); ctx.arc(g.x, g.y, CFG.grenadeR, 0, Math.PI * 2); ctx.stroke() }
            }
        }

        const drawHud = () => {
            ctx.fillStyle = '#0c0e16'
            ctx.fillRect(0, 0, CW, HUD_H)
            ctx.strokeStyle = '#2b3348'
            ctx.strokeRect(0.5, 0.5, CW - 1, HUD_H - 1)
            // #1650 WATCH: tint P1's HUD block emerald so a seated partner sees
            // at a glance which stick the proven brain is driving (seat 2 is yours).
            if (watchingRef.current) {
                ctx.fillStyle = 'rgba(110,231,160,0.16)'
                ctx.fillRect(1, 1, 88, HUD_H - 2)
                ctx.strokeStyle = 'rgba(110,231,160,0.6)'
                ctx.strokeRect(1.5, 1.5, 87, HUD_H - 3)
            }
            text(`HI ${String(hiShown).padStart(6, '0')}`, 8, 10, 8, '#ffd23f', 3, 'left')
            const r1 = respawnState(gs.players[0].deadT, gs.tick)
            text(`1UP ${String(gs.players[0].score).padStart(6, '0')}${r1.down ? ` ${r1.secs}` : ''}`, 8, 20, 8, r1.down ? (r1.on ? '#ff5d5d' : '#5a1f1f') : '#ff5d5d', 3, 'left')
            const two = gs.players[1]
            if (two) {
                const r2 = respawnState(two.deadT, gs.tick)
                text(`2UP ${String(two.score).padStart(6, '0')}${r2.down ? ` ${r2.secs}` : ''}`, 92, 20, 8, r2.down ? (r2.on ? '#8fff9f' : '#2f5a3a') : '#8fff9f', 3, 'left')
            }
            text(gs.roomData.bonus ? `BONUS ${Math.ceil(gs.bonusT / 60)}` : `ROOM ${gs.room + 1}/${TOTAL_ROOMS}`, CW / 2, 10, 8, gs.roomData.bonus ? '#8fff9f' : '#5d7094', 2)
            for (let i = 0; i < Math.min(6, gs.players[0].lives); i++) {
                ctx.fillStyle = '#e8eef8'
                ctx.fillRect(CW / 2 - 14 + i * 6, 14, 4, 6)
            }
            if (two) {
                for (let i = 0; i < Math.min(6, two.lives); i++) {
                    ctx.fillStyle = '#8fff9f'
                    ctx.fillRect(CW / 2 + 22 + i * 6, 14, 4, 6)
                }
            }
            // weapon rack + energy: icon over the bar, the BOMB-ready pip beside it,
            // and the POWER label below the bar (it used to clip the bar's right end)
            ctx.drawImage(SP[`icon_${gs.weapon}`], ICON.x, ICON.y)
            const flashing = rackFlash > 0
            text(WEAPONS[gs.weapon].name.split(' ')[0], 200, 10, 7, flashing ? ((gs.tick >> 2) % 2 ? '#8fff9f' : '#cfd8ff') : '#cfd8ff', flashing ? 4 : 0, 'left')
            // #2507 dry tank: the whole meter trough pulses red the moment the
            // LASER enters the reload zone (the trough, not the shrinking fill —
            // at 1 bar of lead a red fill is a red pixel nobody sees), and the
            // remaining burn holds solid red. Silence from the gun is coming.
            const dryTank = powerLow(gs.weapon, gs.energy, CFG.dryLimit)
            const dryOn = dryTank && (gs.tick >> LOW_SHIFT) % 2 === 0
            ctx.fillStyle = dryOn ? '#5c1218' : '#101a33'
            ctx.fillRect(BAR.x, BAR.y, BAR.w, BAR.h)
            ctx.fillStyle = dryTank ? '#ff4f4f' : bombReady(gs.energy, CFG.firebombCost) ? ((gs.tick >> 3) % 2 ? '#ffd23f' : '#ff8a3f') : '#5d7094'
            ctx.fillRect(BAR.x, BAR.y, BAR.w * (gs.energy / CFG.maxEnergy), BAR.h)
            ctx.fillStyle = '#10141f'
            ctx.fillRect(BAR.x + BAR.w * (CFG.firebombCost / CFG.maxEnergy), BAR.y, 1, BAR.h)
            ctx.fillStyle = bombReady(gs.energy, CFG.firebombCost) ? ((gs.tick >> 2) % 2 ? '#ff4f4f' : '#ffd23f') : '#232c44'
            ctx.fillRect(PIP.x, PIP.y, PIP.w, PIP.h)
            text('POWER', POWER_LABEL.x, POWER_LABEL.y, POWER_LABEL.size, dryTank && (gs.tick >> LOW_LABEL_SHIFT) % 2 ? '#ff4f4f' : '#5d7094', 0, 'right')
            if (gs.roomData.bonus) {
                ctx.fillStyle = 'rgba(143,255,159,0.15)'
                ctx.fillRect(0, HUD_H, CW * Math.max(0, gs.bonusT / gs.roomData.bonusTime), 2)
            }
            // the per-room running total: a small gold readout over the top-left border,
            // bumped each time a point lands (replaces the old floating per-kill numbers)
            if (roomTotal > 0) {
                const bump = 1 + (roomBump / 8) * 0.12
                ctx.save(); ctx.translate(56, HUD_H + 11); ctx.scale(bump, bump)
                text(`ROOM +${roomTotal}`, 0, 0, 7, '#ffd23f', 4, 'left')
                ctx.restore()
            }
        }

        const draw = () => {
            ctx.fillStyle = '#05050c'
            ctx.fillRect(0, 0, CW, CH)
            // #1973: the arena camera. Big rooms run wider than the screen, so
            // the view follows the live cast's midpoint and clamps to the
            // board's edges. Since #2024 the WHOLE show boards wide, so every
            // room pans; the 0 branch stays as the generic guard for any board
            // that fits the screen — its framing is byte-identical to the old
            // fixed camera.
            const camBoard = roomPx()
            if (camBoard > CW) {
                const live = gs.players.filter((q) => q.deadT === 0 && !q.out)
                const seats = live.length ? live : gs.players
                const mid = seats.reduce((s, q) => s + q.x, 0) / seats.length
                // #1978: uniform pan — the law lives in juice.js (camPan). Steps the
                // world ≤1 px per drawn frame instead of re-rounding the cast mid,
                // so a 1.2 px/tick walk never hops the board 2 px at once. The pan
                // trails the run by a few px and catches up when he stops; rooms
                // and respawns jump >CAM_SNAP and snap through instantly.
                // #2521: the entry pull-back. The pan target stays the NOMINAL
                // window (the #1973/#1978 camera is byte-identical) — the reveal
                // is a pure scale channel anchored on the window centre (see the
                // draw transform), so the zoom never slides the pan target and
                // camPan's 1 px/frame law cannot lag into a snap.
                zs = qZoomOff ? 1 : qZoomPin !== null ? qZoomPin : entryScale(zt)
                zt = Math.min(zt + 1, ZOOM_SETTLE)
                const want0 = Math.max(0, Math.min(mid - CW / 2, camBoard - CW))
                // #2011: while a cleared room is still a walk to the door, the
                // frame settles up to CAM_LEAD px toward it — the exit rides the
                // edge of the screen instead of hiding a full pan away. camPan
                // still caps the pan at CAM_PAN px/frame, so the settle eases in.
                let want = want0
                if (gs.cleared) {
                    let bd = Infinity, leadDx = 0
                    for (const q of gs.players) {
                        if (q.deadT > 0 || q.out) continue
                        for (const d0 of exitsOf(gs.roomData.gw)) {
                            const dx = d0.c * CELL + CELL / 2 - mid
                            const dy = HUD_H + d0.r * CELL + CELL / 2 - q.y
                            const dd = Math.hypot(dx, dy)
                            if (dd < bd) { bd = dd; leadDx = dx }
                        }
                    }
                    want = Math.max(0, Math.min(mid + camLead(leadDx, bd) - CW / 2, camBoard - CW))
                }
                camF = camPan(camF, want)
                camX = Math.round(camF)
            } else { camX = 0; camF = 0; zs = 1 }
            ctx.save()
            if (shake > 0) { ctx.translate((Math.random() - 0.5) * shake, (Math.random() - 0.5) * shake); shake -= 0.5 }
            // #2521: the pull-back zoom, anchored on the live window's centre:
            // screen x = (world − camX − CW/2)·zs + CW/2. The pan stays exact,
            // the reveal shows CW/zs of the board symmetrically about the
            // frame centre, and outside the board the per-frame CRT background
            // letterboxes the extra view for free.
            if (zs < 1) {
                ctx.translate(CW / 2, (HUD_H + CH) / 2)
                ctx.scale(zs, zs)
                ctx.translate(-CW / 2, -(HUD_H + CH) / 2)
            }
            ctx.translate(-camX, 0)
            ctx.drawImage(floor, 0, HUD_H)
            drawWalls()
            drawExits()
            drawSpawns()
            drawStains() // #2044: the crowd paint dries on the studio floor, under everything
            drawScorches() // #4722: the droid burns cool into the same floor, under everything
            drawCratesItems()
            if (gs.roomData.bonus) drawCivilians()
            drawEnemies()
            drawShots()
            drawContestant(0)
            if (gs.players.length > 1) drawContestant(1)
            drawBlades()
            drawBonusLights()
            drawCombo()
            for (const p of parts) {
                p.x += p.vx; p.y += p.vy; p.vy += p.grav || 0; p.t++
                if (p.t < 20) { ctx.fillStyle = p.col; ctx.globalAlpha = 1 - p.t / 20; ctx.fillRect(p.x, p.y, 2, 2); ctx.globalAlpha = 1 }
            }
            while (parts.length && parts[0].t >= 20) parts.shift()
            // #2044 gibs: multi-pixel shapes on a heavier arc than sparks,
            // snapped to the pixel grid (#2043's lesson — fractional fills
            // anti-alias the gore away at 1× canvas resolution). #4725: the
            // shard family flies its own shorter life (`life`), gore stays 34.
            for (const p of gibs) {
                const life = p.life || GORE_TICKS
                p.x += p.vx; p.y += p.vy; p.vy += p.grav; p.t++
                if (p.t < life) {
                    ctx.fillStyle = p.col
                    ctx.globalAlpha = 1 - p.t / life
                    ctx.fillRect(Math.round(p.x), Math.round(p.y), p.w, p.h)
                    ctx.globalAlpha = 1
                }
            }
            for (let i = gibs.length - 1; i >= 0; i--) if (gibs[i].t >= (gibs[i].life || GORE_TICKS)) gibs.splice(i, 1)
            // #2507 item 2 — the landing beat. Where a dodged respawn came
            // down, a spawn-yellow ring of ticks closes in (the seat, seen) and
            // a low step thuds (heard, in the event handler); the body that
            // owns the old door cell wears a blinking kill-red ring for
            // THREAT_MARK_TICKS — "that thing took my cell", so the shift
            // reads as deliberate, not a teleport. Draw layer only.
            for (let i = landFx.length - 1; i >= 0; i--) {
                const f = landFx[i]
                f.t++
                const ph = landFlashPhase(f.t)
                if (ph <= 0) { landFx.splice(i, 1); continue }
                ctx.globalAlpha = ph * 0.85
                ctx.fillStyle = MARK.spawn
                const fr = Math.round(10 * (1 - ph) + 4)
                for (let a = 0; a < 8; a++) {
                    const an = (a / 8) * Math.PI * 2
                    ctx.fillRect(Math.round(f.x + Math.cos(an) * fr) - 1, Math.round(f.y + Math.sin(an) * fr) - 1, 2, 2)
                }
                ctx.globalAlpha = 1
            }
            for (let i = threatFx.length - 1; i >= 0; i--) {
                const m = threatFx[i]
                m.t++
                const ph = threatMarkPhase(m.t)
                if (ph <= 0) { threatFx.splice(i, 1); continue }
                ctx.globalAlpha = ((gs.tick >> 1) % 2 ? 0.95 : 0.5) * Math.min(1, ph * 2)
                ctx.fillStyle = MARK.enemy
                const mr = CFG.contactR + 3
                for (let a = 0; a < 8; a++) {
                    const an = (a / 8) * Math.PI * 2 + Math.PI / 8
                    ctx.fillRect(Math.round(m.x + Math.cos(an) * mr) - 1, Math.round(m.y + Math.sin(an) * mr) - 1, 3, 3)
                }
                ctx.globalAlpha = 1
            }
            // #2507 item 1 — the entry ring. Every spawn stamps a spawn-yellow
            // ring that opens over ADD_TELEGRAPH ticks (the add-ring geometry,
            // MARK.spawn colour): the opening volley of every room announces
            // itself instead of popping in silent. Draw layer only.
            for (let i = bornFx.length - 1; i >= 0; i--) {
                const b = bornFx[i]
                const ph = entryRingPhase(b.t)
                if (ph <= 0) { bornFx.splice(i, 1); continue }
                ctx.strokeStyle = MARK.spawn
                ctx.globalAlpha = ph
                ctx.lineWidth = 2
                ctx.beginPath(); ctx.arc(b.x, b.y, entryRingR(b.t), 0, Math.PI * 2); ctx.stroke()
                ctx.globalAlpha = 1
                ctx.lineWidth = 1
                b.t++
            }
            for (const pp of pops) {
                pp.y -= 0.4; pp.t++
                text(pp.txt, pp.x, pp.y - HUD_H / 2 > 0 ? pp.y : pp.y + 16, 8, pp.col, 4)
            }
            while (pops.length && pops[0].t >= 40) pops.shift()
            ctx.restore()

            // #1978: off-screen legibility. The wide boards park spawns, threats and
            // the bonus crowd past the frame edge — they telegraph and scream where
            // they stand, unseen. A blinking chip on the edge they sit on, in the
            // game's own language (spawn-telegraph yellow, kill red, exit green),
            // says which way to look. The host is exempt: the host law keeps him in
            // frame by construction. #2089: the budget is spent only on marks that
            // actually sit past the edge, threats first — never on a mark already in
            // frame (edgeMarks owns the filter, priority and cap).
            // #2521: under the pull-back the visible window is CW/zs wide,
            // centred on the nominal window — zOver px of extra board peek
            // out on each side, so an entity is off-frame only past it.
            const zOver = zs < 1 ? (CW / zs - CW) / 2 : 0
            if (camBoard > CW && screenRef.current === 'play' && (gs.tick >> 2) % 2 === 0) {
                const marks = []
                for (const s of gs.roomData.spawns) marks.push({ x: s.c * CELL + 8, y: HUD_H + s.r * CELL + 8, col: MARK.spawn, kind: 'spawn' })
                for (const en of gs.enemies) if (en.kind !== 'boss') marks.push({ x: en.x, y: en.y, col: MARK.enemy, kind: 'enemy' })
                if (gs.roomData.bonus) for (const v of gs.civilians) marks.push({ x: v.x, y: v.y, col: MARK.civ, kind: 'civ' })
                for (const m of edgeMarks(marks, camX - zOver, CW / zs)) {
                    ctx.fillStyle = m.col
                    ctx.fillRect(m.side < 0 ? 2 : CW - 5, edgeRow(m.y, HUD_H, CH) - 1, 3, 3)
                }
            }

            // #2028 add-entry flare: a boss add thrown past the frame earns a
            // taller spawn-yellow chip on its edge — solid for the first half of
            // the window (a fresh entry reads louder than the generic blink),
            // then a fast blink while the add still sits off-screen. The side is
            // re-read every frame, so panning onto the add kills the chip dead.
            if (camBoard > CW && screenRef.current === 'play') {
                for (let i = spawnCues.length - 1; i >= 0; i--) {
                    const cu = spawnCues[i]
                    cu.t--
                    const side = markSide(cu.x, camX - zOver, CW / zs)
                    if (cu.t <= 0 || !side) { spawnCues.splice(i, 1); continue }
                    if (cu.t > SPAWN_CUE / 2 || (gs.tick >> 1) % 2 === 0) {
                        ctx.fillStyle = MARK.spawn
                        ctx.fillRect(side < 0 ? 1 : CW - 4, edgeRow(cu.y, HUD_H, CH) - 4, 3, 9)
                    }
                }
            }

            if (flash > 0) { ctx.fillStyle = `rgba(255,60,40,${flash * 0.025})`; ctx.fillRect(0, 0, CW, CH); flash -= 0.5 }
            const downSeat = gs.players.find((q) => q.deadT > 0) || null
            if (downSeat) {
                const t = (CFG.deadFreeze - downSeat.deadT) / CFG.deadFreeze
                ctx.fillStyle = `rgba(80,0,0,${0.15 + t * 0.5})`
                ctx.fillRect(0, HUD_H, CW, CH - HUD_H)
            }

            drawHud()
            // #4712 art pass: the bark used to ride the arena's bottom rail
            // (CH - 18 sits 2 px above the border row, and its descenders + 6 px
            // glow crushed into the drive-wall — ART.md #6: never over the HUD).
            // Dock it one cell clear of the rail so every line reads whole.
            if (toast > 0) { text(toastMsg, CW / 2, CH - CELL - 10, 9, '#e9f7ff', 6); toast-- }

            const sc = screenRef.current
            if (sc === 'attract') {
                ctx.fillStyle = DIM
                ctx.fillRect(0, 0, CW, CH)
                for (const l of attractFrame(gs.tick, CW, CH, hiShown)) {
                    text(l.text, l.x, l.y, l.size, l.col, l.glow)
                }
            }
            if (sc === 'over') {
                ctx.fillStyle = 'rgba(3,3,12,0.78)'
                ctx.fillRect(0, 0, CW, CH)
                text(gs.end === 'win' ? 'THE SHOW IS YOURS!' : 'THAT\u2019S ALL, FOLKS!', CW / 2, 96, 18, gs.end === 'win' ? '#8fff9f' : '#ff5d5d', 10)
                const line = `1UP ${String(gs.players[0].score).padStart(6, '0')}${gs.players[1] ? ` · 2UP ${String(gs.players[1].score).padStart(6, '0')}` : ''} · ROOM ${gs.room + 1}/${TOTAL_ROOMS}`
                text(line, CW / 2, 122, gs.players[1] ? 8 : 9, '#ffd23f', 4)
                if (Math.floor(gs.tick / 24) % 2 === 0) text('PRESS ANY KEY', CW / 2, 150, 9, '#e9f7ff', 4)
            }
            // #13305 gap 2 — the coin-op's second chance: the show ended and it
            // asks to continue; the countdown runs while the room you died in
            // stays on screen (the sim holds it frozen behind this). One fresh
            // press answers: A / fire = YES, B / bomb = NO; the clock running
            // out ends the run.
            if (gs.cont && sc === 'play') {
                ctx.fillStyle = 'rgba(3,3,12,0.72)'
                ctx.fillRect(0, 0, CW, CH)
                text('CONTINUE?', CW / 2, 78, 18, '#ffd23f', 10)
                const secs = Math.max(0, Math.ceil(gs.cont.t / 60))
                const hot = secs <= 3
                text(String(secs), CW / 2, 118, 26, hot ? '#ff5d5d' : '#e9f7ff', hot ? 9 : 5)
                // the draining bar — the clock you can see
                const bw = 120
                ctx.fillStyle = '#232c44'
                ctx.fillRect(CW / 2 - bw / 2, 140, bw, 3)
                ctx.fillStyle = hot ? '#ff5d5d' : '#ffd23f'
                ctx.fillRect(CW / 2 - bw / 2, 140, Math.max(0, bw * (gs.cont.t / CFG.contTicks)), 3)
                text('A / FIRE: YES   ·   B / BOMB: NO', CW / 2, 158, 8, '#e9f7ff', 4)
            }
            ctx.fillStyle = 'rgba(0,0,0,0.12)'
            for (let y = 0; y < CH; y += 3) ctx.fillRect(0, y, CW, 1)
        }

        // ---------------------------------------------------------------- loop ----
        const frame = (now) => {
            raf = requestAnimationFrame(frame)
            const dt = Math.min(now - last, 250)
            last = now
            if (pausedRef.current) return
            if (contractHoldsLoop()) { acc = 0 }
            else {
                acc += dt
                while (acc >= SIM_MS) { doFrameSim(); acc -= SIM_MS }
            }
            draw()
            if (rackFlash > 0) rackFlash--
            const hiTarget = Math.max(gs.score, board()[0]?.score || 0)
            if (hiShown < hiTarget) hiShown = hiRoll(hiShown, hiTarget)
            const h = hudRef.current
            if (h.score) h.score.textContent = String(gs.score).padStart(6, '0')
            if (h.lives) h.lives.textContent = String(gs.lives)
            if (h.room) h.room.textContent = `${gs.room + 1}/${TOTAL_ROOMS}`
        }

        // ---------------------------------------------------------------- input ----
        // #496 seat 2 keys (desktop): WASD run, numpad 7/8/9/4/6/1/2/3 is the
        // aim stick (true 8-way), Numpad0/Enter fire, RightShift the firebomb.
        // Everything lands on onePad slot 2 so pad-2-thumbs and keyboard-P2 are
        // one pad shape by the time the sim sees them.
        const P2_MOVE = { KeyW: 'up', KeyS: 'down', KeyA: 'left', KeyD: 'right' }
        const P2_AIM = {
            Numpad8: ['aimUp'], Numpad2: ['aimDown'], Numpad4: ['aimLeft'], Numpad6: ['aimRight'],
            Numpad7: ['aimUp', 'aimLeft'], Numpad9: ['aimUp', 'aimRight'],
            Numpad1: ['aimDown', 'aimLeft'], Numpad3: ['aimDown', 'aimRight'],
        }
        const P2_FIRE = ['Numpad0', 'NumpadEnter']
        const P2_BOMB = ['ShiftRight', 'NumpadDecimal']
        const P2_CODES = new Set([...Object.keys(P2_MOVE), ...Object.keys(P2_AIM), ...P2_FIRE, ...P2_BOMB])
        const p2Keys = new Set()
        const P2_STATE = ['up', 'down', 'left', 'right', 'aimUp', 'aimDown', 'aimLeft', 'aimRight', 'a']

        const setSeat = (kind) => {
            seatMode = kind
            setSlotKind(p2slot, kind)
            if (kind === 'off') { clearSlot(2); p2Keys.clear() }
        }
        const seatP2KeysActive = () => seatMode === 'human'

        // at the attract screen a second live pad claims seat 2 as human
        const pollSeatPad2 = () => {
            if (seatMode === 'off' && connectedSlots() >= 2 && slotActive(2)) setSeat('human')
        }
        const onPads = (ev) => {
            const c = ev.detail && ev.detail.count
            if (c >= 2 && (screenRef.current === 'attract' || screenRef.current === 'over')) pollSeatPad2()
        }

        const startPlay = () => {
            // #1473: honor ?seed=N so a filed feedback report's seed replays this exact
            // arena (rng derives from any integer seed); unpin = the original 0..96 roll.
            const pin = seedFromQuery()
            gs = makeGame(pin != null ? pin >>> 0 : Math.floor(Math.random() * 1000) % 97, { players: seatMode === 'off' ? 1 : 2 })
            watchingRef.current = false; setWatching(false) // #1637 a new show starts with the stick in your hand
            floor = buildFloor(0, gs.seed)
            demoAt = 0
            roomTotal = 0; roomBump = 0; clearedAt = -1; zt = 0
            camF = -1e9 // #1978: frame the new show instantly, never pan in
            setMode('play')
        }
        const onKeyDown = (ev) => {
            if (ev.code === 'Escape' || ev.code === 'Backquote') { ev.preventDefault(); setPaused((p) => !p); return }
            const sc = screenRef.current
            if (sc === 'attract' || sc === 'over') {
                // seats are chosen at the threshold of the show, like the cabinet
                if (ev.code === 'KeyC') { setSeat(seatMode === 'cpu' ? 'off' : 'cpu'); ev.preventDefault(); return }
                if (ev.code === 'KeyP') { setSeat(seatMode === 'human' ? 'off' : 'human'); ev.preventDefault(); return }
            }
            if (sc === 'attract') { startPlay(); return }
            if (sc === 'over') { if (performance.now() - overAtRef.current > 900) startPlay(); return }
            if (ev.code === 'KeyB' || ev.code === 'KeyX') bombEdge = true
            if (seatP2KeysActive() && P2_CODES.has(ev.code)) {
                ev.preventDefault()
                if (P2_MOVE[ev.code]) pressSlot(2, P2_MOVE[ev.code])
                else if (P2_AIM[ev.code]) for (const f of P2_AIM[ev.code]) pressSlot(2, f)
                else if (P2_FIRE.includes(ev.code)) pressSlot(2, 'a')
                else if (P2_BOMB.includes(ev.code)) p2BombEdge = true
                p2Keys.add(ev.code)
                return
            }
            // #1637 WATCH: Y seats the proven brain in seat 1; any seat-1 key takes it back.
            // (Seat 2 keys returned above — your partner keeps their seat.)
            if (isWatchKey(ev)) { watchingRef.current = !watchingRef.current; setWatching(watchingRef.current); if (watchingRef.current) playWatchStart(); else playWatchStop(); return }
            if (watchingRef.current && isTakeoverKey(ev)) { watchingRef.current = false; setWatching(false); playWatchStop() }
            if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Space', 'KeyZ', 'KeyI', 'KeyJ', 'KeyK', 'KeyL'].includes(ev.code)) ev.preventDefault()
            held.add(ev.code)
        }
        const onKeyUp = (ev) => {
            if (p2Keys.has(ev.code)) {
                p2Keys.delete(ev.code)
                if (P2_MOVE[ev.code]) releaseSlot(2, P2_MOVE[ev.code])
                else if (P2_AIM[ev.code]) for (const f of P2_AIM[ev.code]) releaseSlot(2, f)
                else if (P2_FIRE.includes(ev.code)) releaseSlot(2, 'a')
                return
            }
            held.delete(ev.code)
        }
        const onPointer = () => {
            const sc = screenRef.current
            if (sc === 'attract') startPlay()
            else if (sc === 'over' && performance.now() - overAtRef.current > 900) startPlay()
        }
        window.addEventListener('keydown', onKeyDown)
        window.addEventListener('keyup', onKeyUp)
        window.addEventListener('retrogames:pads', onPads)
        canvas.addEventListener('pointerdown', onPointer)

        // ------------------------------------------------------------- DEV hook ----
        if (import.meta.env.DEV) {
            window.__smashTest = {
                state: () => gs,
                hash: () => stateHash(gs),
                step: (n = 1) => { for (let i = 0; i < n; i++) doSim({ mx: 0, my: 0, fire: false, bomb: false }) },
                stepWith: (inp, inp2) => doSim(inp, inp2 || null),
                press: (codes) => { for (const c of codes) held.add(c) },
                release: (codes) => { for (const c of codes) held.delete(c) },
                bomb: () => { bombEdge = true },
                p2: (kind) => setSeat(kind),
                pad2: (field) => pressSlot(2, field),
                pad2release: (field) => releaseSlot(2, field),
                stepP2: (pad) => { if (p2slot.kind !== 'off' && gs.players.length > 1) doSim({ mx: 0, my: 0, fire: false, bomb: false }, seatPadToInp(pad)) },
                start: () => startPlay(),
                watching: () => watchingRef.current, // #1637 watchcheck: is the prover running seat 1?
                start2P: (seed = 0, kind = 'cpu') => { setSeat(kind); gs = makeGame(seed >>> 0, { players: 2 }); floor = buildFloor(0, gs.seed); demoAt = 0; roomTotal = 0; roomBump = 0; clearedAt = -1; zt = 0; camF = -1e9; setMode('play') },
                plan: (seed = 0, opts) => plan(seed, opts),
                events: () => evLog,
                probe: () => ({
                    tick: gs.tick, screen: screenRef.current, score: gs.score, lives: gs.lives, room: gs.room,
                    weapon: gs.weapon, energy: gs.energy, cleared: gs.cleared, end: gs.end,
                    hash: stateHash(gs), seat: seatMode, players: gs.players.length,
                    score2: gs.players[1] ? gs.players[1].score : 0, lives2: gs.players[1] ? gs.players[1].lives : 0,
                    player: { x: gs.player.x, y: gs.player.y, aim: gs.player.aim, invuln: gs.player.invuln, deadT: gs.player.deadT, fastT: gs.player.fastT },
                    player2: gs.players[1] ? { x: gs.players[1].x, y: gs.players[1].y, aim: gs.players[1].aim, invuln: gs.players[1].invuln, deadT: gs.players[1].deadT, out: gs.players[1].out, fastT: gs.players[1].fastT } : null,
                    enemies: gs.enemies.map((e) => ({ kind: e.kind, x: e.x, y: e.y, hp: e.hp, chg: e.chg })),
                    ebullets: gs.ebullets.length, bullets: gs.bullets.length,
                    crates: gs.crates.map((k) => k.hp), items: gs.items.filter((i) => !i.taken).map((i) => i.t),
                    civilians: gs.civilians.length, bonusT: gs.bonusT,
                    camX, boardW: roomPx(), gw: gs.roomData.gw, scale: zs, // #1973: pixel checks are camera-aware; #2521: gates read the live view scale
                }),
                gameTime: () => gs.tick / 60,
                goreFx: () => ({ gibs: gibs.map((p) => ({ x: p.x, y: p.y, w: p.w, h: p.h, t: p.t, col: p.col })), stains: stains.length, scorches: scorches.map((s) => ({ x: s.x, y: s.y, r: s.r, t: s.t, marks: s.set.length })), metal: gibs.filter((p) => p.fam === 'metal').length, red: gibs.filter((p) => p.fam === 'red').length }),
            }
            exposeGame({
                watchSfx: watchSfxLog, // #1654 the shared handoff blip log
                id: 'smash-tv',
                method: 'stick',
                players: 2,
                buttons: ['left', 'right', 'up', 'down', 'a', 'b'],
                reads: ['up', 'down', 'left', 'right', 'a', 'b', 'aimUp', 'aimDown', 'aimLeft', 'aimRight', 'ax', 'ay'],
                reset: (seed, players = 1) => {
                    gs = makeGame(seed >>> 0, { players: players >= 2 ? 2 : 1 })
                    floor = buildFloor(0, gs.seed)
                    demoAt = 0
                    parts.length = 0; pops.length = 0; evLog.length = 0
                    gibs.length = 0; stains.length = 0; scorches.length = 0; spawnCues.length = 0; bornFx.length = 0
                    held.clear(); bombEdge = false
                    shake = 0; flash = 0; toast = 0
                    glint[0] = glint[1] = 0
                    roomTotal = 0; roomBump = 0; clearedAt = -1; zt = 0
                    camF = -1e9 // #1978: a reset frames room 1 at once
                    modelP2 = null; p2BombEdge = false
                    // a driven second seat opens as a model slot: __game.step([p1, p2])
                    // feeds it pads, exactly like every other source
                    setSeat(players >= 2 ? 'model' : 'off')
                    setMode('play')
                },
                tick: (pad, pads) => {
                    if (gs.end) { gs.tick += 1; return }
                    modelP2 = pads && pads.length > 1 ? pads[1] : null
                    const inp = {
                        mx: (pad.right ? 1 : 0) - (pad.left ? 1 : 0),
                        my: (pad.down ? 1 : 0) - (pad.up ? 1 : 0),
                        fx: (pad.aimRight ? 1 : 0) - (pad.aimLeft ? 1 : 0) || Math.sign(pad.ax || 0),
                        fy: (pad.aimDown ? 1 : 0) - (pad.aimUp ? 1 : 0) || Math.sign(pad.ay || 0),
                        fire: !!pad.a,
                        bomb: !!pad.b,
                    }
                    const inp2 = gs.players.length > 1 ? seatPadToInp(modelP2 || padFor(p2slot, { method: 'stick', tick: gs.tick })) : null
                    doSim(inp, inp2)
                },
                state: () => ({
                    tick: gs.tick, score: gs.score, done: !!gs.end,
                    seed: gs.seed, room: gs.room, lives: gs.lives, weapon: gs.weapon,
                    enemies: gs.enemies.length, hash: stateHash(gs),
                    players: gs.players.length, score2: gs.players[1] ? gs.players[1].score : 0,
                    lives2: gs.players[1] ? gs.players[1].lives : 0,
                    x: +gs.player.x.toFixed(2), y: +gs.player.y.toFixed(2),
                    x2: gs.players[1] ? +gs.players[1].x.toFixed(2) : null,
                    y2: gs.players[1] ? +gs.players[1].y.toFixed(2) : null,
                }),
                canvas: () => canvas,
            })
            mountDbg({
                title: 'SMASH TV',
                getState: () => [
                    `${ROOM_NAMES[gs.room]} lives ${gs.lives} score ${gs.score} weapon ${gs.weapon} energy ${gs.energy}${gs.players[1] ? ` · 2UP ${gs.players[1].score} ×${gs.players[1].lives} (${seatMode})` : ''}`,
                    `player ${gs.player.x.toFixed(0)},${gs.player.y.toFixed(0)} aim ${gs.player.aim.join(',')} inv ${gs.player.invuln}${gs.cleared ? ' EXIT OPEN' : ''}`,
                    gs.enemies.map((e) => `${e.kind}@${e.x.toFixed(0)},${e.y.toFixed(0)} h${e.hp}`).join('\n') || (gs.roomData.bonus ? `${gs.civilians.length} contestants running` : 'arena is quiet'),
                ],
                actions: [
                    { label: 'PROGNOSIS', run: () => { const r = plan(gs.seed); return r.won ? `fresh sim still winnable (deaths ${r.deaths})` : 'fresh sim NOT winnable' } },
                    { label: 'kill all', run: () => { gs.enemies = []; return 'cleared (cheat)' } },
                    { label: 'max power', run: () => { gs.energy = CFG.maxEnergy; return 'power 100' } },
                    { label: 'dry tank', run: () => { gs.weapon = 'laser'; gs.energy = 22; return 'laser @ 22 — alarm should scream' } },
                    { label: 'open exits', run: () => { gs.cleared = true; return 'exits open (cheat)' } },
                    { label: 'seat: cpu', run: () => { setSeat('cpu'); return `seat ${seatMode} (applies next start)` } },
                ],
            })
        }

        last = performance.now()
        raf = requestAnimationFrame(frame)
        // #1473: production-safe feedback state (seed for replay), every build
        exposeFeedbackState(() => ({ tick: gs.tick, score: gs.score, done: !!gs.end, seed: gs.seed, room: gs.room }))

        return () => {
            unexposeFeedbackState()
            cancelAnimationFrame(raf)
            if (canvas.parentNode === wrap) wrap.removeChild(canvas)
            window.removeEventListener('keydown', onKeyDown)
            window.removeEventListener('keyup', onKeyUp)
            window.removeEventListener('retrogames:pads', onPads)
            clearSlot(2)
            if (import.meta.env.DEV) { unmountDbg(); unexposeGame(); delete window.__smashTest }
        }
    }, [setMode])

    // #4368 — the stage fits the viewport, not just the width cap (the #3460
    // Asteroids / #4190 Pac-Man doctrine): `w-full max-w-[768px] aspect-[256/248]`
    // capped only WIDTH, so at a 720px-tall shell the box grew 744px, flex-
    // centered, and spilled ~24px past top and bottom — the canvas HUD row
    // clipped and the SCORE/ROOM/LIVES strip sat below the fold. fitStage
    // answers the widest box that fits BOTH axes. Width passes raw (this root
    // has no p-4 band like Asteroids') so portrait phones answer w-full's old
    // number unchanged; height gives 32px — the HUD strip row plus headroom.
    useEffect(() => {
        const fit = () => {
            const wrap = stageRef.current
            const parent = wrap?.parentElement
            if (!parent) return
            const sw = fitStage(parent.clientWidth, parent.clientHeight - 32, 256 / 248, 768)
            if (sw > 0) {
                wrap.style.width = `${sw}px`
                wrap.style.height = `${sw * 248 / 256}px`
            }
        }
        fit()
        window.addEventListener('resize', fit)
        return () => window.removeEventListener('resize', fit)
    }, [])

    useEffect(() => { pausedRef.current = paused }, [paused])

    const entry = GAMES.find((g) => g.label === 'SMASH TV')

    return (
        <div className="relative w-full h-full flex flex-col items-center justify-center bg-[#05050c] select-none">
            <div ref={stageRef} className="relative w-full max-w-[768px] aspect-[256/248] shadow-[0_0_40px_rgba(224,58,58,0.25)]">
                {/* #4367 — attract WATCH pill rides the canvas's own safe strip
                    (below the HI-SCORE line at h*0.70), anchored to the stage
                    instead of the shell, so it can't swallow a line. */}
                {screen === 'attract' && (
                    <div className="absolute inset-x-0 z-[70] flex justify-center pointer-events-none" style={{ bottom: '16%' }}>
                        <AttractWatchButton />
                    </div>
                )}
            </div>
            <div className="flex gap-6 mt-2 text-[11px] font-mono tracking-widest text-[#8fa3d8]">
                <span>SCORE <span ref={setHud('score')} className="text-[#ffd23f]">000000</span></span>
                <span>ROOM <span ref={setHud('room')} className="text-[#e9f7ff]">1/9</span></span>
                <span>LIVES <span ref={setHud('lives')} className="text-[#ff5d5d]">3</span></span>
            </div>
            {/* #1637 WATCH — the proven brain runs seat 1; any seat-1 input takes over. */}
            {screen === 'play' && watching && (
                <WatchToast className="absolute z-50" />
            )}
            {screen === 'play' && !paused && (
                <div className="absolute z-50 pointer-events-auto" style={{ top: 'calc(4.75rem + var(--sat, 0px))', right: 'calc(0.75rem + var(--sar, 0px))' }}>
                    <WatchButton on={watching} />
                </div>
            )}
            <VirtualControls
                visible={screen === 'play' && !paused}
                secondAction={{ label: 'BOMB', code: 'KeyB' }}
            />
            {paused && <PauseOverlay game={entry} onResume={() => setPaused(false)} />}
        </div>
    )
}

export default SmashTVGame
