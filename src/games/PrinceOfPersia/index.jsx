import React, { useEffect, useRef } from 'react'
import { audioController, MUSIC } from '../../utils/AudioController'
import PauseOverlay from '../../components/PauseOverlay'
import VirtualControls from '../../components/VirtualControls'
import { GAMES } from '../../config/games'
import { mountDbg } from '../../utils/DebugKit'
import { exposeFeedbackState, unexposeFeedbackState } from '../../utils/gameContract'
import { makeGame, step, cloneGame, CFG, clockText, stateHash } from './sim.js'
import { decide } from './planner.js'
import { isWatchKey, isTakeoverKey, playWatchStart, playWatchStop, watchSfxLog, WATCH_ATTRACT_HINT } from '../../utils/watch'
import WatchButton, { WatchToast, AttractWatchButton } from '../../components/WatchButton'
import { drawScene, VW, VH, fitAttractFont, moonSources, moonShade, paneShift } from './art.js'
import { LEVEL_COUNT, LEVEL_NAMES, RW, T } from './levels.js'
import { SFX, trackFor, duckFor, stepFor, duelHold, DUEL_DUCK } from './music.js'

const LITE = typeof window !== 'undefined' && /[?&]lite=/.test(window.location.search)

const ATTRACT_MSGS = [
    'PRINCE OF PERSIA',
    'JAFFAR HAS THROWN YOU INTO THE DUNGEON',
    'ONE HOUR  ·  A SWORD, IF YOU FIND ONE',
    'PRESS ANY KEY TO START',
]

// #11710 scout: glass speaks the pad. The control strips name keys; on a
// touch device those keys do not exist, so the same verbs ride the pad's
// faces instead (same read as PauseOverlay's isTouch).
const touchUI = typeof window !== 'undefined' && ('ontouchstart' in window || (navigator.maxTouchPoints || 0) > 0)

const DEATH_WHY = {
    spikes: 'IMPALED ON THE SPIKES',
    chomper: 'THE JAWS CLOSE ON YOU',
    fall: 'A BAD LANDING',
    sword: 'SLAIN BY THE SWORD',
    poison: 'POISONED',
    gate: 'THE PORTCULLIS CLAIMS YOU',
    shadow: 'THE SHADOW OVERTOOK YOU',
}

const INTERLUDES = [
    '"Sultan, your vizier has locked the palace.',
    'Only the prince can save her now."',
    '"The port gate is barred from within —',
    'find the hidden lever, or a way around."',
    '"Guards patrol the checkpoint. Steel,',
    'not speed, opens the way through."',
    '"A magic mirror stands in the barred',
    'corridor. Some glass shows other ways."',
    '"A shadow gathers behind you —',
    'what it drinks, you cannot."',
    '"The fat guard never tires. Time',
    'his swing; answer with your own."',
    '"The palace floor has fallen away.',
    'With grace, the fall will not kill."',
    '"The princess\'s mouse has escaped',
    'her cage. It knows the buttons."',
    '"In the inverted hall the world',
    'turns over. Trust your feet."',
    '"Two blades guard the inner court.',
    'Parry first — Persia favors patience."',
    '"There is no way back, prince.',
    'Only forward, and the hour drains."',
    '"Jaffar waits with your own face.',
    'Sheathe your sword and take it back."',
]

const PrinceOfPersiaGame = () => {
    const canvasRef = useRef(null)
    const containerRef = useRef(null)
    const [paused, setPaused] = React.useState(false)
    const pausedRef = useRef(false)
    const [watching, setWatching] = React.useState(false) // #1637 WATCH: popcheck's own pilot runs the hour
    const watchingRef = useRef(false)
    // #1656: PoP's attract flag lives in the sim closure, not React state —
    // mirror it once (attract never returns; end cards restart directly).
    const [attractUi, setAttractUi] = React.useState(true)

    const handleResume = () => {
        setPaused(false)
        pausedRef.current = false
        canvasRef.current?.focus()
    }

    useEffect(() => {
        const canvas = canvasRef.current
        const ctx = canvas.getContext('2d')

        let g = makeGame(0)
        // #1473: production-safe feedback state — the twelve rooms are authored
        // (rnd=0 across the title; guards, pots, chomps and the mirror live in
        // fixed tables, and the crackle/jitter are pure tick arithmetic), so no
        // seed to fake; score = the level reached (0..11), done at win or lost.
        exposeFeedbackState(() => ({ tick: g.tick, score: g.levelIndex, done: g.status === 'win' || g.status === 'lost' }))
        let attract = true
        let attractT = 0
        let endAttract = 0
        // QA #2330-1: ticks spent in the CURRENT hang (−1 = not hanging) — the
        // CLIMB/DROP grammar strip is transient, teaching on the first hang.
        let hangHintT = -1
        const keys = { left: false, right: false, up: false, down: false, jump: false, shift: false, atk: false }
        let endSeen = false

        const prognose = () => {
            const c = cloneGame(g)
            let t = 0
            while (!(c.status === 'win' || c.status === 'lost') && t < 60 * 60 * 12) { step(c, decide(c)); t++ }
            return c.status
        }

        const unmountDbg = mountDbg({
            title: 'PRINCE OF PERSIA',
            getState: () => [
                `status=${g.status} level=${g.levelIndex} room=${g.room}/${g.level.nRooms} hp=${g.p.hp}/${g.p.maxHP} sword=${g.sword ? 'y' : 'n'}`,
                `pos=${g.p.x.toFixed(1)},${g.p.y.toFixed(1)} vx=${g.p.vx.toFixed(2)} vy=${g.p.vy.toFixed(2)} anim=${g.p.anim}`,
                `hang=${g.p.hang ? 'y' : 'n'} block=${g.p.block} atk=${g.p.atk} gate=${(g.gateOpen[g.room] || 0).toFixed(2)} exit=${g.exitOpen ? 'open' : 'shut'}`,
                `guards=${g.guards.map((q) => `${q.dead ? 'x' : q.hp + '@' + (q.x / 32).toFixed(1) + (q.wind > 0 ? '!w' : '')}`).join(' ')}`,
                `clock=${clockText(g)} cp=${g.cpReached ? 'y' : 'n'} lev=${g.p.lev} flip=${g.p.flip}`,
            ],
            actions: [
                { label: 'skip level', run: () => { g.status = 'clear'; g.statusT = CFG.clearT } },
                { label: 'win', run: () => { g.levelIndex = LEVEL_COUNT - 1; g.guards.forEach((q) => { q.dead = true }); g.status = 'clear'; g.statusT = CFG.clearT } },
                { label: 'give sword', run: () => { g.sword = true } },
                { label: 'open gate', run: () => { g.gateOpen[g.room] = 1 } },
                { label: 'prognosis', run: () => { prognose() === 'win' ? audioController.playTone(880, 0.1, 'square', 0.1) : audioController.playTone(110, 0.2, 'square', 0.12) } },
                { label: 'hurt', run: () => { g.p.hp = 1 } },
            ],
        })

        window.__popTest = {
            watchSfx: watchSfxLog, // #1654 the shared handoff blip log
            probe: () => ({
                attract, status: g.status, level: g.levelIndex, room: g.room,
                x: g.p.x, y: g.p.y, vx: g.p.vx, vy: g.p.vy, hp: g.p.hp, maxHP: g.p.maxHP,
                sword: g.sword, hang: !!g.p.hang, block: !!p_block(), gate: g.gateOpen[g.room],
                exit: g.exitOpen, clock: g.clock, events: g.events.length,
                music: trackFor(g),
                // #2667: the duel drive needs the live guard line (who is in my
                // room, how close, mid-wind) — read-back only, never a cheat.
                guards: g.guards.map((q) => ({ x: +q.x.toFixed(1), room: q.room, dead: !!q.dead, wind: +q.wind.toFixed(0) })),
            }),
            hash: () => stateHash(g),
            watching: () => watchingRef.current, // #1637 watchcheck: is the prover running the hour?
            musicState: () => ({ ...audioController._musicState(), peak: audioController._peak() }),
            // #2461 living sky: the live overcast of this room's panes, a forecast
            // of the next 2400 ticks (overcast-and-clear must be a real upcoming
            // event, not a memory), and the first pane's rect — world and device px.
            sky: () => {
                const lvl = g.level
                const rm = Math.min(g.room, lvl.nRooms - 1)
                const src = lvl.theme === 'palace' ? moonSources([lvl.deco[rm]], rm * RW * T, g.tick) : []
                const cnv = canvasRef.current
                const sc = cnv ? cnv.width / VW : 1
                const py = 44 + paneShift(lvl.deco[rm] || {})
                const pane = src.length ? {
                    x: src[0][0] - 6, y: py, w: 12, h: 40,
                    dev: { x: Math.round((src[0][0] - 6) * sc), y: Math.round(py * sc), w: Math.round(12 * sc), h: Math.round(40 * sc) },
                    shade: +(src[0][3] ?? 1).toFixed(3),
                } : null
                const forecast = src.map((mp) => {
                    let mn = 1, mx = 0
                    for (let d = 0; d <= 2400; d++) { const s = moonShade(g.tick + d, mp[2]); if (s < mn) mn = s; if (s > mx) mx = s }
                    return { min: +mn.toFixed(3), max: +mx.toFixed(3) }
                })
                return { theme: lvl.theme, tick: g.tick, shades: src.map((mp) => +(mp[3] ?? 1).toFixed(3)), pane, forecast }
            },
            goto: (i) => { attract = false; setAttractUi(false); g = makeGame(i) },
        }
        const p_block = () => g.p.block

        const readInputs = () => ({ ...keys })

        // the attract -> play transition, shared by key and pointer (AGENTS:
        // any key OR tap starts) so a desktop click or a mobile tap both launch it.
        const startAttract = () => {
            attract = false
            setAttractUi(false)
            g = makeGame(0)
            Object.keys(keys).forEach((k) => { keys[k] = false })
            audioController.playTone(660, 0.08, 'square', 0.12)
        }

        const handleKeyDown = (e) => {
            if (e.key === '?' || (e.shiftKey && e.key === '/')) {
                const next = !pausedRef.current
                pausedRef.current = next
                setPaused(next)
                return
            }
            if (pausedRef.current) return
            // #1637 WATCH: Y seats popcheck's own autopilot (the same decide the
            // attract demo runs); any driving key — or a tap to restart — takes over.
            if (isWatchKey(e)) {
                if (!attract) { watchingRef.current = !watchingRef.current; setWatching(watchingRef.current); if (watchingRef.current) playWatchStart(); else playWatchStop() }
                return
            }
            if (watchingRef.current && isTakeoverKey(e)) { watchingRef.current = false; setWatching(false); playWatchStop() }
            if (attract) startAttract()
            if (e.code === 'Space') { keys.jump = true; e.preventDefault() }
            if (e.code === 'ArrowLeft') { keys.left = true; e.preventDefault() }
            if (e.code === 'ArrowRight') { keys.right = true; e.preventDefault() }
            if (e.code === 'ArrowUp') { keys.up = true; e.preventDefault() }
            if (e.code === 'ArrowDown') { keys.down = true; e.preventDefault() }
            if (e.code === 'ShiftLeft' || e.code === 'ShiftRight') keys.shift = true
            if (e.code === 'KeyX' || e.code === 'KeyZ') keys.atk = true
        }
        const handleKeyUp = (e) => {
            if (e.code === 'Space') keys.jump = false
            if (e.code === 'ArrowLeft') keys.left = false
            if (e.code === 'ArrowRight') keys.right = false
            if (e.code === 'ArrowUp') keys.up = false
            if (e.code === 'ArrowDown') keys.down = false
            if (e.code === 'ShiftLeft' || e.code === 'ShiftRight') keys.shift = false
            if (e.code === 'KeyX' || e.code === 'KeyZ') keys.atk = false
        }
        const handleRestartKey = (e) => {
            if (!pausedRef.current && e.code === 'KeyR' && (g.status === 'lost' || g.status === 'win')) g = makeGame(0)
        }
        // a bare tap/click on the playfield starts the game from the attract
        // screen (and restarts from the end cards) — keydown alone left desktop
        // clickers and mobile tappers just watching the autopilot demo.
        const handleCanvasPointer = (e) => {
            if (pausedRef.current) return
            if (attract) { e.preventDefault(); startAttract() }
            else if (g.status === 'win' || g.status === 'lost') { e.preventDefault(); if (watchingRef.current) playWatchStop(); watchingRef.current = false; setWatching(false); g = makeGame(0); endSeen = false } // #1637 a tap to restart is you choosing to drive
        }

        // ---- audio driven off sim events ----------------------------------------
        // Every sim event gets a voice via the SFX table in music.js; popcheck
        // pins that table against the sim, so nothing can ship silently muted.
        const play = (steps) => {
            for (const st of steps) {
                if (st[0] === 'tone') audioController.playTone(st[1], st[2], st[3], st[4], st[5])
                else if (st[0] === 'sweep') audioController.playSweep(st[1], st[2], st[3], st[4], st[5])
                else if (st[0] === 'noise') audioController.playNoise(st[1], st[2])
            }
        }
        // #2667 held duel duck: the bus lays back while an exchange runs and
        // glides back once the steel is quiet. setMusicLevel holds the fraction;
        // momentary ducks (chase, room) still stack beneath it, because
        // duckMusic recovers to the HELD level by contract.
        let duelUntil = 0
        let duelDucked = false
        const applyDuel = () => {
            const duck = duelUntil > 0
            if (duck === duelDucked) return
            duelDucked = duck
            audioController.setMusicLevel(duck ? DUEL_DUCK : 1)
        }

        const sfx = (before) => {
            const events = g.events.slice(before)
            let dueled = false
            for (const ev of events) {
                const recipe = SFX[ev.type]
                if (recipe) play(recipe(ev))
                // a chase cue ducks the bed so it peaks over the music, not into it
                if (duckFor(ev.type) < 1) audioController.duckMusic(duckFor(ev.type))
                // #2667: a duel cue engages/extends the held layback (the bed
                // ducks once for the exchange, not per clash — the law is
                // duelHold, pinned by popcheck S12; never on the attract)
                if (!attract) {
                    const next = duelHold(duelUntil, g.tick, ev.type)
                    if (next !== duelUntil) { duelUntil = next; dueled = true }
                }
                if (ev.type === 'die') audioController.playDeath()
                if (ev.type === 'win') audioController.playFanfare()
            }
            if (dueled) applyDuel()
        }

        // the bed under the hour: silence on the attract screen and when you die
        // (the original drops to silence); the vizier's theme while Jaffar
        // stands in the room; palace stone gets its own grander bed.
        let musicTrack = null
        const music = () => {
            const wanted = attract ? null : trackFor(g)
            // #326-5: the hour's anxiety is tempo — the bed tightens as the
            // clock drains (sub-5 min, then the last minute again).
            if (wanted) audioController.setMusicStep(stepFor(g.clock, MUSIC[wanted].step))
            if (wanted === musicTrack) return
            musicTrack = wanted
            if (wanted) audioController.startMusic(wanted)
            else audioController.stopMusic()
        }

        // torch ambience: a thin crackle, denser where the room carries flame.
        // Deterministic pseudo-crackle (tick arithmetic) keeps replays honest.
        const ambience = () => {
            if (attract || g.status !== 'play' || g.tick % 18 !== 0) return
            const roomTorches = g.level.torches.filter((t) => Math.floor(t.c / RW) === g.room).length
            const beat = g.tick / 18
            if (beat % 7 < 2 + Math.min(3, roomTorches)) {
                play([['noise', 0.02 + ((g.tick * 13) % 5) * 0.004, 0.028]])
            }
        }

        const resize = () => {
            if (!containerRef.current) return
            const { width, height } = containerRef.current.getBoundingClientRect()
            const dpr = window.devicePixelRatio || 1
            canvas.width = width * dpr
            canvas.height = height * dpr
            canvas.style.width = `${width}px`
            canvas.style.height = `${height}px`
            ctx.setTransform(dpr * (width / VW), 0, 0, dpr * (height / VH), 0, 0)
            ctx.imageSmoothingEnabled = false
        }

        const update = () => {
            const before = g.events.length
            if (attract) {
                attractT++
                // QA #2330-5: attract sells the ledge grammar — hold Shift through
                // falls so the loop shows grab → strain → climb on a phone's first
                // look. The WATCH pilot keeps decide()'s tuned clean route (the
                // slack budget lives there); shadow levels stay grab-free as well.
                const inp = decide(g)
                if (!g.shadow && !g.p.hang && !g.p.onGround && g.p.vy > 0) inp.shift = true
                step(g, inp)
                if (g.status === 'win' || g.status === 'lost') {
                    endAttract++
                    if (endAttract > 100 || attractT > 60 * 60 * 3) { g = makeGame(0); attractT = 0; endAttract = 0 }
                } else endAttract = 0
            } else {
                if ((g.status === 'win' || g.status === 'lost') && !endSeen) endSeen = true
                if (endSeen && (keys.jump || keys.atk || keys.right || keys.left)) { g = makeGame(0); endSeen = false }
                // #1637 WATCH: the hour runs on popcheck's own reactive pilot.
                step(g, watchingRef.current && g.status === 'play' ? decide(g) : readInputs())
            }
            sfx(before)
            // #2667: the held layback expires on the world clock even with no
            // new cues (and never arms on the attract screen).
            if (!attract) { duelUntil = duelHold(duelUntil, g.tick, null); applyDuel() }
            music()
            ambience()
            // a fresh hang re-teaches the ledge grammar (transient, ~2 s)
            hangHintT = g.p.hang ? (hangHintT < 0 ? 0 : hangHintT + 1) : -1
        }

        const draw = () => {
            ctx.clearRect(0, 0, VW, VH)
            drawScene(ctx, g, { attract, lite: LITE })

            ctx.textAlign = 'center'
            if (attract) {
                const msg = ATTRACT_MSGS[Math.floor(attractT / 150) % ATTRACT_MSGS.length]
                // one message at a time, on a slim band under the HUD — never a
                // curtain across the playfield, so the autopilot demo stays seen
                const bandTop = 22
                const bandH = 64
                ctx.fillStyle = 'rgba(6,6,14,0.82)'
                ctx.fillRect(0, bandTop, VW, bandH)
                ctx.strokeStyle = 'rgba(232,208,96,0.55)'
                ctx.beginPath(); ctx.moveTo(0, bandTop + 0.5); ctx.lineTo(VW, bandTop + 0.5)
                ctx.moveTo(0, bandTop + bandH - 0.5); ctx.lineTo(VW, bandTop + bandH - 0.5); ctx.stroke()
                ctx.font = `bold ${fitAttractFont(msg, VW - 28, 18, 9)}px monospace`
                ctx.fillStyle = '#e8d060'
                ctx.fillText(msg, VW / 2, bandTop + 22)
                ctx.font = '9px monospace'
                ctx.fillStyle = '#8a8ab0'
                ctx.fillText('AUTOPILOT DEMONSTRATION', VW / 2, bandTop + 38)
                ctx.font = '8px monospace'
                ctx.fillStyle = '#8a8ab0'
                ctx.fillText(WATCH_ATTRACT_HINT, VW / 2, bandTop + 54)
            } else if (g.status === 'dying') {
                ctx.font = 'bold 13px monospace'
                ctx.fillStyle = '#e04040'
                ctx.fillText(DEATH_WHY[g.deathReason] || 'YOU PERISH', VW / 2, VH / 2 - 16)
                ctx.font = '9px monospace'
                ctx.fillStyle = '#8a8ab0'
                ctx.fillText('THE HOUR KEEPS RUNNING', VW / 2, VH / 2 + 2)
            } else if (g.status === 'clear') {
                const last = g.levelIndex === LEVEL_COUNT - 1
                ctx.fillStyle = 'rgba(0,0,0,0.72)'
                ctx.fillRect(0, VH / 2 - 54, VW, 108)
                ctx.font = 'bold 14px monospace'
                ctx.fillStyle = '#80e0a0'
                ctx.fillText(last ? 'JAFFAR HAS FALLEN' : `LEVEL ${g.levelIndex + 1} CLEARED`, VW / 2, VH / 2 - 30)
                if (!last) {
                    ctx.font = 'bold 12px monospace'
                    ctx.fillStyle = '#e8d060'
                    ctx.fillText(LEVEL_NAMES[g.levelIndex + 1], VW / 2, VH / 2 - 8)
                }
                ctx.font = '8px monospace'
                ctx.fillStyle = '#8a8ab0'
                const pair = last
                    ? ['"The shadow folds into you. The hour is', 'nearly spent — she is waiting."']
                    : INTERLUDES.slice(g.levelIndex * 2, g.levelIndex * 2 + 2)
                ctx.fillText(pair[0] || '', VW / 2, VH / 2 + 14)
                ctx.fillText(pair[1] || '', VW / 2, VH / 2 + 26)
            } else if (g.status === 'win') {
                ctx.fillStyle = 'rgba(0,0,0,0.6)'
                ctx.fillRect(0, VH / 2 - 40, VW, 80)
                ctx.font = 'bold 17px monospace'
                ctx.fillStyle = '#e8d060'
                ctx.fillText('THE PRINCESS IS FREE', VW / 2, VH / 2 - 16)
                ctx.font = 'bold 11px monospace'
                ctx.fillStyle = '#ffffff'
                ctx.fillText(`TIME LEFT ${clockText(g)}`, VW / 2, VH / 2 + 4)
                ctx.font = '9px monospace'
                ctx.fillStyle = '#8a8ab0'
                ctx.fillText('PRESS R TO RIDE AGAIN', VW / 2, VH / 2 + 24)
            } else if (g.status === 'lost') {
                ctx.fillStyle = 'rgba(0,0,0,0.6)'
                ctx.fillRect(0, VH / 2 - 36, VW, 72)
                ctx.font = 'bold 15px monospace'
                ctx.fillStyle = '#e04040'
                ctx.fillText('THE SANDS RUN OUT', VW / 2, VH / 2 - 12)
                ctx.font = '9px monospace'
                ctx.fillStyle = '#8a8ab0'
                ctx.fillText('PRESS R TO TRY AGAIN', VW / 2, VH / 2 + 8)
            }

            // first-time controls: a slim strip under the HUD in the opening room,
            // and a combat reminder the moment a guard first engages.
            if (g.status === 'play' && !attract) {
                const firstRoom = g.levelIndex === 0 && g.room === 0
                const guardEngaged = g.guards.some((q) => !q.dead && q.engaged)
                // QA #2330-1: while hanging the d-pad IS the ledge grammar — a
                // transient gold strip on every fresh hang (~2 s) teaches that
                // climb/drop/shimmy are live, the way the first-room strip does.
                const hangHint = !!g.p.hang && hangHintT < 132
                // #11710: on glass the strips name the pad's faces, not keys
                // the device does not have; desktop keeps the key names.
                const strip = hangHint
                    ? (touchUI ? 'CLIMB ↑  ·  DROP ↓  ·  STICK SHIMMY' : 'CLIMB ↑  ·  DROP ↓  ·  ← → SHIMMY')
                    : guardEngaged
                        ? (touchUI ? '⚔ STRIKE  ·  ↑ BLOCK  ·  ✋ GRAB' : 'X STRIKE  ·  UP BLOCK  ·  SHIFT GRAB')
                        : (touchUI ? 'STICK MOVE  ·  JUMP  ·  ⚔ STRIKE  ·  ✋ GRAB' : '← → MOVE  ·  SPACE JUMP  ·  X STRIKE  ·  SHIFT GRAB')
                if (hangHint || firstRoom || guardEngaged) {
                    ctx.font = '9px monospace'
                    ctx.textAlign = 'center'
                    const w = ctx.measureText(strip).width + 12
                    const cy = 22 + 15
                    ctx.fillStyle = 'rgba(6,6,14,0.72)'
                    ctx.fillRect(VW / 2 - w / 2, cy - 11, w, 14)
                    ctx.fillStyle = (hangHint || guardEngaged) ? '#e8b04a' : '#9aa0c0'
                    ctx.fillText(strip, VW / 2, cy)
                }
            }
        }

        let lastTime = 0
        let acc = 0
        const FIXED_DT = 1000 / 60
        let raf
        const loop = (ts) => {
            if (!lastTime) lastTime = ts
            const frame = Math.min(ts - lastTime, 100)
            lastTime = ts
            if (!pausedRef.current) {
                acc += frame
                let n = 0
                while (acc >= FIXED_DT && n < 6) { update(); acc -= FIXED_DT; n++ }
                if (n === 6) acc = 0
                draw()
            } else if (musicTrack) {
                audioController.stopMusic()
                musicTrack = null
            }
            raf = requestAnimationFrame(loop)
        }

        resize()
        window.addEventListener('resize', resize)
        window.addEventListener('keydown', handleKeyDown)
        window.addEventListener('keydown', handleRestartKey)
        window.addEventListener('keyup', handleKeyUp)
        canvas.focus()
        canvas.addEventListener('pointerdown', handleCanvasPointer)
        raf = requestAnimationFrame(loop)

        return () => {
            cancelAnimationFrame(raf)
            window.removeEventListener('resize', resize)
            window.removeEventListener('keydown', handleKeyDown)
            window.removeEventListener('keydown', handleRestartKey)
            window.removeEventListener('keyup', handleKeyUp)
            canvas.removeEventListener('pointerdown', handleCanvasPointer)
            unexposeFeedbackState()
            unmountDbg()
            audioController.stopMusic()
            delete window.__popTest
        }
    }, [])

    return (
        <div className="fixed inset-0 bg-black flex items-center justify-center p-4" style={{ left: 'var(--rail-w, 0px)', right: 'var(--rail-w, 0px)' }}>
            <div ref={containerRef} className="relative w-full max-w-[640px] aspect-[10/11] border-2 border-neutral-800 rounded-lg overflow-hidden shadow-2xl shadow-neutral-900 bg-black">
                <canvas ref={canvasRef} className="block w-full h-full outline-none" tabIndex={0} />
                {paused && <PauseOverlay game={GAMES.find((game) => game.label === 'PRINCE OF PERSIA')} onResume={handleResume} />}
                {/* #1637 WATCH — the proven pilot runs the hour; any input takes over. */}
                {watching && (
                    <WatchToast className="z-50" />
                )}
                {/* #1656 — the forgotten-how-to-play tap: start AND watch, one button. */}
                {!paused && attractUi && (
                    <div className="absolute inset-x-0 z-[70] flex justify-center pointer-events-none" style={{ bottom: '24%' }}>
                        <AttractWatchButton />
                    </div>
                )}
                {!paused && !attractUi && (
                    <div className="absolute z-50 pointer-events-auto" style={{ top: 'calc(4.75rem + var(--sat, 0px))', right: 'calc(0.75rem + var(--sar, 0px))' }}>
                        <WatchButton on={watching} />
                    </div>
                )}
            </div>
            <VirtualControls secondAction={{ label: '⚔', code: 'KeyX' }} thirdAction={{ label: '✋', code: 'ShiftLeft' }} visible={!paused} />
        </div>
    )
}

export default PrinceOfPersiaGame
