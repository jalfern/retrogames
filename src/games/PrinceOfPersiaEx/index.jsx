import React, { useEffect, useRef } from 'react'
import { audioController, MUSIC } from '../../utils/AudioController'
import PauseOverlay from '../../components/PauseOverlay'
import VirtualControls from '../../components/VirtualControls'
import { GAMES } from '../../config/games'
import { mountDbg } from '../../utils/DebugKit'
import { exposeGame, unexposeGame, contractHoldsLoop, exposeFeedbackState, unexposeFeedbackState } from '../../utils/gameContract'
import { makeGame, step, cloneGame, clockText, stateHash, CFG } from './sim.js'
import { LEVEL_COUNT } from './levels.js'
import { makeAnim, stepAnim, makeGuardAnim, stepGuardAnim } from './anim.js'
import { makeDemo, demoInput } from './planner.js'
import { drawScene, VW, VH, fitAttractFont } from './art.js'
import { trackFor, stepFor, duelHold, DUEL_DUCK } from './music.js'
import WatchButton, { WatchToast, AttractWatchButton } from '../../components/WatchButton'
import { isWatchKey, isTakeoverKey, playWatchStart, playWatchStop, WATCH_ATTRACT_HINT } from '../../utils/watch'

const LITE = typeof window !== 'undefined' && /[?&]lite=/.test(window.location.search)

// stage 5 slice 1: the court count in words — the attract tagline and the
// finale card read the run's length from the registry, never a guess
const COURT_WORDS = ['ZERO', 'ONE', 'TWO', 'THREE', 'FOUR', 'FIVE', 'SIX', 'SEVEN',
    'EIGHT', 'NINE', 'TEN', 'ELEVEN', 'TWELVE', 'THIRTEEN', 'FOURTEEN', 'FIFTEEN', 'SIXTEEN']

const ATTRACT_MSGS = [
    'PRINCE OF PERSIA EX',
    `${COURT_WORDS[LEVEL_COUNT]} COURTS — ONE HOUR, NO LIVES`,
    'THE LEDGE IS CAUGHT AS YOU FALL — ↑ CLIMBS OVER',
    'FALLS ARE MEASURED IN FLOORS: TWO HURTS, THREE KILLS',
    'THE FLOOR HOLES ARE BOTTOMLESS — THE SPIKES DO NOT BLUFF',
    'THE GUARD WINDS UP BEFORE HE STRIKES — ↑ BLOCKS, X STRIKES BACK',
    'WALK INTO THE GLASS — THE FAR SIDE TAKES YOU, ONCE PER COURT',
    'IN THE LAIR YOUR SHADOW RE-ENACTS YOU — STOP MOVING AND IT CATCHES UP',
    'THE MOUSE HOLDS THE BUTTON — THE DOOR ANSWERS THE HOLDING, NOT THE STEP',
    "THE CHOMPER'S JAWS SNAP ON A SCHEDULE — CROSS ON THE UP WINDOW",
    'A PLANK THAT WOBBLES UNDER YOU WILL OPEN — KEEP WALKING',
    'THE MOUSE NEVER LEAVES THE DROP-BUTTON — THE DOOR WAITS ON IT',
    'THE VIZIER STANDS BETWEEN YOU AND THE LAST DOOR — HIS FALL OPENS IT',
    'PRESS ANY KEY TO START',
]

const DEATH_WHY = {
    fall: 'A BAD LANDING',
    time: 'THE SANDS RUN OUT',
    void: 'THE SHAFT IS BOTTOMLESS',
    spike: 'IMPALED ON THE SPIKES',
    guard: 'CUT DOWN AT THE POST',
    poison: 'THE BLUE FLASK WAS POISON',   // stage 3 slice 1 of #7243
    shadow: 'CAUGHT BY YOUR OWN SHADOW',   // stage 4 slice 2 of #7243
    chomper: 'THE JAWS CAME DOWN',   // stage 4 slice 3 of #7243
}

const PrinceOfPersiaExGame = () => {
    const canvasRef = useRef(null)
    const containerRef = useRef(null)
    const [paused, setPaused] = React.useState(false)
    const pausedRef = useRef(false)
    const [watching, setWatching] = React.useState(false) // #1637 WATCH: the planner drives the court
    const watchingRef = useRef(false)
    // #1656: the closure's `attract` mirrored into state so the JSX chrome
    // (attract ▶ WATCH) can scope itself to the attract screen
    const [attractUi, setAttractUi] = React.useState(true)
    // #1624 WATCH: a tap on the attract ▶ WATCH banks a pending seat that
    // startAttract seats — one tap starts the run AND watches the proven route
    const pendingWatchRef = useRef(false)

    const handleResume = () => {
        setPaused(false)
        pausedRef.current = false
        canvasRef.current?.focus()
    }

    useEffect(() => {
        const canvas = canvasRef.current
        const ctx = canvas.getContext('2d')

        let g = makeGame(0)
        let anim = makeAnim()
        // stage 3 slice 2: the room-flip slam — {t, from, to} while the slab
        // pair closes and re-opens over the camera cut (12 ticks, cut at 6
        // under full cover); null between flips
        let slam = null
        // #8396: the pool's splash — {t, x, fall} for 24 ticks after the
        // catch arms it (the slam timer's shape); null between splashes
        let splash = null
        // stage 2b: one animation controller per guard, indexed like g.guards —
        // rebuilt only when the guard count changes (a restart within a court
        // keeps the controller; the pose blends from whatever it was doing)
        let guardAnims = []
        const syncGuardAnims = () => {
            while (guardAnims.length < g.guards.length) guardAnims.push(makeGuardAnim())
            if (guardAnims.length > g.guards.length) guardAnims.length = g.guards.length
        }
        const demo = makeDemo()
        // #7243: the sim is authored — no randomness reaches state(), so the
        // feedback state carries no seed (the same argument PoP #1473 makes)
        exposeFeedbackState(() => ({ tick: g.tick, score: g.status === 'won' ? 1 : 0, done: g.status === 'won' || g.status === 'lost' }))
        let attract = true
        let attractT = 0
        let endAttract = 0
        let endSeen = false
        // the end card confirms on a FRESH press (see handleKeyDown): a key
        // held through the win — auto-repeat keeps firing keydown — must not
        // insta-restart the run under the player's foot
        let endKey = false
        // the contract's seed rides through reset() and into state() — the
        // stage-1 sim is authored (nothing consumes it yet), but the recorder
        // and the determinism pins read it like every other title (#377)
        let contractSeed = 0
        const keys = { left: false, right: false, up: false, down: false, jump: false, strike: false }

        const readInputs = () => ({ ...keys })

        const startAttract = () => {
            attract = false
            setAttractUi(false)
            g = makeGame(0)
            anim = makeAnim()
            Object.assign(demo, makeDemo())
            Object.keys(keys).forEach((k) => { keys[k] = false })
            // one tap still starts the run AND watches the proven route
            if (pendingWatchRef.current) { pendingWatchRef.current = false; watchingRef.current = true; setWatching(true); playWatchStart() }
            audioController.playTone(660, 0.08, 'square', 0.12)
            // #7573: no bed here — music() seats the first court's bed on the
            // next tick (the run is no longer on the attract, so it wants one)
        }

        const restart = () => {
            g = makeGame(0)
            anim = makeAnim()
            Object.assign(demo, makeDemo())
            slam = null
            endSeen = false
            endKey = false
        }

        const handleKeyDown = (e) => {
            if (e.key === '?' || (e.shiftKey && e.key === '/')) {
                const next = !pausedRef.current
                pausedRef.current = next
                setPaused(next)
                return
            }
            if (pausedRef.current) return
            if (isWatchKey(e)) {
                if (attract) { pendingWatchRef.current = true; startAttract(); return }
                // Y seats a LIVE run only — on the end card there is no route
                // left to watch, and a press must not re-seat a finished court
                if (g.status !== 'play') return
                watchingRef.current = !watchingRef.current
                setWatching(watchingRef.current)
                if (watchingRef.current) { Object.assign(demo, makeDemo()); playWatchStart() } else playWatchStop()
                return
            }
            if (watchingRef.current && isTakeoverKey(e)) { watchingRef.current = false; setWatching(false); playWatchStop() }
            if (attract) startAttract()
            // a FRESH press of a verb (not an auto-repeat of a held key) after
            // the end card confirms the restart; the held state is read before
            // the assignment below flips it
            const fresh = (e.code === 'Space' && !keys.jump) || (e.code === 'ArrowLeft' && !keys.left) || (e.code === 'ArrowRight' && !keys.right)
            if (fresh && endSeen) endKey = true
            if (e.code === 'Space') { keys.jump = true; e.preventDefault() }
            if (e.code === 'ArrowLeft') { keys.left = true; e.preventDefault() }
            if (e.code === 'ArrowRight') { keys.right = true; e.preventDefault() }
            if (e.code === 'ArrowUp') { keys.up = true; e.preventDefault() }
            if (e.code === 'ArrowDown') { keys.down = true; e.preventDefault() }
            // the second verb: X on the keyboard, ⚔ on the pad (VirtualControls
            // dispatches the same code); strike is edge-triggered in the sim
            if (e.code === 'KeyX') { keys.strike = true; e.preventDefault() }
            if (!attract && e.code === 'KeyR' && (g.status === 'won' || g.status === 'lost')) restart()
        }
        const handleKeyUp = (e) => {
            if (e.code === 'Space') keys.jump = false
            if (e.code === 'ArrowLeft') keys.left = false
            if (e.code === 'ArrowRight') keys.right = false
            if (e.code === 'ArrowUp') keys.up = false
            if (e.code === 'ArrowDown') keys.down = false
            if (e.code === 'KeyX') keys.strike = false
        }

        // #7595 held duel duck: the bus lays back while a sword exchange runs
        // and glides back once the steel is quiet. setMusicLevel holds the
        // fraction; the layback is ONE per exchange, not a per-clash pump (the
        // law is duelHold, pinned by popexcheck; never armed on the attract).
        let duelUntil = 0
        let duelDucked = false
        const applyDuel = () => {
            const duck = duelUntil > 0
            if (duck === duelDucked) return
            duelDucked = duck
            audioController.setMusicLevel(duck ? DUEL_DUCK : 1)
        }

        // ---- audio off sim events (ART.md: a sound on every action) --------
        const sfx = (before) => {
            const events = g.events.slice(before)
            for (const ev of events) {
                if (ev.type === 'jump') audioController.playSweep(220, 520, 0.14, 'square', 0.09)
                else if (ev.type === 'land') audioController.playNoise(0.05 + Math.min(0.08, ev.fall * 0.02), 0.05)
                else if (ev.type === 'splash') { audioController.playNoise(0.16, 0.15); audioController.playSweep(620, 110, 0.24, 'sine', 0.09) }
                // #13211: the pool's second law — the soft plop as the stroke
                // takes the body (skipped when the same tick already splashed:
                // the catch has spoken), and the wet pull as the rim's
                // climb-out hooks in
                else if (ev.type === 'swim' && !events.some((e) => e.type === 'splash')) { audioController.playNoise(0.07, 0.09); audioController.playSweep(380, 190, 0.14, 'sine', 0.055) }
                else if (ev.type === 'climbout') { audioController.playNoise(0.05, 0.08); audioController.playSweep(280, 430, 0.12, 'triangle', 0.05) }
                else if (ev.type === 'grab') audioController.playTone(340, 0.06, 'square', 0.08)
                else if (ev.type === 'climb') audioController.playSweep(300, 460, 0.12, 'triangle', 0.07)
                else if (ev.type === 'drop') audioController.playSweep(400, 220, 0.1, 'triangle', 0.06)
                // the flasks (stage 3 slice 1 of #7243): a glug for every drink,
                // then the verdict — a bright note for red, a rising pair for
                // the big flask, a sickly fall for the blue one, and (stage 6
                // of #8201) a sinking sine for the violet one — the world turns
                // over under it
                else if (ev.type === 'flask') {
                    audioController.playSweep(150, 210, 0.07, 'triangle', 0.08)
                    if (ev.kind === '+') { audioController.playTone(660, 0.09, 'square', 0.09); audioController.playSweep(660, 1180, 0.24, 'triangle', 0.08) }
                    else if (ev.kind === 'b') audioController.playSweep(320, 70, 0.36, 'sawtooth', 0.11)
                    else if (ev.kind === 'u') audioController.playSweep(660, 110, 0.5, 'sine', 0.1)
                    else audioController.playTone(784, 0.11, 'square', 0.09)
                }
                else if (ev.type === 'hurt') audioController.playSweep(300, 120, 0.22, 'sawtooth', 0.12)
                // the room flip (stage 3 slice 2): stone grinding shut, the
                // court turning over behind the slab
                else if (ev.type === 'room') { audioController.playNoise(0.28, 0.12); audioController.playSweep(300, 70, 0.3, 'sawtooth', 0.08) }
                // the mirror image (stage 3 slice 3): the glass takes him —
                // a shimmering rise and a high silver note
                else if (ev.type === 'mirror') { audioController.playSweep(660, 1320, 0.16, 'sine', 0.09); audioController.playTone(1980, 0.12, 'sine', 0.055) }
                // the shadow's lair (stage 4 slice 2): the phantom glug —
                // quieter than the prince's own drink — the shadow's fall,
                // and the merge: a low fold that rises into one soft note
                else if (ev.type === 'shadowDrink') audioController.playSweep(110, 150, 0.06, 'triangle', 0.035)
                else if (ev.type === 'shadowDown') audioController.playSweep(200, 60, 0.3, 'sawtooth', 0.06)
                else if (ev.type === 'merge') { audioController.playSweep(110, 220, 0.5, 'triangle', 0.1); audioController.playTone(660, 0.22, 'sine', 0.05) }
                // stage 4 slice 3: the mouse's squeak (the rebuild's, kept
                // small), the chomper's warn whine up and its snap — the
                // rebuild's three voices — and the gate answering / falling back
                else if (ev.type === 'mouse') { audioController.playTone(980, 0.05, 'square', 0.08); audioController.playNoise(0.025, 0.05) }
                else if (ev.type === 'chompWarn') audioController.playSweep(220, 880, 0.34, 'sawtooth', 0.045)
                else if (ev.type === 'chomp') { audioController.playNoise(0.06, 0.26); audioController.playTone(170, 0.07, 'square', 0.2); audioController.playSweep(240, 60, 0.42, 'sawtooth', 0.15) }
                else if (ev.type === 'gate') { audioController.playNoise(0.18, 0.09); audioController.playSweep(90, 180, 0.4, 'triangle', 0.09) }
                else if (ev.type === 'gateShut') { audioController.playSweep(180, 70, 0.3, 'triangle', 0.06); audioController.playNoise(0.1, 0.07) }
                // stage 4 slice 4: the escort's step-out (a low call — the
                // second guard takes up the watch), the plank's wobble and
                // its break, and the drop-button's slam (no retreat: the
                // voice ends where the gate ends)
                else if (ev.type === 'guardEscort') audioController.playTone(140, 0.07, 'square', 0.055)
                else if (ev.type === 'trapWarn') audioController.playSweep(85, 130, 0.16, 'triangle', 0.05)
                else if (ev.type === 'trapDrop') { audioController.playNoise(0.14, 0.2); audioController.playSweep(190, 55, 0.36, 'sawtooth', 0.12) }
                else if (ev.type === 'gateSlam') { audioController.playNoise(0.2, 0.13); audioController.playSweep(130, 40, 0.32, 'sawtooth', 0.13) }
                // the duel (stage 2b): the guard's growl, his wind-up's rising
                // tension, the parry's clang, steel on steel, and the fall
                else if (ev.type === 'guardAlert') audioController.playTone(170, 0.1, 'square', 0.09)
                else if (ev.type === 'guardWind') audioController.playSweep(220, 430, 0.32, 'sawtooth', 0.055)
                else if (ev.type === 'parry') { audioController.playTone(1250, 0.07, 'square', 0.1); audioController.playNoise(0.05, 0.09) }
                else if (ev.type === 'strike') audioController.playSweep(520, 210, 0.09, 'triangle', 0.07)
                else if (ev.type === 'guardHit') { audioController.playTone(150, 0.08, 'square', 0.1); audioController.playNoise(0.04, 0.07) }
                else if (ev.type === 'guardDown') audioController.playSweep(320, 70, 0.42, 'sawtooth', 0.1)
                // #8189: the fury hits at three hearts — a falling saw growl under a hiss
                else if (ev.type === 'jaffarPhase2') {
                    audioController.playSweep(150, 46, 0.5, 'sawtooth', 0.12)
                    audioController.playNoise(0.16, 0.07)
                }
                else if (ev.type === 'die') audioController.playDeath()
                else if (ev.type === 'win') audioController.playFanfare()
                else if (ev.type === 'clear') audioController.playTone(880, 0.12, 'square', 0.1)
                // #7595: a clash cue engages/extends the held layback — the bed
                // ducks once for the exchange, not per clash (the law is
                // duelHold, pinned by popexcheck; never on the attract)
                if (!attract) duelUntil = duelHold(duelUntil, g.tick, ev.type)
            }
        }

        // torch ambience: a thin crackle, denser under a flame (tick arithmetic
        // keeps replays honest — the same trick PoP's ambience uses)
        const ambience = () => {
            if (attract || g.status !== 'play' || g.tick % 18 !== 0) return
            const beat = g.tick / 18
            if (beat % 7 < 3) audioController.playNoise(0.018 + ((g.tick * 13) % 5) * 0.004, 0.026)
        }

        // the bed under the hour (#7573): silence on the attract and on the
        // death / end cards; the dungeon drip under every court but the last,
        // the throne room under the last; the hour's anxiety is tempo
        // (stepFor). State-keyed like the brother's — a death reload finds the
        // bed wanting again and restarts it; an end card drops it to silence.
        let musicTrack = null
        const music = () => {
            const wanted = attract ? null : trackFor(g)
            if (wanted) audioController.setMusicStep(stepFor(g.clock, MUSIC[wanted].step))
            if (wanted === musicTrack) return
            musicTrack = wanted
            if (wanted) audioController.startMusic(wanted)
            else audioController.stopMusic()
        }

        const resize = () => {
            if (!containerRef.current) return
            const { width, height } = containerRef.current.getBoundingClientRect()
            const dpr = window.devicePixelRatio || 1
            canvas.width = Math.round(width * dpr)
            canvas.height = Math.round(height * dpr)
            canvas.style.width = `${width}px`
            canvas.style.height = `${height}px`
            ctx.setTransform(dpr * (width / VW), 0, 0, dpr * (height / VH), 0, 0)
        }

        const update = () => {
            const before = g.events.length
            if (attract) {
                attractT++
                step(g, demoInput(demo, g))
                if (g.status === 'won' || g.status === 'lost') {
                    endAttract++
                    if (endAttract > 130 || attractT > 60 * 60 * 3) { g = makeGame(0); anim = makeAnim(); Object.assign(demo, makeDemo()); attractT = 0; endAttract = 0; slam = null; splash = null }
                } else endAttract = 0
            } else {
                if ((g.status === 'won' || g.status === 'lost') && !endSeen) endSeen = true
                if (endSeen && endKey) { endKey = false; restart() }
                step(g, watchingRef.current ? demoInput(demo, g) : readInputs())
                if (watchingRef.current && (g.status === 'won' || g.status === 'lost')) { watchingRef.current = false; setWatching(false); playWatchStop() }
            }
            stepAnim(anim, g)
            syncGuardAnims()
            for (let i = 0; i < g.guards.length; i++) stepGuardAnim(guardAnims[i], g.guards[i])
            sfx(before)
            // #7595: the held layback expires on the world clock even with no
            // new cues (and never arms on the attract screen; a reset clock
            // releases any stale hold — a fresh hour starts unducked)
            if (!attract) { duelUntil = duelHold(duelUntil, g.tick, null); applyDuel() }
            ambience()
            music()
            // stage 3 slice 2: arm the slam on the room event (the events
            // sliced from `before` are this tick's), tick it down; the cut
            // happens at t=6 under the slab's full cover (art.js)
            const evs = g.events.slice(before)
            const roomEv = evs.find((ev) => ev.type === 'room')
            if (roomEv) slam = { t: 0, from: roomEv.from, to: roomEv.room }
            else if (slam && ++slam.t > 12) slam = null
            // #8396: arm the splash on the pool's catch (the fall law's third
            // honest landing), tick it down — the droplets and the ring ride
            // the surface for 24 ticks (art.js)
            const splashEv = evs.find((ev) => ev.type === 'splash')
            if (splashEv) splash = { t: 0, x: g.p.x, fall: splashEv.fall }
            else if (splash && ++splash.t > 24) splash = null
        }

        const draw = () => {
            ctx.clearRect(0, 0, VW, VH)
            drawScene(ctx, g, anim, { attract, lite: LITE, guardAnims, slam, splash })
            ctx.textAlign = 'center'
            if (attract) {
                const msg = ATTRACT_MSGS[Math.floor(attractT / 150) % ATTRACT_MSGS.length]
                // one message at a time on a centred band — never over the HUD,
                // never touching the reserved corners, never a curtain
                const bandTop = 96
                const bandH = 58
                const bw = VW * 0.72
                ctx.fillStyle = 'rgba(6,6,14,0.82)'
                ctx.fillRect(VW / 2 - bw / 2, bandTop, bw, bandH)
                ctx.strokeStyle = 'rgba(232,208,96,0.5)'
                ctx.lineWidth = 1
                ctx.strokeRect(VW / 2 - bw / 2 + 0.5, bandTop + 0.5, bw - 1, bandH - 1)
                ctx.font = `bold ${fitAttractFont(msg, bw - 28, 20, 10)}px monospace`
                ctx.fillStyle = '#e8d060'
                ctx.fillText(msg, VW / 2, bandTop + 26)
                ctx.font = '10px monospace'
                ctx.fillStyle = '#8a8ab0'
                ctx.fillText('THE COURT DEMONSTRATES ITSELF', VW / 2, bandTop + 44)
            } else if (g.status === 'dying') {
                ctx.font = 'bold 20px monospace'
                ctx.fillStyle = '#e04040'
                ctx.fillText(DEATH_WHY[g.p.deathReason] || 'YOU PERISH', VW / 2, VH / 2 - 20)
                ctx.font = '11px monospace'
                ctx.fillStyle = '#8a8ab0'
                ctx.fillText('THE HOUR KEEPS RUNNING', VW / 2, VH / 2 + 4)
            } else if (g.status === 'won') {
                ctx.fillStyle = 'rgba(0,0,0,0.6)'
                ctx.fillRect(VW / 2 - 260, VH / 2 - 62, 520, 124)
                ctx.font = 'bold 24px monospace'
                ctx.fillStyle = '#e8d060'
                // stage 5 slice 1: the finale names the fall — the door
                // answered only the vizier's death, so the card says it
                ctx.fillText('JAFFAR HAS FALLEN', VW / 2, VH / 2 - 30)
                ctx.font = 'bold 13px monospace'
                ctx.fillStyle = '#ffffff'
                ctx.fillText(`ALL ${COURT_WORDS[LEVEL_COUNT]} COURTS ARE CLEARED`, VW / 2, VH / 2 - 8)
                ctx.fillText(`TIME LEFT ${clockText(g)}`, VW / 2, VH / 2 + 12)
                ctx.font = '11px monospace'
                ctx.fillStyle = '#8a8ab0'
                ctx.fillText('PRESS R OR TAP TO RUN AGAIN', VW / 2, VH / 2 + 36)
            } else if (g.status === 'lost') {
                ctx.fillStyle = 'rgba(0,0,0,0.6)'
                ctx.fillRect(VW / 2 - 220, VH / 2 - 44, 440, 88)
                ctx.font = 'bold 22px monospace'
                ctx.fillStyle = '#e04040'
                ctx.fillText('THE SANDS RUN OUT', VW / 2, VH / 2 - 8)
                ctx.font = '11px monospace'
                ctx.fillStyle = '#8a8ab0'
                ctx.fillText('PRESS R OR TAP TO TRY AGAIN', VW / 2, VH / 2 + 20)
            }
        }

        // ---- the DEV contract + QA hooks ------------------------------------
        if (import.meta.env.DEV) {
            exposeGame({
                id: 'prince-of-persia-ex',
                buttons: ['up', 'down', 'left', 'right', 'a', 'strike'],
                reset: (seed) => {
                    attract = false
                    setAttractUi(false)
                    contractSeed = (seed >>> 0) || 0
                    g = makeGame(0)
                    anim = makeAnim()
                    guardAnims = []
                    Object.assign(demo, makeDemo())
                    endSeen = false
                    endKey = false
                    return contractState()
                },
                tick: (pad) => {
                    step(g, { left: !!pad.left, right: !!pad.right, up: !!pad.up, down: !!pad.down, jump: !!pad.a, strike: !!pad.strike })
                    stepAnim(anim, g)
                    syncGuardAnims()
                    for (let i = 0; i < g.guards.length; i++) stepGuardAnim(guardAnims[i], g.guards[i])
                },
                state: contractState,
                canvas: () => canvas,
            })
            window.__popexTest = {
                probe: () => ({
                    attract, status: g.status, level: g.levelIndex,
                    x: g.p.x, y: g.p.y, vx: g.p.vx, vy: g.p.vy,
                    hp: g.p.hp, state: g.p.state, onGround: g.p.onGround,
                    hang: g.p.state === 'hang', clock: g.clock,
                    events: g.events.length, clip: anim.clip,
                    deathReason: g.p.deathReason,
                    // stage 4 slice 2: the lair's shadow for the browser driver
                    // (the visual harness freezes the frame on the merge beat)
                    merged: g.merged,
                    shadowX: g.shadow ? +g.shadow.x.toFixed(1) : null,
                    // stage 4 slice 3: the button court's gate and the mouse for
                    // the browser driver (the door answers the holding)
                    gate: +g.gateOpen.toFixed(2),
                    mouse: g.mouse ? { held: g.mouse.onButton, x: +g.mouse.x.toFixed(1) } : null,
                    // stage 3 slice 2: the room the camera is locked to
                    room: g.room,
                    // #7573: the bed the moment wants (null = silence) — the
                    // same read the brother's probe carries
                    music: trackFor(g),
                    // stage 2b: the duel's visible state for the browser driver
                    strikeT: g.p.strikeT, block: g.p.block,
                    // stage 6 of #8201: the upside-down's turn, ticks left — the
                    // browser driver watches the court turn over at the Guard Post
                    flip: g.p.flip,
                    guards: g.guards.map((gd) => ({ state: gd.state, hp: gd.hp, dead: gd.dead, x: +gd.x.toFixed(1), windT: gd.windT })),
                }),
                hash: () => stateHash(g),
                goto: (i) => { attract = false; setAttractUi(false); g = makeGame(i); anim = makeAnim(); guardAnims = [] },
                watching: () => watchingRef.current,
                // stage a fatal fall — the browser driver's death/restart pin
                // (five floors over solid ground; the sim does the rest)
                plunge: () => {
                    g.p.x = 10 * CFG.TILE + CFG.TILE / 2
                    g.p.y = 4 * CFG.TILE
                    g.p.vx = 0
                    g.p.vy = 2
                    g.p.onGround = false
                    g.p.state = 'fall'
                    g.p.fallFrom = 4 * CFG.TILE
                },
                // #8262: stage the shaft repro — a fall down the Night Court's
                // col-18 shaft with the prince pressing the ledge's east face
                // (the issue's own staging; the sim does the rest — the browser
                // driver watches the landing: no hang, the step catches him)
                shaft: () => {
                    g.p.x = 18 * CFG.TILE + 10
                    g.p.y = 300
                    g.p.vx = 0
                    g.p.vy = 2
                    g.p.onGround = false
                    g.p.state = 'fall'
                    g.p.facing = -1
                    g.p.fallFrom = 300
                },
                // #8387: stage the thin-lip repro — a fall past the Night
                // Court's floating lip (row 7 col 11, open air under it) with
                // the prince pressing its west face (the audit's own staging;
                // the sim does the rest — the browser driver watches the catch
                // and the real-key climb-over onto the lip)
                lip: () => {
                    g.p.x = 11 * CFG.TILE - 14
                    g.p.y = 200
                    g.p.vx = 0
                    g.p.vy = 2
                    g.p.onGround = false
                    g.p.state = 'fall'
                    g.p.facing = 1
                    g.p.fallFrom = 200
                },
                // #8396: stage the pool repro — a three-floor fall over the
                // Night Court's pool (row 8 cols 30-32, bedrock under it);
                // the sim does the rest — the browser driver watches the
                // catch: splash, full health, the prince standing at the pool
                // bottom, and a real jump leaving it as floor, not fall
                pool: () => {
                    g.p.x = 31 * CFG.TILE + CFG.TILE / 2
                    g.p.y = 6 * CFG.TILE
                    g.p.vx = 0
                    g.p.vy = 2
                    g.p.onGround = false
                    g.p.state = 'fall'
                    g.p.facing = 1
                    g.p.fallFrom = 6 * CFG.TILE
                },
                // stage the guard duel — the prince stands a stride from the
                // post's guard (same staging the audit's scripted-duel pin uses)
                duel: () => {
                    const gd = g.guards[0]
                    if (!gd) return
                    g.p.x = gd.x - 30
                    g.p.y = gd.y
                    g.p.vx = 0
                    g.p.vy = 0
                    g.p.onGround = true
                    g.p.state = 'idle'
                    g.p.facing = 1
                },
                // #8391: stage the prince on the walk row at a column — the
                // driver's clear-path and flask walks answer the relay of
                // three (the duelist, the promoted escort, the standoff) by
                // standing him past the melee the issue sanctions, then the
                // real-key walk finishes the court or drinks the flask. The
                // floor y is the post's own: every guard stands on the
                // walk-row floor, so guards[0].y is a valid standing y even
                // after the duelist has fallen.
                stage: (col) => {
                    const gd = g.guards[0]
                    g.p.x = col * CFG.TILE + CFG.TILE / 2
                    g.p.y = gd ? gd.y : (g.H - 1) * CFG.TILE
                    g.p.vx = 0
                    g.p.vy = 0
                    g.p.onGround = true
                    g.p.state = 'idle'
                    g.p.facing = 1
                    g.p.hurtT = 0
                },
                // #8212: stage the fury — the vizier's phase flipped by hand
                // so the browser driver can photograph the room holding its
                // breath (the sim's own flip rides the cut at three hearts)
                fury: () => {
                    for (let i = 0; i < g.guards.length; i++) {
                        const gd = g.guards[i]
                        if (gd.boss) {
                            gd.phase2 = true
                            gd.hp = 3
                        }
                    }
                },
                // stage a spike contact — the hazard pin: stand the prince on
                // the first spike cell of the current court (the crown rule:
                // the tips touch the tile top, so there is no safe rim)
                spike: () => {
                    for (let i = 0; i < g.level.solid.length; i++) {
                        if (g.level.solid[i] !== 2) continue
                        const r = Math.floor(i / g.W)
                        const c = i % g.W
                        g.p.x = c * CFG.TILE + CFG.TILE / 2
                        g.p.y = r * CFG.TILE
                        g.p.vx = 0
                        g.p.vy = 0
                        g.p.onGround = true
                        g.p.state = 'idle'
                        return
                    }
                },
                // #8221: stage the climb-over — drop the prince along the Night
                // Court's west ledge face (cols 16-17, top row 7) at the "at
                // speed" catch (the body edge 4px inside the face). The sim
                // grabs on the first fall tick; the driver holds up to
                // photograph the tuck-and-swing onto the ledge.
                climb: () => {
                    g.p.x = 16 * CFG.TILE - 6
                    g.p.y = 300
                    g.p.vx = 0
                    g.p.vy = 2
                    g.p.onGround = false
                    g.p.state = 'fall'
                    g.p.facing = 1
                    g.p.fallFrom = 300
                },
            }
        }

        function contractState() {
            return {
                tick: g.tick,
                seed: contractSeed,
                hash: stateHash(g),
                score: g.status === 'won' ? 1 : 0,
                done: g.status === 'won' || g.status === 'lost',
                status: g.status,
                level: g.levelIndex,
                hp: g.p.hp,
                clock: g.clock,
                x: +g.p.x.toFixed(2),
                y: +g.p.y.toFixed(2),
                vx: +g.p.vx.toFixed(2),
                vy: +g.p.vy.toFixed(2),
                state: g.p.state,
                onGround: g.p.onGround,
                // stage 3 slice 2: the room the sim says the prince is in —
                // derived from p.x, so the determinism pins stay untouched
                room: g.room,
            }
        }

        const unmountDbg = mountDbg({
            title: 'PRINCE OF PERSIA EX',
            getState: () => [
                `status=${g.status} level=${g.levelIndex} hp=${g.p.hp}/${g.p.maxHP} clock=${clockText(g)} flip=${g.p.flip}`,
                `pos=${g.p.x.toFixed(1)},${g.p.y.toFixed(1)} vx=${g.p.vx.toFixed(2)} vy=${g.p.vy.toFixed(2)} state=${g.p.state}`,
                `hang=${g.p.state === 'hang' ? `${g.p.hangCol},${g.p.hangRow}` : '-'} clip=${anim.clip} facing=${g.p.facing}`,
                `events=${g.events.length} attract=${attract ? 'y' : 'n'}`,
            ],
            actions: [
                { label: 'skip court', run: () => { g.status = 'clear'; g.statusT = 60 } },
                { label: 'win', run: () => { g.status = 'won' } },
                {
                    // stage 5 slice 1: the vizier's fall for QA — the throne
                    // room's door answers only his death, and the harness
                    // needs a way to test the open door without the whole duel
                    label: 'vizier down',
                    run: () => {
                        for (const gd of g.guards) {
                            if (gd.boss && !gd.dead) {
                                gd.dead = true
                                gd.state = 'dead'
                                gd.hp = 0
                                g.events.push({ type: 'guardDown', boss: true })
                            }
                        }
                    },
                },
                { label: 'hurt', run: () => { g.p.hp = Math.max(1, g.p.hp - 1); g.p.hurtT = 26 } },
                {
                    label: 'prognosis',
                    run: () => {
                        const c = cloneGame(g)
                        const d2 = makeDemo()
                        let t = 0
                        while (c.status === 'play' && t < 60 * 60 * 2) { step(c, demoInput(d2, c)); t++ }
                        audioController.playTone(c.status === 'won' || c.status === 'clear' ? 880 : 110, 0.18, 'square', 0.1)
                    },
                },
            ],
        })

        let lastTime = 0
        let acc = 0
        const FIXED_DT = 1000 / 60
        let raf
        const loop = (ts) => {
            if (!lastTime) lastTime = ts
            const frame = Math.min(ts - lastTime, 100)
            lastTime = ts
            if (!pausedRef.current) {
                // the contract drive owns the clock while it steps (gameContract):
                // rAF paints, never simulates (#377)
                if (contractHoldsLoop()) acc = 0
                else {
                    acc += frame
                    let n = 0
                    while (acc >= FIXED_DT && n < 6) { update(); acc -= FIXED_DT; n++ }
                    if (n === 6) acc = 0
                }
                draw()
            }
            raf = requestAnimationFrame(loop)
        }

        resize()
        window.addEventListener('resize', resize)
        window.addEventListener('keydown', handleKeyDown)
        window.addEventListener('keyup', handleKeyUp)
        canvas.focus()
        raf = requestAnimationFrame(loop)

        return () => {
            cancelAnimationFrame(raf)
            window.removeEventListener('resize', resize)
            window.removeEventListener('keydown', handleKeyDown)
            window.removeEventListener('keyup', handleKeyUp)
            unexposeGame()
            unexposeFeedbackState()
            unmountDbg()
            audioController.stopMusic()
            delete window.__popexTest
        }
    }, [])

    return (
        <div className="fixed inset-0 bg-black flex items-center justify-center p-4" style={{ left: 'var(--rail-w, 0px)', right: 'var(--rail-w, 0px)' }}>
            {/* the board answers the shell's height, not only its width (#13211 scout r2):
                the width-driven 16:9 box under a hard max-w cap ran small in every wide
                window (960x540 at 1280x720 — three quarters of the frame, black dead space
                either side; half the width at 1920x1080) and overflowed the shell in
                landscape phone (812x457 inside a 390px viewport, 31px clipped top and
                bottom, the hourglass HUD row — the hour, the game's whole tension — almost
                wholly above the viewport edge). The house --shell-h cap (the TidyBot /
                PickRush #12007 family) ties the width to the shell height: landscape scales
                the board to the shell, wide desktops fill it, portrait keeps its width (the
                cap never binds there). */}
            <div ref={containerRef} className="relative w-full aspect-[16/9] border-2 border-neutral-800 rounded-lg overflow-hidden shadow-2xl shadow-neutral-900 bg-black" style={{ width: 'min(100%, calc((var(--shell-h) - 32px) * 16 / 9))' }}>
                <canvas ref={canvasRef} className="block w-full h-full outline-none" tabIndex={0} />
                {paused && <PauseOverlay game={GAMES.find((game) => game.label === 'PRINCE OF PERSIA EX')} onResume={handleResume} />}
                {/* #1624 WATCH — the proven route is the court's own brain; the
                    chip rides the flow so no % float can cross the copy (#4489) */}
                {attractUi && (
                    <div className="absolute inset-0 z-[70] flex items-end justify-center pb-24 pointer-events-none">
                        <div className="flex flex-col items-center rounded-xl border border-white/15 bg-black/60 px-4 py-2">
                            <span className="font-mono text-[10px] tracking-widest text-emerald-200/80">{WATCH_ATTRACT_HINT}</span>
                            {/* #4564 watch-in-flow — the attractUi band owns this chip */}
                            <AttractWatchButton className="mt-1" />
                        </div>
                    </div>
                )}
                {!attractUi && watching && <WatchToast className="absolute z-50" />}
                {/* the pill docks top-RIGHT, below the chrome column: #3950
                    parked it top-centre as the "free chrome column", but this
                    game's canvas FILLS its container — top-centre is not chrome,
                    it is the hourglass HUD row (hourglass + clock + court name,
                    centred in canvas space), and a pill there hid the hour for
                    the whole run on every viewport (scout round 1, #11529).
                    The HUD is centred and narrow in canvas units, so it shrinks
                    toward the middle as the canvas shrinks and the right edge
                    is sky at every width; the 4.75rem top rides under the
                    PAUSE/PADS column the way every docked pill does (#1637/#4048,
                    watchpillcheck's edge law). */}
                {!attractUi && !paused && (
                    <div className="absolute pointer-events-auto z-50" style={{ top: 'calc(4.75rem + var(--sat, 0px))', right: 'calc(0.75rem + var(--sar, 0px))' }}>
                        <WatchButton on={watching} />
                    </div>
                )}
            </div>
            <VirtualControls visible={!paused} secondAction={{ label: '⚔', code: 'KeyX' }} />
        </div>
    )
}

export default PrinceOfPersiaExGame