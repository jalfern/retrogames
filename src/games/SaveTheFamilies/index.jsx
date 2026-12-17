// SAVE THE FAMILIES — slice 1: one room, two verbs. The shell: one
// fixed-timestep rAF loop (SIM_MS = 1000/60), the canvas painted by art.js,
// all game logic in sim.js (pure, seeded, Node-importable). Attract mode is
// the autopilot (bot.js) clearing rooms by itself — the same driver the
// harness graduates on, so the marquee proves the room CAN be cleared.
//
// Input (the issue's law): WASD moves, IJKL/arrows is the firing stick
// (hold = auto-fire that way), Space/Z fires the way you face; a gamepad's
// right stick feeds the pad's analog aim (true 360°); phone: the pad's stick
// moves and ✕ fires along your last move — the SmashTV twin-stick precedent.
// Everything lands on ONE pad shape by the time the sim sees it.
import { useCallback, useEffect, useRef, useState } from 'react'
import { GAMES } from '../../config/games'
import PauseOverlay from '../../components/PauseOverlay'
import VirtualControls from '../../components/VirtualControls'
import AttractMessage from '../../components/AttractMessage'
import { useRotateHint } from '../../components/useRotateHint'
import { mountDbg, unmountDbg } from '../../utils/DebugKit'
import {
    exposeGame, unexposeGame, contractHoldsLoop, exposeFeedbackState, unexposeFeedbackState, seedFromQuery,
} from '../../utils/gameContract'
import { currentPad, slotActive } from '../../utils/onePad'
import { makeGame, step, stateHash, FAMILY, CFG, VIEW_W, VIEW_H } from './sim.js'
import { botPad } from './bot.js'
import { makeFx, consumeEvents, stepFx, paint } from './art.js'
import {
    sfxShoot, sfxKill, sfxRescue, sfxKinLost, sfxDeath, sfxClear, sfxRound,
    sfxSpawn, sfxReenter, sfxClink, sfxEat, sfxCrack, sfxBlink, sfxFuse, sfxBoom, sfxStart,
} from './audio.js'

const LABEL = 'SAVE THE FAMILIES'
const SIM_MS = 1000 / 60

const MESSAGES = [
    'THE GLOOM IS IN THE HOUSE',
    'TOUCH YOUR FAMILY TO SAVE THEM',
    'A GLOOM THAT REACHES THEM TAKES THEM',
    'YOUR OWN BOLTS KILL TOO — MIND YOUR LINES',
    'A PLATED GLOOM EATS FRONT BOLTS — FLANK IT',
    'A BLINKING GLOOM DETONATES — OUTRUN THE RING',
    'EVERY SAVE BUILDS THE ×MULTIPLIER',
    'LOSE ONE, LOSE THE STREAK — AND THE HORDE GROWS',
]

// keyboard → the move / fire / fire-facing verbs
const MOVE_KEYS = { KeyW: 'up', KeyS: 'down', KeyA: 'left', KeyD: 'right' }
const AIM_KEYS = {
    ArrowUp: 'aimUp', KeyI: 'aimUp',
    ArrowDown: 'aimDown', KeyK: 'aimDown',
    ArrowLeft: 'aimLeft', KeyJ: 'aimLeft',
    ArrowRight: 'aimRight', KeyL: 'aimRight',
}
const FIRE_KEYS = new Set(['Space', 'KeyZ'])
const PREVENT = new Set(['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'])

// one pad shape (keyboard merged with THE one pad) → the sim's inp
function padToInp(pad) {
    let mx = (pad.right ? 1 : 0) - (pad.left ? 1 : 0)
    if (!mx) mx = pad.x || 0
    let my = (pad.down ? 1 : 0) - (pad.up ? 1 : 0)
    if (!my) my = pad.y || 0
    // aim: analog first (the right stick is the 360° stick), digital fold second
    let fx = 0, fy = 0
    if (pad.ax && Math.abs(pad.ax) > 0.01) fx = pad.ax
    else fx = (pad.aimRight ? 1 : 0) - (pad.aimLeft ? 1 : 0)
    if (pad.ay && Math.abs(pad.ay) > 0.01) fy = pad.ay
    else fy = (pad.aimDown ? 1 : 0) - (pad.aimUp ? 1 : 0)
    return { mx, my, fx, fy, fire: !!pad.a }
}

export default function SaveTheFamiliesGame() {
    const [screen, setScreen] = useState('attract') // attract | play | over
    // #8316: attract copy steps aside while the rotate card is up — its
    // dismiss button is centered chrome the copy landed on at phone-portrait.
    const rotHint = useRotateHint()
    const [paused, setPaused] = useState(false)
    const [end, setEnd] = useState(null)

    const stageRef = useRef(null)
    const screenRef = useRef('attract')
    const pausedRef = useRef(false)
    const handleResume = useCallback(() => { setPaused(false); pausedRef.current = false }, [])

    useEffect(() => {
        const stage = stageRef.current
        const canvas = document.createElement('canvas')
        canvas.width = VIEW_W
        canvas.height = VIEW_H
        canvas.style.imageRendering = 'pixelated'
        const ctx = canvas.getContext('2d')
        ctx.imageSmoothingEnabled = false
        stage.appendChild(canvas)

        let gs = null            // the live game
        let fx = makeFx()
        let demoGs = null        // the attract run (the autopilot's own)
        let demoFx = makeFx()
        const keys = new Set()   // held keyboard codes
        let raf = 0, last = 0, acc = 0
        let prevPhase = 'play'

        const setMode = (s) => { screenRef.current = s; setScreen(s) }

        const newDemo = () => {
            demoGs = makeGame((Math.random() * 0x7fffffff) | 0)
            demoFx = makeFx()
        }

        const startPlay = (seed) => {
            // #1473 law: honor ?seed=N so a filed report's seed replays this room
            const pin = seedFromQuery()
            gs = makeGame(seed != null ? seed >>> 0 : (pin != null ? pin >>> 0 : (Math.random() * 0x7fffffff) | 0))
            fx = makeFx()
            prevPhase = 'play'
            keys.clear()
            setEnd(null)
            setMode('play')
            sfxStart()
        }

        const endGame = () => {
            setEnd({ score: gs.score, round: gs.round, rescued: gs.rescued })
            setMode('over')
        }

        const resize = () => {
            const r = stage.getBoundingClientRect()
            if (!r.width || !r.height) return
            const s = Math.min(r.width / VIEW_W, r.height / VIEW_H)
            canvas.style.width = `${VIEW_W * s}px`
            canvas.style.height = `${VIEW_H * s}px`
        }
        window.addEventListener('resize', resize)
        resize()
        newDemo()

        // ------------------------------------------------------------ input ----
        const onDown = (ev) => {
            if (PREVENT.has(ev.code)) ev.preventDefault()
            if (ev.code === 'Escape' || ev.code === 'Backquote' || ev.key === '?') {
                if (screenRef.current === 'play') {
                    ev.preventDefault()
                    pausedRef.current = !pausedRef.current
                    setPaused(pausedRef.current)
                }
                return
            }
            if (pausedRef.current) return
            if (screenRef.current === 'attract') { startPlay(); return }
            if (screenRef.current === 'over') { newDemo(); setMode('attract'); return }
            keys.add(ev.code)
        }
        const onUp = (ev) => { keys.delete(ev.code) }
        const onWindowPointer = (ev) => {
            // the game owns its pointer: a tap anywhere (letterbox included) is
            // the start press — chrome pills and the pad are not taps at the room
            if (pausedRef.current) return
            const t = ev.target
            if (t && t.closest && (t.closest('[data-vc]') || t.closest('button'))) return
            if (screenRef.current === 'attract') { ev.preventDefault(); startPlay() }
            else if (screenRef.current === 'over') { ev.preventDefault(); newDemo(); setMode('attract') }
        }
        window.addEventListener('keydown', onDown)
        window.addEventListener('keyup', onUp)
        window.addEventListener('pointerdown', onWindowPointer)

        // keyboard + THE one pad → one inp
        const readInput = () => {
            const pad = currentPad('stick')
            const kx = (keys.has('KeyD') ? 1 : 0) - (keys.has('KeyA') ? 1 : 0)
            const ky = (keys.has('KeyS') ? 1 : 0) - (keys.has('KeyW') ? 1 : 0)
            const kfx = (keys.has('ArrowRight') || keys.has('KeyL') ? 1 : 0) - (keys.has('ArrowLeft') || keys.has('KeyJ') ? 1 : 0)
            const kfy = (keys.has('ArrowDown') || keys.has('KeyK') ? 1 : 0) - (keys.has('ArrowUp') || keys.has('KeyI') ? 1 : 0)
            const fireKey = [...FIRE_KEYS].some((c) => keys.has(c))
            const inp = padToInp(pad)
            if (kx) inp.mx = kx
            if (ky) inp.my = ky
            if (kfx || kfy) { inp.fx = kfx; inp.fy = kfy }
            if (fireKey) inp.fire = true
            return inp
        }

        // sim events → the room's voice (the rAF loop only; contract ticks stay silent)
        const soundEvents = (events) => {
            for (const e of events) {
                switch (e.k) {
                    case 'shoot': sfxShoot(); break
                    case 'kill': sfxKill(); break
                    case 'rescue': sfxRescue(e.mult); break
                    case 'kinLost': sfxKinLost(); break
                    case 'death': sfxDeath(); break
                    case 'round': sfxRound(); break
                    case 'spawn': sfxSpawn(); break
                    case 'reenter': sfxReenter(); break
                    case 'clink': sfxClink(); break
                    case 'eat': sfxEat(); break
                    case 'crack': sfxCrack(); break
                    case 'blink': sfxBlink(); break
                    case 'fuse': sfxFuse(); break
                    case 'boom': sfxBoom(); break
                    default: break
                }
            }
        }

        const doFrameSim = () => {
            if (screenRef.current === 'attract' && demoGs) {
                step(demoGs, botPad(demoGs))
                consumeEvents(demoGs.events, demoFx)
                stepFx(demoFx)
                if (demoGs.end) newDemo()
                return
            }
            if (screenRef.current === 'play' && gs && !gs.end) {
                step(gs, readInput())
                consumeEvents(gs.events, fx)
                soundEvents(gs.events)
                stepFx(fx)
                if (gs.phase === 'clear' && prevPhase !== 'clear') sfxClear()
                prevPhase = gs.phase
                if (gs.end) endGame()
            }
        }

        const frame = (now) => {
            const dt = Math.min(now - last, 250)
            last = now
            if (!pausedRef.current) {
                if (contractHoldsLoop()) { acc = 0 }   // the harness owns the clock
                else {
                    acc += dt
                    while (acc >= SIM_MS) { doFrameSim(); acc -= SIM_MS }
                }
                // attract/over also wake on a live pad (the stick or ✕ is a press)
                if ((screenRef.current === 'attract' || screenRef.current === 'over') && slotActive(1)) {
                    if (screenRef.current === 'attract') startPlay()
                    else { newDemo(); setMode('attract') }
                }
            }
            if (screenRef.current === 'attract' && demoGs) paint(ctx, demoGs, demoFx, demoGs.tick, true)
            else if (gs) paint(ctx, gs, fx, gs.tick)
            raf = requestAnimationFrame(frame)
        }
        raf = requestAnimationFrame(frame)

        // #1200: production-safe feedback state — seed reported AND consumed
        exposeFeedbackState(() => ({
            seed: gs ? gs.seed : 0, score: gs ? gs.score : 0, round: gs ? gs.round : 0,
            tick: gs ? gs.tick : 0, phase: gs ? gs.phase : '-', end: gs ? !!gs.end : false,
            screen: screenRef.current,
        }))

        if (import.meta.env.DEV) {
            // the death-leg setup the drive reads through the DEV hook (setup via
            // hook, the presses themselves are real keys in the driver)
            const cheatLastLife = () => { if (gs) gs.lives = 1 }
            const cheatHurt = () => {
                if (!gs) return
                const p = gs.player
                if (!gs.horde.length) gs.horde.push({ x: p.x, y: p.y, dx: 0, dy: 0, turnT: 999, walk: 0 })
                const e = gs.horde[0]
                e.x = p.x; e.y = p.y; e.dx = 0; e.dy = 0
                p.invuln = 0
            }
            mountDbg({
                title: LABEL,
                getState: () => gs ? [
                    `tick ${gs.tick} · phase ${gs.phase} · round ${gs.round}`,
                    `score ${gs.score} · ×${gs.mult} · lives ${gs.lives} · rescued ${gs.rescued} · lost ${gs.lost}`,
                    `horde ${gs.horde.length}/${gs.hordeMax} · kin ${gs.kinList.length}/${CFG.kinSeat(gs.round)}${gs.kinList.length ? ' · ' + gs.kinList.map((k) => FAMILY[k.who % FAMILY.length].name.split(' ')[0]).join(' ') : ''} · quota ${gs.rescuedRound}/${CFG.kinQuota(gs.round)}`,
                    `player ${gs.player.x.toFixed(1)},${gs.player.y.toFixed(1)} invuln ${gs.player.invuln}`,
                    `hash ${stateHash(gs)}`,
                ] : ['no game yet'],
                actions: [
                    { label: 'SPAWN A GLOOM', run: () => { if (gs) { gs.hordeMax += 1; gs.spawnT = 0 } } },
                    { label: 'PLATE A GLOOM', run: () => {
                        // slice 2's test seat: tag the nearest GLOOM as a blocker
                        // (facing the hero), or plate a fresh one at his shoulder
                        if (!gs) return
                        let best = null, bd = Infinity
                        for (const e of gs.horde) {
                            const d = Math.hypot(e.x - gs.player.x, e.y - gs.player.y)
                            if (d < bd) { bd = d; best = e }
                        }
                        if (best) {
                            best.kind = 'blocker'
                            best.dx = gs.player.x > best.x ? 1 : -1; best.dy = 0
                        } else {
                            gs.horde.push({ x: gs.player.x + 40, y: gs.player.y, dx: -1, dy: 0, turnT: 9999, walk: 0, kind: 'blocker' })
                        }
                    } },
                    { label: 'CARAPACE A GLOOM', run: () => {
                        // slice 3's test seat: seal the nearest GLOOM in a
                        // shell (uncracked), or carapace a fresh one at his
                        // shoulder — the crack law's bench in the live room
                        if (!gs) return
                        let best = null, bd = Infinity
                        for (const e of gs.horde) {
                            const d = Math.hypot(e.x - gs.player.x, e.y - gs.player.y)
                            if (d < bd) { bd = d; best = e }
                        }
                        if (best) {
                            best.kind = 'carapace'
                            best.cracked = false
                        } else {
                            gs.horde.push({ x: gs.player.x + 40, y: gs.player.y, dx: -1, dy: 0, turnT: 9999, walk: 0, kind: 'carapace', cracked: false })
                        }
                    } },
                    { label: 'BLINK A GLOOM', run: () => {
                        // slice 4's test seat: tag the nearest GLOOM as a
                        // teleporter (fuse cadence shortened so the blink is
                        // on screen in seconds), or blink a fresh one at his
                        // shoulder — the ring law's bench in the live room
                        if (!gs) return
                        let best = null, bd = Infinity
                        for (const e of gs.horde) {
                            const d = Math.hypot(e.x - gs.player.x, e.y - gs.player.y)
                            if (d < bd) { bd = d; best = e }
                        }
                        if (best) {
                            best.kind = 'teleporter'
                            best.tg = 0
                            best.blinkT = 30
                        } else {
                            gs.horde.push({ x: gs.player.x + 40, y: gs.player.y, dx: 1, dy: 0, turnT: 9999, walk: 0, kind: 'teleporter', tg: 0, blinkT: 30 })
                        }
                    } },
                    { label: 'THE KIN IS LOST', run: () => { if (gs && gs.kinList.length) { const kin = gs.kinList.shift(); gs.mult = 1; gs.lost += 1; gs.reentryT = 30; gs.events.push({ k: 'kinLost', x: kin.x, y: kin.y, by: 'debug' }) } } },
                    { label: 'CLEAR THE ROOM', run: () => { if (gs && gs.phase === 'play') { gs.phase = 'clear'; gs.phaseT = 40 } } },
                    { label: 'NEXT ROUND', run: () => { if (gs) { gs.round += 1; gs.horde.length = 0; gs.hordeMax = Math.min(1 + gs.round, 6) } } },
                    { label: 'LAST LIFE', run: cheatLastLife },
                    { label: 'GLOOM TAKES YOU', run: cheatHurt },
                ],
            })
            // the DEV hook QA bots read beside the contract
            window.__stfTest = {
                state: () => (gs ? {
                    tick: gs.tick, score: gs.score, round: gs.round, lives: gs.lives, mult: gs.mult,
                    phase: gs.phase, horde: gs.horde.length, hash: stateHash(gs),
                    rescued: gs.rescued, lost: gs.lost, quota: gs.rescuedRound,
                    x: +gs.player.x.toFixed(1), y: +gs.player.y.toFixed(1),
                    kin: gs.kinList.length ? { x: +gs.kinList[0].x.toFixed(1), y: +gs.kinList[0].y.toFixed(1), alive: true } : null,
                    kins: gs.kinList.map((k) => ({ x: +k.x.toFixed(1), y: +k.y.toFixed(1) })),
                    glooms: gs.horde.map((e) => ({ x: +e.x.toFixed(1), y: +e.y.toFixed(1), kind: e.kind || 'drifter', ...(e.kind === 'carapace' ? { cracked: !!e.cracked } : {}), ...(e.kind === 'teleporter' ? { tg: e.tg, blinkT: e.blinkT } : {}) })),
                } : null),
                hash: () => (gs ? stateHash(gs) : 0),
                step: (inp, n = 1) => { for (let i = 0; i < n && gs && !gs.end; i++) step(gs, inp || {}) ; return window.__stfTest.state() },
                reset: (seed) => startPlay(seed),
                lastLife: cheatLastLife,
                hurt: cheatHurt,
                // slice 2's test seat (DEV): a frozen BLOCKER plated in front of
                // the hero, facing him — the eat law's browser bench. The setup
                // rides the hook; the presses stay real keys in the driver.
                plateFront: () => {
                    if (!gs) return false
                    gs.horde.push({ x: gs.player.x + 34, y: gs.player.y, dx: -1, dy: 0, turnT: 999999, walk: 0, kind: 'blocker' })
                    gs.player.face.dx = 1; gs.player.face.dy = 0
                    return true
                },
                // slice 3's test seat (DEV): a CARAPACE sealed in front of the
                // hero, hanging STILL — the crack law's browser bench (first
                // bolt cracks, the next kills). The shell is omnidirectional:
                // its facing is not the law (the node pins cover every
                // direction), so the bench hangs it driftless — deterministic,
                // and the hero stays alive for the second bolt.
                carapaceFront: () => {
                    if (!gs) return false
                    gs.horde.push({ x: gs.player.x + 34, y: gs.player.y, dx: 0, dy: 0, turnT: 999999, walk: 0, kind: 'carapace', cracked: false })
                    gs.player.face.dx = 1; gs.player.face.dy = 0
                    return true
                },
                // slice 4's test seat (DEV): a TELEPORTER fused in front of the
                // hero at `dist` px — the ring law's browser bench. The fuse is
                // lit now (tg = the full wind-up): fire and the bolt DEFUSES it
                // (the kill lands, the ring never does); hold still and the
                // ring lands — inside blastR it costs a life, outside it is a
                // lesson. Deterministic like the other benches: the setup rides
                // the hook, the presses stay real keys in the driver.
                teleFront: (dist = 34) => {
                    if (!gs) return false
                    const d = Math.max(12, dist || 34)   // never inside the contact radius — the ring is the law, not the touch
                    gs.horde.push({ x: gs.player.x + d, y: gs.player.y, dx: 0, dy: 0, turnT: 999999, walk: 0, kind: 'teleporter', tg: CFG.telegraphTicks, blinkT: CFG.blinkBase })
                    gs.player.face.dx = 1; gs.player.face.dy = 0
                    return true
                },
            }
        }

        exposeGame({
            id: 'save-the-families',
            method: 'stick',
            buttons: ['up', 'down', 'left', 'right', 'a'],
            reads: ['up', 'down', 'left', 'right', 'a', 'x', 'y', 'ax', 'ay', 'aimUp', 'aimDown', 'aimLeft', 'aimRight'],
            reset: (seed) => startPlay(seed >>> 0 || 1),
            tick: (pad) => {
                if (!gs) return
                if (gs.end) { gs.tick += 1; return }
                step(gs, padToInp(pad || {}))
                consumeEvents(gs.events, fx)   // juice rides; sounds belong to the loop
                stepFx(fx)
                if (gs.end && screenRef.current === 'play') endGame()
            },
            state: () => ({
                tick: gs ? gs.tick : 0, score: gs ? gs.score : 0, done: gs ? !!gs.end : false,
                seed: gs ? gs.seed : 0, round: gs ? gs.round : 0, lives: gs ? gs.lives : 0,
                mult: gs ? gs.mult : 0, rescued: gs ? gs.rescued : 0, lost: gs ? gs.lost : 0,
                phase: gs ? gs.phase : '-', horde: gs ? gs.horde.length : 0,
                kinAlive: !!(gs && gs.kinList.length),
                hash: gs ? stateHash(gs) : 0,
            }),
            canvas: () => canvas,
            // snapshot/restore omitted on purpose (#391): gs.rng is state JSON can copy,
            // but the contract's reset(seed) rebuilds the room exactly — one door in.
        })

        return () => {
            unexposeFeedbackState()
            if (import.meta.env.DEV) {
                if (window.__stfTest) delete window.__stfTest
                unmountDbg()
                unexposeGame()
            }
            window.removeEventListener('keydown', onDown)
            window.removeEventListener('keyup', onUp)
            window.removeEventListener('pointerdown', onWindowPointer)
            window.removeEventListener('resize', resize)
            cancelAnimationFrame(raf)
            canvas.remove()
        }
    }, [])

    const play = screen === 'play'

    return (
        <div className="fixed inset-0 bg-black flex items-center justify-center overflow-hidden select-none" style={{ touchAction: 'none', left: 'var(--rail-w, 0px)', right: 'var(--rail-w, 0px)' }}>
            <div ref={stageRef} className="absolute inset-0 flex items-center justify-center" />

            {screen === 'attract' && !rotHint && (
                <div className="absolute inset-0 bg-black/45 flex flex-col items-center justify-center text-center px-6 pointer-events-none">
                    <h1 className="text-4xl font-black mb-2" style={{ color: '#ffd23e', textShadow: '3px 0 0 #7a2f4a, -3px 0 0 #2f3a5c, 0 10px 24px #000' }}>SAVE THE FAMILIES</h1>
                    <div className="font-mono mb-6" style={{ fontSize: 10, letterSpacing: '.4em', color: 'rgba(255,255,255,.55)' }}>ONE ROOM · TWO VERBS · THE FAMILY IS THE HARD PART</div>
                    <AttractMessage className="mb-6 text-amber-100/80" messages={MESSAGES} />
                    <p className="text-lg font-mono font-bold animate-pulse text-yellow-300">PRESS ANY KEY · TAP TO TAKE THE ROOM</p>
                    <span className="block mt-4 text-amber-200/70 font-mono font-bold tracking-wider">WASD MOVE · IJKL / ARROWS FIRE · SPACE FACES</span>
                    <span className="block mt-1 text-white/40 font-mono tracking-wider" style={{ fontSize: 10 }}>ON A PHONE: THE STICK MOVES · ✕ FIRES WHERE YOU LOOK</span>
                </div>
            )}

            {screen === 'over' && end && (
                <div className="absolute inset-0 bg-black/70 flex flex-col items-center justify-center text-amber-50 font-mono px-6 text-center">
                    <h2 className="text-4xl font-black mb-2 text-red-400">THE HOUSE FELL SILENT</h2>
                    <p className="text-lg mb-1">SCORE {end.score} · ROUND {end.round}</p>
                    <p className="text-sm text-amber-200/80 mb-4">{end.rescued} famil{end.rescued === 1 ? 'y' : 'ies'} saved — the GLOOM keeps the rest</p>
                    <p className="animate-pulse font-bold">PRESS ANY KEY · TAP FOR THE MARQUEE</p>
                </div>
            )}

            {paused && <PauseOverlay game={GAMES.find(g => g.label === LABEL)} onResume={handleResume} />}
            <VirtualControls visible={play && !paused} />
        </div>
    )
}