import React, { useEffect, useRef } from 'react'
import { audioController } from '../../utils/AudioController'
import PauseOverlay from '../../components/PauseOverlay'
import VirtualControls from '../../components/VirtualControls'
import { GAMES } from '../../config/games'
import WatchButton, { WatchToast, AttractWatchButton } from '../../components/WatchButton'
import { isWatchKey, isTakeoverKey, playWatchStart, playWatchStop, watchSfxLog, WATCH_ATTRACT_HINT } from '../../utils/watch'
import { attractFrame, DIM, estWidth } from './attract.js'
import { OPENING_VERSE, ONE_UP_STING, GAME_OVER_STING, freqOf } from './tunes.js'
import {
    CELL, COLS, W, HOME_ROW, RIVER_TOP, RIVER_BOT, MEDIAN_ROW, ROAD_TOP, ROAD_BOT, START_ROW,
    TIME_LIMIT, HOP_ANIM, DIE_ANIM, DIVE_CYCLE, DIVE_UP, ROW_FREEZE, SCORE_WRAP,
    makeRun, tickFrogger, hop as simHop, supportAt as simSupportAt, spansOf, surfaced, houseAt, deathStyle, bankEdgeX, stateHash, jawOpen, homeGatorOut,
    snakeActiveAt, snakeXAt, otterOutAt, SNAKE_LEN, OTTER_X, OTTER_R,
} from './sim.js'
import { exposeGame, unexposeGame, exposeFeedbackState, unexposeFeedbackState, seedFromQuery, contractHoldsLoop } from '../../utils/gameContract'
// #6564 art pass — one pixel language on the frame: every canvas string draws
// through the game's own 5x7 glyph font, never browser monospace fillText.
import { drawPixelText } from './font.js'
import { mountDbg, unmountDbg } from '../../utils/DebugKit'

const FroggerGame = () => {
    const canvasRef = useRef(null)
    const containerRef = useRef(null)
    const [paused, setPaused] = React.useState(false)
    const pausedRef = useRef(false)
    // #1637 b25 — the seat. React mirrors of the sim flags drive the shared
    // chrome (pill, toast, attract ▶ WATCH); gs.watching is the engine flag.
    const [watching, setWatching] = React.useState(false)
    const [attractUi, setAttractUi] = React.useState(true)

    const handleResume = () => {
        setPaused(false)
        pausedRef.current = false
        canvasRef.current?.focus()
    }

    useEffect(() => {
        const canvas = canvasRef.current
        const ctx = canvas.getContext('2d')
        let animationFrameId

        // FIXED INTERNAL RESOLUTION: 13 columns of 20px, 12 play rows + HUD strip
        // (rows, configs and the whole tick rule set live in ./sim.js — #1637 b25
        // lifted them so froggercheck proves the driver against shipped physics).
        const HUD_H = 26
        const ROWS = 12
        const H = HUD_H + ROWS * CELL

        canvas.width = W
        canvas.height = H
        ctx.imageSmoothingEnabled = false

        const rowMid = r => HUD_H + r * CELL + CELL / 2

        // art pass (#5502) — terrain bands read as *texture*, not flat paint:
        // a soft two-stop vertical gradient per band (lit at the top, darker
        // at the bottom) plus a sparse deterministic speckle grain. All
        // constants are fixed; nothing here draws from Math.random, so a frame
        // is repeatable and froggercheck's source pins still see the same
        // flat fills they did before (they pin the rails/dashes, not the bands).
        const shade = (hex, mult) => {
            const n = parseInt(hex.slice(1), 16)
            const r = Math.min(255, Math.round(((n >> 16) & 255) * mult))
            const g = Math.min(255, Math.round(((n >> 8) & 255) * mult))
            const b = Math.min(255, Math.round((n & 255) * mult))
            return `rgb(${r},${g},${b})`
        }
        const hash2 = (a, b) => {
            let h = (a * 374761393 + b * 668265263) >>> 0
            h = ((h ^ (h >>> 13)) * 1274126177) >>> 0
            return (h ^ (h >>> 16)) >>> 0
        }
        // one soft-lit band: brighter up top, darker at the bottom
        const band = (y, h, base, hi, lo) => {
            const grad = ctx.createLinearGradient(0, y, 0, y + h)
            grad.addColorStop(0, shade(base, hi))
            grad.addColorStop(0.55, base)
            grad.addColorStop(1, shade(base, lo))
            ctx.fillStyle = grad
            ctx.fillRect(0, y, W, h)
        }
        // sparse deterministic speckles — one light/dark mote per ~4 cells, so
        // the band reads as texture without turning noisy
        const grain = (y, h, seed) => {
            for (let gy = y; gy < y + h; gy += 7) {
                for (let gx = 0; gx < W; gx += 7) {
                    const hh = hash2(Math.round(gx) + seed, Math.round(gy) + seed * 7)
                    if (hh % 4 !== 0) continue
                    const px = gx + (hh % 5)
                    const py = gy + ((hh >> 5) % 5)
                    // #10717 art pass — motes were tuned for a 2x zoom and
                    // vanished at the ~420px board width the game plays at;
                    // one notch up so every band shares one texture language.
                    ctx.fillStyle = (hh & 8) ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.15)'
                    ctx.fillRect(px, py, 1.5, 1.5)
                }
            }
        }

        // ---------- world + seed (#1473 seed-param, batch 15) ----------
        // Lane dive offsets and the bonus fly house are the engine's only dice;
        // makeRun puts them on one seeded stream regenerated at every human
        // start, so ?seed=N replays the exact traffic.
        let seed = Math.floor(Math.random() * 1000000)
        let gs = makeRun(seed, { attract: true })
        let gameOverShown = false // the defeat sting plays once per run, not per frame
        let attractTick = 0
        let hiScore = Number(localStorage.getItem('frogger.hi') || 0)

        // ------------------------------------------------------------------
        // sounds (the tick returns events; the shell keeps the audio, the sim
        // stays pure so Node can replay it)
        // ------------------------------------------------------------------
        const playHop = row => audioController.playTone(340 + (START_ROW - row) * 18, 0.05, 'square', 0.06)
        const playDie = cause => {
            if (cause === 'off') {
                // off the board: a dry descending thud, no water splash (#1508)
                audioController.playSweep(420, 90, 0.22, 'square', 0.14)
            } else if (cause === 'wall') {
                // a head-on bump into a filled home: a flat bonk, no splash
                audioController.playTone(160, 0.14, 'square', 0.13)
            } else if (cause === 'gator') {
                // #9402 — the jaws clamping shut: a quick high snap and a dry
                // bite noise, distinct from the water splash and the bonk.
                audioController.playSweep(900, 240, 0.1, 'square', 0.13)
                audioController.playNoise(0.1, 0.12)
            } else if (cause === 'homegator') {
                // #12285 — the home gator lunges out of its door: a lower,
                // longer snap-chomp than the river jaws' high snap, and never
                // the filled-home bonk (#1508's distinct-death law).
                audioController.playSweep(620, 90, 0.16, 'square', 0.13)
                audioController.playNoise(0.12, 0.1)
            } else if (cause === 'homegap') {
                // #9506 — dropping into the gap between homes: a short dry
                // drop-thud, no water splash over the grass band (#1508).
                audioController.playSweep(220, 55, 0.16, 'square', 0.13)
            } else if (cause === 'snake') {
                // #12443 — the snake's bite: a fast dry hiss-snap, higher and
                // shorter than the jaws' snap, no water splash (#1508).
                audioController.playSweep(1200, 500, 0.07, 'square', 0.12)
                audioController.playNoise(0.06, 0.1)
            } else if (cause === 'otter') {
                // #12443 — the otter's chomp: a low wet gulp-thump, deeper than
                // any snap on the board, with a short splash of its own.
                audioController.playSweep(300, 70, 0.14, 'sawtooth', 0.13)
                audioController.playNoise(0.1, 0.09)
            } else {
                audioController.playSweep(320, 60, 0.35, 'sawtooth', 0.15)
                audioController.playNoise(0.25, 0.15)
            }
        }
        const playHome = (fly, bonus, lady) => {
            audioController.playSweep(330, 660, 0.2, 'square', 0.1)
            if (fly) audioController.playTone(1568, 0.1, 'square', 0.1)
            // #3676 gap 0 — the arcade pays the unused-time bonus as its own
            // rising triad, distinct from the plain home chime.
            if (bonus > 0) {
                audioController.playTone(880, 0.05, 'square', 0.07)
                audioController.playTone(1174, 0.05, 'square', 0.07)
                audioController.playTone(1760, 0.09, 'square', 0.07)
            }
            // #3692 §Scoring — delivering the lady frog (200): a bright two-
            // note sparkle over the home chime, the run's sweetest sound.
            if (lady) {
                audioController.playTone(1760, 0.06, 'square', 0.09)
                audioController.playTone(2217, 0.1, 'square', 0.09)
            }
        }
        // #3692 — finding her on a log: a rising two-octave chirp (distinct
        // from home/hop/enter); #3703 — the 1981 cabinet tunes (opening verse,
        // one-up sting, game-over sting): original note tables (./tunes.js),
        // played through AudioController, pinned by froggercheck.
        const playLadyPick = () => audioController.playSweep(880, 1760, 0.12, 'square', 0.09)
        const playTune = (table, type = 'square') => {
            for (const e of table) audioController.playTone(freqOf(e.midi), e.dur, type, e.vol, e.at)
        }
        const playOpeningVerse = () => playTune(OPENING_VERSE)
        const playOneUp = () => playTune(ONE_UP_STING)
        const playGameOver = () => playTune(GAME_OVER_STING)
        // #3676 gap 0 — row-entry bleep: a short chirp that climbs with the
        // row, riding the same octave curve as the hop tone but brighter.
        const playEnter = row => audioController.playTone(520 + (START_ROW - row) * 34, 0.09, 'square', 0.09)
        const playHandoff = () => audioController.playSweep(660, 220, 0.3, 'triangle', 0.12)

        const seat = () => {
            gs.watching = true
            setWatching(true)
            playWatchStart()
        }
        const release = (blip = true) => {
            gs.watching = false
            setWatching(false)
            if (blip) playWatchStop()
        }

        const startGame = (players = 1) => {
            // every human start regenerates the seed (?seed=N wins) — the
            // attract demo never spends the run's traffic (#1473)
            seed = seedFromQuery(window.location.search) ?? Math.floor(Math.random() * 1000000)
            gs = makeRun(seed, { players })
            if (players === 2) gs.banner = 120 // PLAYER 1 opens the duel
            setAttractUi(false)
            gs.watching = false // watch never lingers — a new run starts in your hands
            setWatching(false)
            gameOverShown = false
            playOpeningVerse() // the run begins — the opening verse, not a blip
        }

        const handleKeyDown = e => {
            if (e.key === '?' || (e.shiftKey && e.key === '/')) {
                const newState = !pausedRef.current
                pausedRef.current = newState
                setPaused(newState)
                return
            }
            if (pausedRef.current) return

            if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) {
                e.preventDefault()
            }

            // WATCH (b24 law): Y toggles the crossing planner. On attract/game
            // over it starts a fresh run AND seats — the plan runs from tick 0.
            if (isWatchKey(e)) {
                if (gs.attract || gs.over) { startGame(); seat(); return }
                if (gs.watching) release(); else seat()
                return
            }
            // #3676 gap 0 — `2` at attract/game-over opens the alternating
            // duel (desktop/same-device; the phone keeps the one-pad 1P run).
            if (gs.attract) { startGame(e.code === 'Digit2' ? 2 : 1); return }
            if (gs.over) { startGame(e.code === 'Digit2' ? 2 : 1); return }
            if (e.repeat) return

            if (gs.watching && isTakeoverKey(e)) release()
            const dir = e.code === 'ArrowUp' ? [0, -1]
                : e.code === 'Space' ? [0, -1]
                    : e.code === 'ArrowDown' ? [0, 1]
                        : e.code === 'ArrowLeft' ? [-1, 0]
                            : e.code === 'ArrowRight' ? [1, 0] : null
            if (dir) {
                const r = simHop(gs, dir[0], dir[1])
                if (r?.kind === 'hopped') playHop(r.row)
                else if (r?.kind === 'died') playDie(r.cause)
                // #3692 — forward the full home payout (bonus + lady): the
                // keydown path used to drop the time-bonus triad's arguments.
                else if (r?.kind === 'home') playHome(r.fly, r.bonus, r.lady)
                if (gs.oneUp) { gs.oneUp = false; playOneUp() }
            }
        }

        const resize = () => {
            if (!containerRef.current) return
            const { width, height } = containerRef.current.getBoundingClientRect()
            if (width === 0 || height === 0) return
            const scale = Math.min(width / W, height / H)
            canvas.style.width = `${Math.floor(W * scale)}px`
            canvas.style.height = `${Math.floor(H * scale)}px`
        }

        // ------------------------------------------------------------------
        // EVENTS — hop() stamps these; the shell turns them into sound and
        // the hi-score write. The physics lives in sim.js.
        // ------------------------------------------------------------------
        const applyEvents = ev => {
            if (ev.hopped) playHop(ev.hopped)
            if (ev.enter) playEnter(ev.enter)
            if (ev.died) playDie(ev.died)
            if (ev.home) playHome(ev.fly, ev.bonus, ev.lady)
            if (ev.ladyPick) playLadyPick()
            // #3692 §Scoring — the bonus-frog jingle, consumed wherever the
            // score crossed 20k (loop tick or a keydown hop).
            if (gs.oneUp) { gs.oneUp = false; playOneUp() }
            if (ev.handoff) playHandoff()
            if (ev.beep) audioController.playTone(1000, 0.04, 'square', 0.08)
            if (ev.level) audioController.playSweep(440, 1320, 0.6, 'square', 0.12)
            if (ev.over && !gs.attract) {
                // the sim re-emits ev.over on every tick once the run ends —
                // the sting plays once per run
                if (!gameOverShown) { gameOverShown = true; playGameOver() }
                const top = Math.max(gs.scores[gs.player - 1], gs.players === 2 ? Math.max(...gs.scores) : 0)
                if (top > hiScore) {
                    hiScore = top
                    localStorage.setItem('frogger.hi', String(hiScore))
                }
                if (gs.watching) release(false) // the run ends in your hands (silent)
            }
        }

        if (import.meta.env.DEV) {
            window.__froggerTest = {
                state: () => ({
                    attract: gs.attract, over: gs.over, score: gs.score, lives: gs.lives, level: gs.level,
                    row: gs.frog.row, x: gs.frog.x, frogState: gs.frog.state, time: gs.timeLeft,
                    riding: gs.frog.riding, atHouse: houseAt(gs.frog.x) >= 0 && !gs.houses[houseAt(gs.frog.x)].filled && !homeGatorOut(gs, houseAt(gs.frog.x)),
                    players: gs.players, player: gs.player, scores: [...gs.scores], winner: gs.winner, freeze: gs.freeze,
                    lady: !!gs.lady, ladyLane: gs.lady ? gs.lady.lane : -1, carry: !!gs.frog.lady, oneUp: gs.oneUp,
                    homegator: gs.houses.some((h, i) => h.gator && homeGatorOut(gs, i)),
                }),
                // Read-only "may I step up right now?" — the same predicates the
                // engine applies on landing. A harness reads; only keys act.
                canHopUp: () => gs.frog.state === 'alive' && simSupportAt(gs, Math.max(0, gs.frog.row - 1), gs.frog.x),
                riverSafe: dx => {
                    if (gs.frog.state !== 'alive' || gs.frog.row < RIVER_TOP || gs.frog.row > RIVER_BOT) return false
                    const nx = gs.frog.x + dx * CELL
                    return nx > CELL / 2 && nx < W - CELL / 2 && simSupportAt(gs, gs.frog.row, nx)
                },
                hop: (dx, dy) => simHop(gs, dx, dy),
                start: startGame,
                // #1637 b25 — the watch contract the pilot drives against.
                watching: () => gs.watching,
                watchSfx: watchSfxLog,
                probe: () => ({
                    tick: gs.tickN, score: gs.score, level: gs.level, lives: gs.lives,
                    row: gs.frog.row, x: gs.frog.x, frogState: gs.frog.state,
                    homes: gs.houses.filter(h => h.filled).length,
                    attract: gs.attract, over: gs.over,
                    players: gs.players, player: gs.player, scores: [...gs.scores], winner: gs.winner, freeze: gs.freeze,
                }),
            }
        }

        const handlePointerDown = () => {
            if (gs.attract || gs.over) {
                window.dispatchEvent(new KeyboardEvent('keydown', { code: 'Enter' }))
            } else if (gs.watching) {
                // A tap DURING a watched crossing is a takeover (the contract).
                release()
            }
        }

        const init = () => {
            resize()
            window.addEventListener('keydown', handleKeyDown)
            window.addEventListener('resize', resize)
            canvas.addEventListener('pointerdown', handlePointerDown)
            canvas.focus()
            animationFrameId = requestAnimationFrame(loop)
        }

        let lastTime = 0
        let accumulator = 0
        const FIXED_DT = 1000 / 60
        const loop = timestamp => {
            if (!lastTime) lastTime = timestamp
            const frameTime = Math.min(timestamp - lastTime, 100)
            lastTime = timestamp
            if (!pausedRef.current) {
                // QA contract: while __game.step() drives the sim, the rAF loop
                // yields the clock so scripted ticks stay deterministic.
                if (!contractHoldsLoop()) {
                    accumulator += frameTime
                    while (accumulator >= FIXED_DT) {
                        applyEvents(tickFrogger(gs))
                        accumulator -= FIXED_DT
                    }
                }
                draw()
            }
            animationFrameId = requestAnimationFrame(loop)
        }
        init()

        // QA contract (#377): deterministic reset/tick/state so bots and
        // replays drive this crossing like every other title. The pad steps
        // through tickFrogger's humanHop — the same entry a keypress uses.
        exposeGame({
            id: 'frogger',
            buttons: ['up', 'down', 'left', 'right', 'a'],
            reset: (s) => {
                seed = s >>> 0
                gs = makeRun(seed)
                release(false)
                setAttractUi(false)
            },
            tick: (pad) => {
                const dx = pad.left ? -1 : pad.right ? 1 : 0
                const dy = (pad.up || pad.a) ? -1 : pad.down ? 1 : 0
                applyEvents(tickFrogger(gs, dx || dy ? { dx, dy } : null))
            },
            state: () => ({
                tick: gs.tickN,
                score: gs.score,
                done: gs.over,
                seed: seed,
                lives: gs.lives,
                level: gs.level,
                row: gs.frog.row,
                x: Math.round(gs.frog.x),
                homes: gs.houses.filter(h => h.filled).length,
                players: gs.players, player: gs.player, scores: [...gs.scores], winner: gs.winner,
                lady: !!gs.lady, carry: !!gs.frog.lady,
                hash: stateHash(gs),
            }),
            canvas: () => canvas,
            // snapshot/restore omitted: gs.rand is a closure that cannot JSON
            // round-trip (#391 — optional half of the contract).
        })

        // ------------------------------------------------------------------
        // DRAWING
        // ------------------------------------------------------------------
        // #3692 — tintable so the lady frog (§Gameplay "brightly colored
        // female frog") is our own original pink sprite, not a recolour of an
        // original asset: same construction language as the player's frog.
        // #7104 art pass — a hop pose. The original's signature motion is the
        // legs extending mid-jump and tucking on landing; the sprite used to
        // hold the splayed stance for the whole arc. `stretch` is the travel
        // axis [sx, sy] (one non-zero): the front pair reaches along it, the
        // hind pair trails behind. Null keeps the planted stance. Rects only.
        const drawFrog = (x, y, s, body = '#5adb5a', shade = '#2f9e3f', stretch = null) => {
            // contact shadow — plants the frog on its row
            ctx.fillStyle = 'rgba(0,0,0,0.35)'
            ctx.fillRect(x - 7 * s, y + 5 * s, 14 * s, 2 * s)
            ctx.fillStyle = shade
            if (stretch) {
                const [sx, sy] = stretch
                if (sy < 0) {
                    // hop UP: front feet reach past the head, hind legs kick out below
                    ctx.fillRect(x - 9 * s, y - 9 * s, 3 * s, 6 * s)     // front legs (up)
                    ctx.fillRect(x + 6 * s, y - 9 * s, 3 * s, 6 * s)
                    ctx.fillRect(x - 10 * s, y - 11 * s, 4 * s, 2 * s)   // front feet
                    ctx.fillRect(x + 6 * s, y - 11 * s, 4 * s, 2 * s)
                    ctx.fillRect(x - 8 * s, y + 5 * s, 3 * s, 6 * s)     // hind legs (trail)
                    ctx.fillRect(x + 5 * s, y + 5 * s, 3 * s, 6 * s)
                    ctx.fillRect(x - 10 * s, y + 9 * s, 5 * s, 2 * s)    // hind feet
                    ctx.fillRect(x + 5 * s, y + 9 * s, 5 * s, 2 * s)
                } else if (sy > 0) {
                    // hop DOWN (retreat): mirror — front feet reach below, hind above
                    ctx.fillRect(x - 9 * s, y + 3 * s, 3 * s, 6 * s)
                    ctx.fillRect(x + 6 * s, y + 3 * s, 3 * s, 6 * s)
                    ctx.fillRect(x - 10 * s, y + 9 * s, 4 * s, 2 * s)
                    ctx.fillRect(x + 6 * s, y + 9 * s, 4 * s, 2 * s)
                    ctx.fillRect(x - 8 * s, y - 11 * s, 3 * s, 6 * s)
                    ctx.fillRect(x + 5 * s, y - 11 * s, 3 * s, 6 * s)
                    ctx.fillRect(x - 10 * s, y - 13 * s, 5 * s, 2 * s)
                    ctx.fillRect(x + 5 * s, y - 13 * s, 5 * s, 2 * s)
                } else {
                    // horizontal hop: hind pair trails the -sx side, front pair
                    // reaches the +sx side, feet tipped along the travel axis
                    const l = sx
                    const tl = x + (l > 0 ? -13 * s : 7 * s)   // trailing leg start
                    const fl = x + (l > 0 ? 7 * s : -13 * s)   // leading leg start
                    const tf = x + (l > 0 ? -15 * s : 13 * s)  // trailing foot start
                    const lf = x + (l > 0 ? 13 * s : -15 * s)  // leading foot start
                    ctx.fillRect(tl, y - 1 * s, 6 * s, 3 * s)
                    ctx.fillRect(fl, y - 1 * s, 6 * s, 3 * s)
                    ctx.fillRect(tf, y - 4 * s, 2 * s, 9 * s)
                    ctx.fillRect(lf, y - 4 * s, 2 * s, 9 * s)
                }
            } else {
                // hind legs splayed to the sides, feet tipped outward
                ctx.fillRect(x - 9 * s, y - 1 * s, 3 * s, 6 * s)
                ctx.fillRect(x + 6 * s, y - 1 * s, 3 * s, 6 * s)
                ctx.fillRect(x - 10 * s, y + 4 * s, 5 * s, 2 * s)
                ctx.fillRect(x + 5 * s, y + 4 * s, 5 * s, 2 * s)
            }
            // body — taller and wider than the pre-#5149 blob so the frog
            // reads as a frog at a glance (#5149 art pass)
            ctx.fillStyle = body
            ctx.fillRect(x - 7 * s, y - 4 * s, 14 * s, 10 * s)
            // top sheen + belly + lower shade band = the round body read
            ctx.fillStyle = 'rgba(255,255,255,0.32)'
            ctx.fillRect(x - 7 * s, y - 4 * s, 14 * s, 2 * s)
            ctx.fillRect(x - 5 * s, y + 1 * s, 10 * s, 2 * s)
            ctx.fillStyle = 'rgba(0,0,0,0.15)'
            ctx.fillRect(x - 7 * s, y + 3 * s, 14 * s, 2 * s)
            // raised head band with eyes on stalks
            ctx.fillStyle = body
            ctx.fillRect(x - 6 * s, y - 6 * s, 12 * s, 3 * s)
            ctx.fillStyle = '#ffffff'
            ctx.fillRect(x - 6 * s, y - 9 * s, 4 * s, 4 * s)
            ctx.fillRect(x + 2 * s, y - 9 * s, 4 * s, 4 * s)
            ctx.fillStyle = '#000000'
            ctx.fillRect(x - 5 * s, y - 8 * s, 2 * s, 2 * s)
            ctx.fillRect(x + 3 * s, y - 8 * s, 2 * s, 2 * s)
            ctx.fillStyle = '#ffffff'
            ctx.fillRect(x - 4.5 * s, y - 8 * s, s, s)
            ctx.fillRect(x + 3.5 * s, y - 8 * s, s, s)
        }

        // #5823 art pass — an empty home used to be a `#02160a` void, so the
        // goal row (where the eye lives all crossing) read as render holes and
        // failed the 5-second recognition test. Each home is now a readable
        // frog home: a mossy rim around a small pond in the river's own water
        // family, with ripple dashes. Rect-only, same pixel language.
        const drawHome = (hx, hy) => {
            ctx.fillStyle = '#2f6b2f'                       // mossy rim
            ctx.fillRect(hx, hy, CELL - 2, CELL - 2)
            ctx.fillStyle = '#4d8f4d'                       // rim top light
            ctx.fillRect(hx, hy, CELL - 2, 2)
            ctx.fillStyle = '#1c4a1c'                       // rim bottom shade
            ctx.fillRect(hx, hy + CELL - 4, CELL - 2, 2)
            ctx.fillStyle = '#173f1d'                       // earth lip
            ctx.fillRect(hx + 2, hy + 2, CELL - 6, CELL - 6)
            ctx.fillStyle = '#0d3050'                       // pond water
            ctx.fillRect(hx + 3, hy + 3, CELL - 8, CELL - 8)
            ctx.fillStyle = 'rgba(0,0,0,0.30)'              // pond top shadow
            ctx.fillRect(hx + 3, hy + 3, CELL - 8, 2)
            // #11891 art pass — the pond wears the river's own water language:
            // broken crest dashes in the river's rgba(160,215,255) family (the
            // old pair of static white ticks read as grey glyphs on the dark
            // notch at play scale), hashed per pond so the five doors are not
            // clones. Static, because a pond has no current to drift with.
            // Rect-only, same pixel language; draw-only, the sim never reads it.
            const ph = hx * 7
            for (let line = 0; line < 2; line++) {
                const ry = hy + 7 + line * 4
                ctx.fillStyle = line ? 'rgba(160,215,255,0.17)' : 'rgba(160,215,255,0.26)'
                for (let s = 0; s < 2; s++) {
                    const seg = hash2(ph + s, line * 13 + hx)
                    const sx = hx + 4 + s * 6 + ((seg >> 5) % 2)
                    const len = Math.min(3 + (seg % 3), hx + 15 - sx)
                    ctx.fillRect(sx, ry, len, 1)
                }
            }
            ctx.fillStyle = 'rgba(160,215,255,0.12)'        // near-edge waterline
            ctx.fillRect(hx + 4, hy + 13, CELL - 10, 1)
        }

        // #4642 art pass: the original's cars carry a shaded-body language.
        // Rects only, same 1:1 cell scale, direction read off the lane so a
        // right-heading truck and a left-heading car never read as one box.
        const shadeHex = (hex, f) => {
            const n = parseInt(hex.slice(1), 16)
            const r = Math.max(0, Math.min(255, Math.round(((n >> 16) & 255) * f)))
            const g = Math.max(0, Math.min(255, Math.round(((n >> 8) & 255) * f)))
            const b = Math.max(0, Math.min(255, Math.round((n & 255) * f)))
            return `rgb(${r},${g},${b})`
        }

        const drawCar = (x, w, h, color, dir = 1) => {
            const frontRight = dir >= 0
            const isTruck = w > CELL * 1.5
            // lower body: full width, highlight on top, shadow below
            ctx.fillStyle = color
            ctx.fillRect(x, h - 13, w, 11)
            ctx.fillStyle = shadeHex(color, 1.32)
            ctx.fillRect(x, h - 13, w, 2)
            ctx.fillStyle = shadeHex(color, 0.62)
            ctx.fillRect(x, h - 4, w, 2)
            if (isTruck) {
                // trailer at the rear with panel seams + a roof sheen; the cab
                // sits at the front with a windshield, bumpers and a headlight.
                const cabW = 13
                const cabX = frontRight ? x + w - cabW : x
                const trailerX = frontRight ? x + 2 : cabX + cabW + 2
                const trailerW = w - cabW - 4
                ctx.fillStyle = shadeHex(color, 0.82)
                ctx.fillRect(trailerX, h - 14, trailerW, 12)
                ctx.fillStyle = shadeHex(color, 0.58)
                const seams = Math.floor(trailerW / 9)
                for (let i = 1; i <= seams; i++) ctx.fillRect(trailerX + i * 9 - 1, h - 14, 2, 12)
                ctx.fillStyle = shadeHex(color, 1.18)
                ctx.fillRect(trailerX, h - 16, trailerW, 2)
                ctx.fillStyle = shadeHex(color, 0.95)
                ctx.fillRect(cabX, h - 17, cabW, 15)
                ctx.fillStyle = shadeHex(color, 1.3)
                ctx.fillRect(cabX, h - 17, cabW, 2)
                const winX = frontRight ? cabX + cabW - 7 : cabX + 3
                ctx.fillStyle = '#101018'
                ctx.fillRect(winX, h - 16, 5, 5)
                ctx.fillStyle = 'rgba(255,255,255,0.55)'
                ctx.fillRect(winX, h - 16, 5, 1)
                ctx.fillStyle = '#c9c9d4'
                ctx.fillRect(frontRight ? cabX + cabW - 2 : cabX, h - 9, 2, 3)
                ctx.fillRect(frontRight ? x : x + w - 2, h - 9, 2, 3)
                ctx.fillStyle = '#ffe14d'
                const hlX = frontRight ? cabX + cabW - 3 : cabX + 2
                ctx.fillRect(hlX, h - 7, 3, 3)
                ctx.fillStyle = '#000000'
                ctx.fillRect(trailerX + 1, h - 2, 5, 3)
                ctx.fillRect(cabX + cabW / 2 - 3, h - 2, 5, 3)
                ctx.fillStyle = '#c9c9d4'
                ctx.fillRect(trailerX + 2, h - 1, 1, 1)
                ctx.fillRect(cabX + cabW / 2 - 2, h - 1, 1, 1)
            } else {
                // car: a cabin shifted slightly toward the front, windshield
                // sheen, bumpers, headlight, hubbed wheels
                const cabX = frontRight ? x + w * 0.3 : x + w * 0.2
                const cabW = w * 0.52
                ctx.fillStyle = shadeHex(color, 0.88)
                ctx.fillRect(cabX, h - 18, cabW, 6)
                ctx.fillStyle = shadeHex(color, 1.22)
                ctx.fillRect(cabX, h - 18, cabW, 1)
                ctx.fillStyle = '#101018'
                ctx.fillRect(cabX + 2, h - 17, cabW - 4, 4)
                ctx.fillStyle = 'rgba(255,255,255,0.5)'
                ctx.fillRect(cabX + 2, h - 17, cabW - 4, 1)
                ctx.fillStyle = '#c9c9d4'
                ctx.fillRect(frontRight ? x + w - 2 : x, h - 9, 2, 3)
                ctx.fillRect(frontRight ? x : x + w - 2, h - 9, 2, 3)
                ctx.fillStyle = '#ffe14d'
                const hlX = frontRight ? x + w - 3 : x + 1
                ctx.fillRect(hlX, h - 7, 3, 3)
                ctx.fillStyle = '#000000'
                ctx.fillRect(x + 2, h - 2, 5, 3)
                ctx.fillRect(x + w - 7, h - 2, 5, 3)
                ctx.fillStyle = '#c9c9d4'
                ctx.fillRect(x + 3, h - 1, 1, 1)
                ctx.fillRect(x + w - 6, h - 1, 1, 1)
            }
        }

        const drawLog = (x, w, h) => {
            ctx.fillStyle = '#6b421c'
            ctx.fillRect(x, h - 13, w, 12)
            ctx.fillStyle = '#8a5a2a'                       // sunlit top plank
            ctx.fillRect(x, h - 13, w, 3)
            ctx.fillStyle = '#5b3413'                       // grain streaks
            for (let i = 0; i < w - 8; i += 11) ctx.fillRect(x + 4 + i, h - 8 + (i % 2), 7, 1)
            ctx.fillStyle = '#9c6b33'
            for (let i = 5; i < w - 8; i += 11) ctx.fillRect(x + 4 + i, h - 5, 5, 1)
            ctx.fillStyle = '#4a2b0f'                       // shaded underside
            ctx.fillRect(x, h - 3, w, 2)
            ctx.fillStyle = '#5b3413'                       // ringed end caps
            ctx.fillRect(x, h - 13, 3, 12)
            ctx.fillRect(x + w - 3, h - 13, 3, 12)
            ctx.fillStyle = '#a97c44'
            ctx.fillRect(x + 1, h - 11, 1, 8)
            ctx.fillRect(x + w - 2, h - 11, 1, 8)
            ctx.fillStyle = 'rgba(0,0,0,0.3)'               // waterline shade
            ctx.fillRect(x + 1, h - 1, w - 2, 2)
        }

        // Pixel-native turtle (#6142): shell with plate seams and a rim light,
        // head + eye on the drift side, flippers on a 2-frame swim cycle.
        // Rects only — the board's pixel language; the old concentric circles
        // read as a life ring, hiding the dive mechanic.
        const drawTurtles = (x, w, h, up, dir, tick, warn) => {
            const n = Math.round(w / CELL)
            if (!up) {
                // #9506 — the dive row reads at a glance: each submerged turtle
                // is a green shell silhouette under a water sheen with a rising
                // bubble trail. The old dark-blue smudge was invisible on the
                // river bands, so the row that drowns riders was the faintest
                // read on the whole board.
                for (let i = 0; i < n; i++) {
                    const cx = x + CELL / 2 + i * CELL
                    ctx.fillStyle = '#1f6b2f'                   // shell body, underwater
                    ctx.fillRect(cx - 7, h - 9, 14, 8)
                    ctx.fillStyle = '#123f1e'                   // plate seams
                    ctx.fillRect(cx - 1, h - 9, 1, 8)
                    ctx.fillRect(cx - 7, h - 5, 14, 1)
                    ctx.fillStyle = '#3f9f4d'                   // rim light, muted
                    ctx.fillRect(cx - 5, h - 10, 10, 2)
                    ctx.fillStyle = 'rgba(16,55,88,0.45)'       // water tint sinks it
                    ctx.fillRect(cx - 7, h - 10, 14, 10)
                    ctx.fillStyle = 'rgba(255,255,255,0.35)'    // surface sheen line
                    ctx.fillRect(cx - 7, h - 7, 14, 1)
                    ctx.fillStyle = 'rgba(255,255,255,0.6)'     // bubble trail
                    for (let b = 0; b < 2; b++) {
                        const by = h - 13 - ((Math.floor(tick / 6) + i * 2 + b * 3) % 6)
                        ctx.fillRect(cx - 3 + b * 6, by, 1, 1)
                        ctx.fillRect(cx - 2 + b * 6, by - 1, 1, 1)
                    }
                }
                return
            }
            for (let i = 0; i < n; i++) {
                const cx = x + CELL / 2 + i * CELL
                const fin = (Math.floor(tick / 9) + i) % 2  // swim frame
                ctx.fillStyle = '#2f8f3f'                   // shell body
                ctx.fillRect(cx - 7, h - 9, 14, 8)
                ctx.fillStyle = '#3fae4f'                   // rim light
                ctx.fillRect(cx - 5, h - 10, 10, 2)
                ctx.fillRect(cx - 7, h - 9, 2, 6)
                ctx.fillRect(cx + 5, h - 9, 2, 6)
                ctx.fillStyle = '#175a24'                   // plate seams + shade
                ctx.fillRect(cx - 1, h - 9, 1, 8)
                ctx.fillRect(cx - 7, h - 5, 14, 1)
                ctx.fillRect(cx - 6, h - 2, 12, 2)
                ctx.fillStyle = '#79c96f'                   // plate highlights
                ctx.fillRect(cx - 4, h - 8, 2, 2)
                ctx.fillRect(cx + 2, h - 8, 2, 2)
                ctx.fillRect(cx - 4, h - 4, 2, 1)
                ctx.fillRect(cx + 2, h - 4, 2, 1)
                const hx = dir > 0 ? cx + 7 : cx - 11       // head on the drift side
                ctx.fillStyle = '#4fbf5f'
                ctx.fillRect(hx, h - 6, 4, 4)
                ctx.fillStyle = '#0b2a12'
                ctx.fillRect(dir > 0 ? hx + 3 : hx, h - 5, 1, 1)
                ctx.fillStyle = '#2f8f3f'                   // flippers, 2-frame cycle
                ctx.fillRect(cx - 8, h - 9 + fin, 2, 3)
                ctx.fillRect(cx + 6, h - 9 + fin, 2, 3)
                ctx.fillRect(cx - 8, h - 2 - fin, 2, 3)
                ctx.fillRect(cx + 6, h - 2 - fin, 2, 3)
            }
            if (warn) {
                // #9506 — pre-dive tell: bubbles stir up over the shells a beat
                // before the lane goes under, so the drowning row warns itself.
                ctx.fillStyle = 'rgba(255,255,255,0.7)'
                for (let i = 0; i < n; i++) {
                    const cx = x + CELL / 2 + i * CELL
                    const ph = Math.floor(tick / 5) % 4
                    ctx.fillRect(cx - 5, h - 14 - ph, 2, 2)
                    ctx.fillRect(cx + 3, h - 17 - ((ph + 2) % 4), 2, 2)
                    ctx.fillRect(cx - 1, h - 20 - ((ph + 1) % 3), 1, 1)
                }
            }
        }

        const HOUSE_COUNT = 5

        // #9402 scout — the alligator: a long green back with plate seams and a
        // head at the drift end, tail tapered at the rear. Jaws open = the dark
        // toothed gap with lifted/lowered prongs (the lethal mouth, §Gameplay's
        // "open mouths of alligators"); jaws closed = a mouth-line seam. Rect-only,
        // the board's pixel language; the mouth zone the sim kills on is the head
        // end, one cell deep.
        // #9506 river audit — the gator now shares the river's lane language:
        // it sits IN the water like a log or turtle (body reaches the waterline,
        // the same rgba contact shade darkens the water row), and it swims like
        // a creature — a 2-frame tail sway on the turtle's fin cycle, one notch
        // slower and heavier (tick/12 vs the fins' tick/9). Furniture doesn't
        // move; a log that snaps is not furniture.
        const drawGator = (x, w, h, dir, open, tick) => {
            const body = '#2f7a3a'
            const rim = '#4fae57'
            const shade = '#1c4a24'
            // back band: rim light on top, shaded underside, plate seams below
            ctx.fillStyle = body
            ctx.fillRect(x, h - 10, w, 9)
            ctx.fillStyle = rim
            ctx.fillRect(x, h - 10, w, 2)
            ctx.fillStyle = shade
            ctx.fillRect(x, h - 3, w, 2)
            ctx.fillStyle = 'rgba(0,0,0,0.3)'               // waterline shade, the log's own
            ctx.fillRect(x + 1, h - 1, w - 2, 2)
            ctx.fillStyle = '#25632e'
            for (let i = 6; i < w - 14; i += 8) ctx.fillRect(x + i, h - 8, 1, 5)
            // tail: tapered steps at the rear end, swaying on the swim cycle
            const tailX = dir > 0 ? x : x + w - 6
            const sway = Math.floor(tick / 12) % 2
            ctx.fillStyle = body
            ctx.fillRect(tailX, h - 8 + sway, 6, 5)
            ctx.fillStyle = shade
            ctx.fillRect(dir > 0 ? tailX + 4 : tailX, h - 6 + sway, 2, 3)
            // head at the drift end, lifted above the back, eye on top
            const headX = dir > 0 ? x + w - 12 : x
            ctx.fillStyle = body
            ctx.fillRect(headX, h - 12, 12, 8)
            ctx.fillStyle = rim
            ctx.fillRect(headX, h - 12, 12, 2)
            ctx.fillStyle = '#175a24'
            ctx.fillRect(dir > 0 ? headX + 8 : headX + 1, h - 14, 3, 3)
            ctx.fillStyle = '#ffe14d'
            // top socket row: the lifted upper prong (drawn later, h-13..h-10)
            // must not swallow the eye when the jaws open
            ctx.fillRect(dir > 0 ? headX + 9 : headX + 2, h - 14, 1, 1)
            if (open) {
                // jaws apart: dark gap with teeth, upper prong lifted, lower dropped
                ctx.fillStyle = '#0b2a12'
                ctx.fillRect(headX + (dir > 0 ? 4 : 0), h - 9, 8, 4)
                ctx.fillStyle = '#ffffff'
                ctx.fillRect(headX + (dir > 0 ? 5 : 1), h - 9, 1, 1)
                ctx.fillRect(headX + (dir > 0 ? 8 : 4), h - 9, 1, 1)
                ctx.fillRect(headX + (dir > 0 ? 5 : 1), h - 6, 1, 1)
                ctx.fillRect(headX + (dir > 0 ? 8 : 4), h - 6, 1, 1)
                ctx.fillStyle = body
                ctx.fillRect(headX + (dir > 0 ? 2 : 0), h - 13, 10, 3)
                ctx.fillRect(headX + (dir > 0 ? 2 : 0), h - 4, 10, 3)
            } else {
                // closed: a mouth-line seam along the snout
                ctx.fillStyle = shade
                ctx.fillRect(dir > 0 ? headX + 5 : headX, h - 7, 7, 1)
            }
        }

        // #12443 — the two river hazards, in the same rect language as
        // drawGator: body/rim/shade bands, a waterline shadow, one eye. The
        // snake is the lane's own drift (a sweep, not furniture); the otter is
        // a fixed spot that surfaces on the home-gator's peek cycle — out is
        // deadly, in is water like any other gap.
        const drawSnake = (x, y, dir, tick) => {
            const body = '#2fd4a7'
            const rim = '#7defc9'
            const shade = '#159a77'
            const wave = Math.floor(tick / 8) % 2
            // body: four coils along the 2-cell span, undulating on a swim cycle
            for (let i = 0; i < 4; i++) {
                const cx = x + i * (SNAKE_LEN / 4)
                const cy = y - 6 + ((i + wave) % 2 ? 2 : 0)
                ctx.fillStyle = body
                ctx.fillRect(cx, cy, SNAKE_LEN / 4 - 1, 6)
                ctx.fillStyle = rim
                ctx.fillRect(cx, cy, SNAKE_LEN / 4 - 1, 2)
                ctx.fillStyle = shade
                ctx.fillRect(cx, cy + 4, SNAKE_LEN / 4 - 1, 2)
            }
            // head at the leading edge, eye on top
            const headX = dir > 0 ? x + SNAKE_LEN - 7 : x
            ctx.fillStyle = body
            ctx.fillRect(headX, y - 8, 7, 7)
            ctx.fillStyle = rim
            ctx.fillRect(headX, y - 8, 7, 2)
            ctx.fillStyle = '#0b2a12'
            ctx.fillRect(dir > 0 ? headX + 4 : headX + 1, y - 7, 2, 2)
            // waterline shade, the log's own
            ctx.fillStyle = 'rgba(0,0,0,0.3)'
            ctx.fillRect(x + 1, y - 1, SNAKE_LEN - 2, 2)
        }
        const drawOtter = (x, y, tick) => {
            const body = '#b06a3b'
            const rim = '#d98d54'
            const shade = '#7a4526'
            const wave = Math.floor(tick / 10) % 2
            // body: a hunched back at the waterline
            ctx.fillStyle = body
            ctx.fillRect(x - 9, y - 6 + wave, 18, 6)
            ctx.fillStyle = rim
            ctx.fillRect(x - 9, y - 6 + wave, 18, 2)
            // head above the water: ears, eyes, nose
            ctx.fillStyle = body
            ctx.fillRect(x - 5, y - 12 + wave, 10, 7)
            ctx.fillStyle = rim
            ctx.fillRect(x - 5, y - 12 + wave, 10, 2)
            ctx.fillStyle = shade
            ctx.fillRect(x - 6, y - 13 + wave, 2, 2)
            ctx.fillRect(x + 4, y - 13 + wave, 2, 2)
            ctx.fillStyle = '#ffe14d'
            ctx.fillRect(x - 3, y - 10 + wave, 2, 2)
            ctx.fillRect(x + 1, y - 10 + wave, 2, 2)
            ctx.fillStyle = '#0b2a12'
            ctx.fillRect(x - 1, y - 7 + wave, 2, 2)
            // waterline shade + a ripple ring at the spot
            ctx.fillStyle = 'rgba(0,0,0,0.3)'
            ctx.fillRect(x - 10, y - 1, 20, 2)
            ctx.fillStyle = 'rgba(160,215,255,0.26)'
            ctx.fillRect(x - 13, y + 1, 3, 1)
            ctx.fillRect(x + 10, y + 1, 3, 1)
        }

        const draw = () => {
            const frog = gs.frog
            ctx.fillStyle = '#000000'
            ctx.fillRect(0, 0, W, H)

            // ---- homes row ----
            const homesY = rowMid(HOME_ROW) - CELL / 2
            band(homesY, CELL, '#0b3d13', 1.30, 0.72)
            grain(homesY, CELL, 11)
            for (let i = 0; i < HOUSE_COUNT; i++) {
                const hx = [1, 4, 6, 8, 11][i] * CELL
                drawHome(hx + 1, rowMid(HOME_ROW) - CELL / 2 + 1)
                // #13263 art pass — the lit doorway the look page promises: a
                // pale lintel glint over the rim and a warm dithered spill
                // pooling on the grass under each home, so the five destinations
                // read as lit from the night board. Rect-only, draw-only.
                const hy0 = rowMid(HOME_ROW) - CELL / 2
                ctx.fillStyle = 'rgba(255,240,200,0.22)'
                ctx.fillRect(hx + 3, hy0 + 1, CELL - 8, 1)
                ctx.fillStyle = 'rgba(255,200,110,0.10)'
                ctx.fillRect(hx + 2, hy0 + CELL - 2, 6, 2)
                ctx.fillRect(hx + 11, hy0 + CELL - 2, 5, 2)
                ctx.fillRect(hx + 6, hy0 + CELL, 7, 1)
                if (gs.houses[i].filled) {
                    drawFrog(hx + CELL / 2, rowMid(HOME_ROW) - 1, 0.8)
                } else if (gs.houses[i].fly && !gs.attract) {
                    ctx.fillStyle = '#ffe14d'
                    ctx.fillRect(hx + CELL / 2 - 2, rowMid(HOME_ROW) - 2, 4, 3)
                    ctx.fillStyle = '#ffffff'
                    ctx.fillRect(hx + CELL / 2 - 4, rowMid(HOME_ROW) - 4, 2, 2)
                } else if (gs.houses[i].gator && homeGatorOut(gs, i)) {
                    // #12285 — the peeking gator: open jaws over its door in the
                    // river row's green family — the tell a player reads before
                    // committing to this home. Shown on attract too: the rule is
                    // part of the board, not a hidden tax.
                    const gx = hx + CELL / 2
                    const gy = rowMid(HOME_ROW) + 4
                    ctx.fillStyle = '#3fae4f'
                    ctx.fillRect(gx - 7, gy - 10, 14, 4)
                    ctx.fillRect(gx - 6, gy - 2, 12, 4)
                    ctx.fillStyle = '#0c2a12'
                    ctx.fillRect(gx - 6, gy - 6, 12, 4)
                    ctx.fillStyle = '#e8f4e8'
                    ctx.fillRect(gx - 5, gy - 6, 2, 2)
                    ctx.fillRect(gx - 1, gy - 6, 2, 2)
                    ctx.fillRect(gx + 3, gy - 6, 2, 2)
                    ctx.fillStyle = '#0c2a12'
                    ctx.fillRect(gx - 4, gy - 12, 2, 2)
                    ctx.fillRect(gx + 2, gy - 12, 2, 2)
                }
            }

            // ---- river ----
            for (let r = RIVER_TOP; r <= RIVER_BOT; r++) {
                const y = rowMid(r)
                const riverY = y - CELL / 2
                band(riverY, CELL, r % 2 ? '#12406e' : '#103758', 1.22, 0.78)
                grain(riverY, CELL, 23 + r * 7)
                // #13263 art pass — depth, not paint: the lane's middle is the
                // deep water, so it carries a dark body band and both lane
                // edges catch a surface-light line. Rect-only, fixed constants,
                // draw-only; the drifting crest dashes below still read over it.
                ctx.fillStyle = 'rgba(5,18,38,0.26)'
                ctx.fillRect(0, riverY + 4, W, CELL - 8)
                ctx.fillStyle = 'rgba(160,215,255,0.10)'
                ctx.fillRect(0, riverY + 1, W, 1)
                ctx.fillRect(0, riverY + CELL - 2, W, 1)
                // #8163 art pass — the river reads as water, not blue paint:
                // two ripple lines per lane, each a broken dash pattern from
                // hash2, drifting with the row's current (#6142) — read-only
                // off tickN. Fixed constants only, so frames stay repeatable
                // and the checks' pins (rails/dashes) are untouched.
                // #13269 art pass — the current gains a body: a third, slower
                // crest octave (1px, fainter, 0.35 of the lane's rate) under
                // the two original lines, and every lane carries its own phase
                // (r * 9) so no two rows pulse in lockstep. Same hash2 dash
                // language, same fixed constants, read-only off tickN — frames
                // stay repeatable and the sim is untouched.
                for (let line = 0; line < 3; line++) {
                    const ry = line === 2 ? y - 1 : y - 5 + line * 9
                    const rate = (r % 2 ? 0.18 : -0.14) * (line === 2 ? 0.35 : line ? 0.6 : 1)
                    const off = ((gs.tickN * rate + r * 9) % 26 + 26) % 26
                    // #10717 art pass — the crests were 1px at 0.10/0.16 and
                    // read as flat paint at play scale; the front line gets a
                    // 2px crest and both alphas lift one notch. Same drift,
                    // same hash2 pattern, same fixed constants.
                    ctx.fillStyle = line === 2 ? 'rgba(160,215,255,0.11)' : line ? 'rgba(160,215,255,0.17)' : 'rgba(160,215,255,0.26)'
                    for (let x = 0; x < 22; x++) {
                        const seg = hash2(x + line * 31, r * 13 + line)
                        if (seg % 3 === 0) continue
                        const len = 5 + (seg % 5)
                        ctx.fillRect(((x * 13 + off) % (W + 26)) - 13, ry + ((seg >> 3) % 3) - 1, len, line === 0 ? 2 : 1)
                    }
                }
            }
            gs.riverLanes.forEach((lane, i) => {
                const y = rowMid(RIVER_TOP + i)
                spansOf(lane).forEach(s => {
                    if (s.x > W || s.x + s.w < 0) return
                    if (lane.kind === 'log') drawLog(s.x, s.w, y + CELL / 2)
                    else if (lane.kind === 'gator') drawGator(s.x, s.w, y + CELL / 2, lane.dir, jawOpen(lane), gs.tickN)
                    // #9506 — warn a beat before the lane dives (same 45-tick
                    // window the attract seat treats as "diving soon").
                    else drawTurtles(s.x, s.w, y + CELL / 2, surfaced(lane), lane.dir, gs.tickN,
                        lane.dive && surfaced(lane) && DIVE_UP - (lane.t % DIVE_CYCLE) < 45)
                    // #13263 art pass — the span pushes its own water: a bow
                    // ripple at the leading edge and one faint wake dash behind
                    // the trailing edge, so a drifting log/turtle/gator reads as
                    // moving even between crest passes. dir-aware, span-derived,
                    // no new dice; frames stay repeatable off tickN.
                    const yb = y + CELL / 2
                    const lead = lane.dir > 0 ? s.x + s.w : s.x
                    const back = lane.dir > 0 ? s.x : s.x + s.w
                    ctx.fillStyle = 'rgba(160,215,255,0.16)'
                    ctx.fillRect(lane.dir > 0 ? lead + 1 : lead - 4, yb - 3, 3, 1)
                    ctx.fillRect(lane.dir > 0 ? lead + 3 : lead - 5, yb - 1, 4, 1)
                    ctx.fillStyle = 'rgba(160,215,255,0.08)'
                    ctx.fillRect(lane.dir > 0 ? back - 5 : back + 2, yb - 2, 3, 1)
                })
                // #12443 — the hazards ride their host lanes: the snake's
                // sweep across the bottom river row, the otter's spot on the
                // top row. Drawn over the logs (both share the lane's water);
                // analytic phases, so a frame is repeatable off tickN alone.
                if (i === RIVER_BOT - RIVER_TOP && snakeActiveAt(gs))
                    drawSnake(snakeXAt(gs), y + CELL / 2, lane.dir, gs.tickN)
                if (i === 0 && otterOutAt(gs))
                    drawOtter(OTTER_X, y + CELL / 2, gs.tickN)
                // #3692 — the lady frog rides her log (drawn on top of it; the
                // player's frog may overlap her, as on the cabinet).
                if (gs.lady && gs.lady.lane === i) {
                    const sp = spansOf(lane)[gs.lady.idx]
                    if (sp && sp.x + sp.w > 0 && sp.x < W)
                        drawFrog(sp.x + sp.w / 2, y + CELL / 2 - 10, 0.5, '#ff8fc4', '#d1468f')
                }
            })

            // ---- median ----
            const medianY = rowMid(MEDIAN_ROW) - CELL / 2
            band(medianY, CELL, '#2c2c2c', 1.18, 0.74)
            grain(medianY, CELL, 41)
            ctx.fillStyle = '#1e7a33'
            ctx.fillRect(0, rowMid(MEDIAN_ROW) - CELL / 2, W, 3)
            ctx.fillRect(0, rowMid(MEDIAN_ROW) + CELL / 2 - 3, W, 3)

            // ---- road ----
            for (let r = ROAD_TOP; r <= ROAD_BOT; r++) {
                const y = rowMid(r)
                const roadY = y - CELL / 2
                band(roadY, CELL, '#232327', 1.16, 0.74)
                grain(roadY, CELL, 61 + r * 5)
                ctx.strokeStyle = '#4a4a52'
                ctx.setLineDash([6, 8])
                ctx.beginPath()
                ctx.moveTo(0, y + CELL / 2)
                ctx.lineTo(W, y + CELL / 2)
                ctx.stroke()
                ctx.setLineDash([])
            }
            const carColors = { 6: '#d8d8d8', 7: '#e0483f', 9: '#4f8fe0', 10: '#e0a03f' }
            Object.keys(gs.roadLanes).forEach(r => {
                const lane = gs.roadLanes[r]
                const y = rowMid(Number(r))
                spansOf(lane).forEach(s => {
                    if (s.x > W || s.x + s.w < 0) return
                    drawCar(s.x, s.w, y + CELL / 2, carColors[r] || '#cccccc', lane.dir)
                    // #13263 art pass — night light: the headlight pixel casts a
                    // dithered warm pool ahead of the car and the taillights a
                    // faint red smear behind, so the road reads as night lit by
                    // its own traffic instead of flat grey. dir-aware,
                    // span-derived; draw-only, the sim never reads it.
                    const yb = y + CELL / 2
                    ctx.fillStyle = 'rgba(255,225,77,0.10)'
                    if (lane.dir > 0) {
                        ctx.fillRect(s.x + s.w + 3, yb - 8, 4, 1)
                        ctx.fillRect(s.x + s.w + 7, yb - 5, 5, 1)
                        ctx.fillRect(s.x + s.w + 11, yb - 2, 6, 1)
                        ctx.fillStyle = 'rgba(255,80,70,0.14)'
                        ctx.fillRect(s.x - 4, yb - 7, 3, 1)
                        ctx.fillRect(s.x - 7, yb - 4, 2, 1)
                    } else {
                        ctx.fillRect(s.x - 7, yb - 8, 4, 1)
                        ctx.fillRect(s.x - 12, yb - 5, 5, 1)
                        ctx.fillRect(s.x - 17, yb - 2, 6, 1)
                        ctx.fillStyle = 'rgba(255,80,70,0.14)'
                        ctx.fillRect(s.x + s.w + 1, yb - 7, 3, 1)
                        ctx.fillRect(s.x + s.w + 4, yb - 4, 2, 1)
                    }
                })
            })

            // ---- start strip ----
            const startY = rowMid(START_ROW) - CELL / 2
            band(startY, CELL, '#1c3f1c', 1.28, 0.74)
            grain(startY, CELL, 77)
            // #9081 art pass — the start strip used to wear a dashed centre line
            // (one 10x3 dash per cell): road paint on the one band that must read
            // as pure grass, so the bottom of the board echoed the asphalt rows
            // above it. Sparse hashed tufts instead — 1x2..3px blades in two
            // greens at hashed offsets, no row they align to. Rect-only, same
            // pixel language; draw-code only, the sim never reads this.
            for (let i = 0; i < COLS * 3; i++) {
                const seg = hash2(i * 7 + 3, START_ROW * 13 + 5)
                const tx = ((seg % 101) / 101) * W
                ctx.fillStyle = (seg >> 6) % 2 ? '#2f6b2f' : '#255a25'
                ctx.fillRect(tx, rowMid(START_ROW) - 4 + ((seg >> 9) % 7), 1, 2 + ((seg >> 3) % 2))
            }

            // ---- frog ----
            let fx = frog.x
            let fy = rowMid(frog.row)
            let hopStretch = null
            if (frog.animT > 0 && frog.state === 'alive') {
                const p = 1 - frog.animT / HOP_ANIM
                fx = frog.prevX + (frog.x - frog.prevX) * p
                fy = rowMid(frog.prevRow) + (rowMid(frog.row) - rowMid(frog.prevRow)) * p - Math.sin(p * Math.PI) * 8
                // #7104 — legs extend along the travel axis for the whole
                // flight and tuck back on landing, like the 1981 original
                const sdx = Math.sign(frog.x - frog.prevX)
                const sdy = Math.sign(frog.row - frog.prevRow)
                hopStretch = sdy !== 0 ? [0, sdy] : [sdx, 0]
            }
            if (frog.state === 'alive' || frog.state === 'home') {
                if (frog.state === 'home') {
                    drawFrog([1, 4, 6, 8, 11][frog.homeCol] * CELL + CELL / 2, rowMid(HOME_ROW) - 1, 0.8)
                } else if (gs.freeze > 0) {
                    // #3676 — the row-entry spin while the field holds still.
                    ctx.save()
                    ctx.translate(fx, fy)
                    ctx.rotate((1 - gs.freeze / ROW_FREEZE) * Math.PI * 2)
                    drawFrog(0, 0, 1)
                    ctx.restore()
                } else {
                    drawFrog(fx, fy, 1, '#5adb5a', '#2f9e3f', hopStretch)
                }
            } else if (frog.state === 'dying') {
                const p = 1 - frog.deadT / DIE_ANIM
                const st = deathStyle(frog.cause)
                ctx.lineWidth = 2
                if (st.kind === 'squash') {
                    ctx.fillStyle = st.color
                    ctx.fillRect(frog.x - 12 * p - 2, frog.row === 0 ? 0 : rowMid(frog.row) - 3, 24 * p + 4, 6)
                } else if (st.kind === 'snap') {
                    // #9402 — the jaws clamp shut around the frog: two green
                    // prongs closing to a line at the death spot (#1508's
                    // distinct-death law — not a squash, not a water ring).
                    const yy = frog.row === 0 ? HUD_H + 6 : rowMid(frog.row)
                    const g = 2 + 9 * (1 - p)
                    ctx.fillStyle = st.color
                    ctx.fillRect(frog.x - 10, yy - g - 4, 20, 4)
                    ctx.fillRect(frog.x - 10, yy + g, 20, 4)
                } else if (st.kind === 'lunge') {
                    // #12285 — the home gator's jaws close SIDEWAYS around the
                    // frog at the door: prongs from either side with white
                    // teeth — not the river row's vertical snap, not the bonk.
                    const yy = frog.row === 0 ? HUD_H + 6 : rowMid(frog.row)
                    const g = 2 + 9 * (1 - p)
                    ctx.fillStyle = st.color
                    ctx.fillRect(frog.x - g - 6, yy - 5, g + 4, 10)
                    ctx.fillRect(frog.x + 2, yy - 5, g + 4, 10)
                    ctx.fillStyle = '#e8f4e8'
                    ctx.fillRect(frog.x - g - 3, yy - 3, 2, 2)
                    ctx.fillRect(frog.x + g + 1, yy - 3, 2, 2)
                } else if (st.kind === 'splat') {
                    // off-board carry-off: a warm X that bursts at the bank edge
                    // — distinct from the water ring (#1508). The frog rides a log
                    // past the edge, so frog.x is off-canvas — clamp the burst to
                    // the shoreline so it is actually visible (#3703).
                    const yy = frog.row === 0 ? HUD_H + 6 : rowMid(frog.row)
                    const sx = bankEdgeX(frog.x)
                    const s = 4 + 9 * p
                    ctx.strokeStyle = st.color
                    ctx.beginPath()
                    ctx.moveTo(sx - s, yy - s); ctx.lineTo(sx + s, yy + s)
                    ctx.moveTo(sx + s, yy - s); ctx.lineTo(sx - s, yy + s)
                    ctx.stroke()
                } else if (st.kind === 'hole') {
                    // #9506 — the gap between homes: a dark hole opens in the
                    // grass band with debris flicking out. The water ring over
                    // land is gone (#1508's distinct-death law).
                    const yy = frog.row === 0 ? HUD_H + 6 : rowMid(frog.row)
                    ctx.fillStyle = 'rgba(3,12,5,0.85)'
                    ctx.fillRect(frog.x - (4 + 8 * p), yy - (2 + 4 * p), 8 + 16 * p, 4 + 8 * p)
                    ctx.fillStyle = st.color
                    for (let i = 0; i < 3; i++) {
                        const a = i * 2.1 + 0.6
                        ctx.fillRect(frog.x + Math.cos(a) * (6 + 10 * p) - 1,
                            yy + Math.sin(a) * (4 + 6 * p) - 1, 2, 2)
                    }
                } else if (st.kind === 'coil') {
                    // #12443 — the snake's coils close around the frog: jade
                    // rings tightening to the bite spot — not the river row's
                    // snap, not the water ring (#1508's distinct-death law).
                    const yy = frog.row === 0 ? HUD_H + 6 : rowMid(frog.row)
                    const r1 = 12 - 8 * p
                    ctx.strokeStyle = st.color
                    ctx.beginPath()
                    ctx.arc(frog.x, yy, r1, 0, Math.PI * 2)
                    ctx.stroke()
                    ctx.beginPath()
                    ctx.arc(frog.x, yy, Math.max(1, r1 - 4), 0, Math.PI * 2)
                    ctx.stroke()
                    ctx.fillStyle = '#0b2a12'
                    ctx.fillRect(frog.x - 2, yy - 2, 4, 4)
                } else if (st.kind === 'chomp') {
                    // #12443 — the otter's chomp: brown jaws with teeth close
                    // vertically at the spot — deeper and toothier than the
                    // gators' prongs, and never the home gator's sideways
                    // lunge nor the river row's snap (#1508).
                    const yy = frog.row === 0 ? HUD_H + 6 : rowMid(frog.row)
                    const g = 2 + 9 * (1 - p)
                    ctx.fillStyle = st.color
                    ctx.fillRect(frog.x - 8, yy - g - 5, 16, 5)
                    ctx.fillRect(frog.x - 8, yy + g, 16, 5)
                    ctx.fillStyle = '#e8f4e8'
                    ctx.fillRect(frog.x - 6, yy - g - 1, 2, 2)
                    ctx.fillRect(frog.x + 4, yy - g - 1, 2, 2)
                    ctx.fillRect(frog.x - 6, yy + g - 1, 2, 2)
                    ctx.fillRect(frog.x + 4, yy + g - 1, 2, 2)
                } else {
                    ctx.strokeStyle = st.color
                    ctx.beginPath()
                    ctx.arc(frog.x, rowMid(frog.row), 3 + 10 * p, 0, Math.PI * 2)
                    ctx.stroke()
                }
            }

            // #3692 — she hitches a ride: pink rider on the carrier's back
            // (gone the moment the frog dies — resetFrog drops frog.lady).
            if (frog.state === 'alive' && frog.lady)
                drawFrog(fx, fy - 8, 0.45, '#ff8fc4', '#d1468f')

            // ---- HUD ----
            ctx.fillStyle = '#000000'
            ctx.fillRect(0, 0, W, HUD_H)
            if (gs.players === 2) {
                // #3703 — duel seat identity: seat colors (P1 amber / P2 cyan)
                // carry the whole seat, a mini-frog on the row's seat color,
                // and only the active seat renders bright. At the handoff
                // (gs.banner > 0) the incoming seat's row blinks with the
                // banner — the same cadence as the PLAYER ${seat} tell.
                // #3692 §Scoring — five digits: the cabinet keeps only the last
                // five once 99,990 rolls over. The 1P rows stay byte-identical
                // (the 1P HUD is the identity floor).
                const pad5 = n => String(Math.max(0, n) % SCORE_WRAP).padStart(5, '0')
                const SEAT_COL = ['#ffe14d', '#4fc3f7']     // P1 amber / P2 cyan
                const SEAT_SHADE = ['#a67c1a', '#2b7ca6']
                const blinkOn = gs.banner > 0 && Math.floor(gs.banner / 20) % 2 === 0
                for (let seat = 1; seat <= 2; seat++) {
                    const i = seat - 1
                    const active = gs.player === seat
                    const bright = active && (gs.banner === 0 || blinkOn)
                    const y = seat === 1 ? 10 : 22
                    const icY = seat === 1 ? 7 : 19
                    ctx.globalAlpha = active ? (gs.banner === 0 || blinkOn ? 1 : 0.35) : 0.45
                    drawFrog(11, icY, 0.55, SEAT_COL[i], SEAT_SHADE[i])
                    drawPixelText(ctx, `P${seat}`, 20, y, 1, SEAT_COL[i])
                    drawPixelText(ctx, pad5(gs.scores[i]), 38, y, 1, bright ? '#ffffff' : '#8a8a8a')
                    ctx.globalAlpha = 1
                }
                drawPixelText(ctx, 'HI', 80, 10, 1, '#a9a9a9')
                drawPixelText(ctx, pad5(Math.max(gs.scores[0], gs.scores[1], hiScore)), 94, 10, 1, '#ffffff')
                drawPixelText(ctx, 'LV', 80, 22, 1, '#a9a9a9')
                drawPixelText(ctx, String(gs.level), 94, 22, 1, '#ffffff')
            } else {
                drawPixelText(ctx, 'SCORE', 6, 9, 1, '#a9a9a9')
                drawPixelText(ctx, 'HI-SCORE', 6, 21, 1, '#a9a9a9')
                drawPixelText(ctx, String(gs.score % SCORE_WRAP).padStart(5, '0'), 40, 9, 1, '#ffffff')
                drawPixelText(ctx, String(Math.max(gs.score, hiScore) % SCORE_WRAP).padStart(5, '0'), 60, 21, 1, '#ffffff')
                drawPixelText(ctx, 'LEVEL', 110, 9, 1, '#a9a9a9')
                drawPixelText(ctx, String(gs.level), 142, 9, 1, '#ffffff')
            }
            drawPixelText(ctx, 'TIME', 110, 21, 1, '#a9a9a9')
            const tw = 104
            ctx.fillStyle = '#333333'
            ctx.fillRect(138, 15, tw, 5)
            const frac = Math.max(0, gs.timeLeft / TIME_LIMIT)
            ctx.fillStyle = frac < 0.25 ? '#e0483f' : '#ffe14d'
            ctx.fillRect(138, 15, tw * frac, 5)
            // #3692 — lives right-aligned: the bonus frog at 20k (§Scoring)
            // would otherwise push a fourth icon off the frame edge.
            const livesX0 = Math.min(206, W - 8 - (gs.lives - 1) * 17)
            for (let i = 0; i < gs.lives; i++) drawFrog(livesX0 + i * 17, 7, 0.4)

            if (gs.levelFlash > 0 && Math.floor(gs.levelFlash / 15) % 2 === 0) {
                drawPixelText(ctx, `LEVEL ${gs.level - 1} COMPLETE  +1000`, W / 2, rowMid(MEDIAN_ROW) + 3, 1, '#ffe14d', 'center')
            }
            // #3676 — seat banner at a 2P handoff (and at duel start). #3703 —
            // both totals under the banner: an alternating arcade must show
            // either seat what the other seat stands on, not just the winner.
            if (gs.banner > 0 && !gs.attract && !gs.over && Math.floor(gs.banner / 20) % 2 === 0) {
                const bannerY = rowMid(MEDIAN_ROW)
                ctx.fillStyle = 'rgba(0,0,0,0.75)'
                ctx.fillRect(0, bannerY - 21, W, 48)
                // amber rails top and bottom — the handoff band reads as a banner
                ctx.fillStyle = '#ffe14d'
                ctx.fillRect(0, bannerY - 21, W, 2)
                ctx.fillRect(0, bannerY + 25, W, 2)
                const pad5 = n => String(Math.max(0, n) % SCORE_WRAP).padStart(5, '0')
                drawPixelText(ctx, `PLAYER ${gs.player}`, W / 2, bannerY - 3, 2, '#ffe14d', 'center')
                drawPixelText(ctx, `P1 ${pad5(gs.scores[0])}   P2 ${pad5(gs.scores[1])}`, W / 2, bannerY + 13, 1, '#9ee0a3', 'center')
            }

            if (gs.attract) {
                attractTick++
                ctx.fillStyle = DIM
                ctx.fillRect(0, HUD_H, W, H - HUD_H)
                for (const l of attractFrame(attractTick, W, H, HUD_H)) {
                    // #4276 art pass: dark notice plate under every attract line —
                    // on the flat 0.55 dim alone the glyphs shimmer against moving
                    // logs (papers-please #4033 idiom). Sits inside the same bands
                    // the rule-6 audit pins (estWidth is that audit's own metric).
                    // #6564: the plate boxes the true pixel extent, and the line
                    // itself draws in the game's glyph font — one language.
                    const pw = Math.min(W - 8, estWidth(l) + 10)
                    ctx.fillStyle = 'rgba(0,0,0,0.72)'
                    ctx.fillRect(l.x - pw / 2, l.y - l.size, pw, l.size * 1.45)
                    drawPixelText(ctx, l.text, l.x, l.y, l.scale, l.col, 'center')
                }
            } else if (gs.over) {
                ctx.fillStyle = 'rgba(0,0,0,0.6)'
                ctx.fillRect(0, HUD_H, W, H - HUD_H)
                drawPixelText(ctx, 'GAME OVER', W / 2, H / 2 - 14, 3, '#e0483f', 'center')
                if (gs.players === 2) {
                    // #3676 — the duel's verdict: both scores, highest wins (0 = draw).
                    const pad5 = n => String(Math.max(0, n) % SCORE_WRAP).padStart(5, '0')
                    drawPixelText(ctx, `P1 ${pad5(gs.scores[0])}   P2 ${pad5(gs.scores[1])}   LEVEL ${gs.level}`, W / 2, H / 2 + 6, 1, '#ffffff', 'center')
                    drawPixelText(ctx, gs.winner === 0 ? "IT'S A DRAW" : `PLAYER ${gs.winner} WINS`, W / 2, H / 2 + 22, 1, '#ffe14d', 'center')
                    if (Math.floor(Date.now() / 500) % 2 === 0)
                        drawPixelText(ctx, 'TAP OR PRESS ANY KEY', W / 2, H / 2 + 40, 1, '#ffe14d', 'center')
                } else {
                    drawPixelText(ctx, `SCORE ${gs.score}   LEVEL ${gs.level}`, W / 2, H / 2 + 6, 1, '#ffffff', 'center')
                    if (Math.floor(Date.now() / 500) % 2 === 0)
                        drawPixelText(ctx, 'TAP OR PRESS ANY KEY', W / 2, H / 2 + 28, 1, '#ffe14d', 'center')
                }
            }
        }

        // production report carries the seed (#1473)
        exposeFeedbackState(() => ({
            tick: gs.tickN, score: gs.score, done: gs.over, seed: seed, lives: gs.lives, level: gs.level,
        }))

        mountDbg({
            title: 'FROGGER',
            getState: () => [
                `score ${gs.score}  level ${gs.level}  lives ${gs.lives}  time ${gs.timeLeft}  over ${gs.over}`,
                `frog ${Math.round(gs.frog.x)},${gs.frog.row} state ${gs.frog.state} riding ${gs.frog.riding}`,
                `houses ${gs.houses.map(h => (h.filled ? 'F' : h.fly ? 'f' : '.')).join('')}  fly bonus live ${gs.houses.some(h => h.fly)}  homegator ${gs.houses.findIndex(h => h.gator)} ${gs.houses.some((h, i) => h.gator && homeGatorOut(gs, i)) ? 'OUT' : 'in'}`,
                `seed ${seed}  tick ${gs.tickN}  watching ${gs.watching}`,
                `2P ${gs.players === 2}  seat P${gs.player}  scores ${gs.scores.join('/')}  winner ${gs.winner}  freeze ${gs.freeze}`,
            ],
            actions: [
                { label: 'Hop up', run: () => simHop(gs, 0, -1) },
                { label: 'Force game over', run: () => { gs.lives = 1; gs.frog.state = 'alive'; simHop(gs, 0, 0); gs.timeLeft = 1; } },
                { label: 'Start 2P duel', run: () => startGame(2) },
                { label: 'Kill P1 seat (handoff)', run: () => { if (gs.players === 2 && gs.player === 1) { gs.lives = 1; gs.frog.state = 'alive'; gs.frog.cause = 'wall'; gs.frog.deadT = 2 } } },
            ],
        })

        return () => {
            window.removeEventListener('keydown', handleKeyDown)
            window.removeEventListener('resize', resize)
            canvas.removeEventListener('pointerdown', handlePointerDown)
            cancelAnimationFrame(animationFrameId)
            if (import.meta.env.DEV && window.__froggerTest) delete window.__froggerTest
            unexposeGame()
            unexposeFeedbackState()
            unmountDbg()
        }
    }, [])

    return (
        <div className="fixed inset-0 bg-black flex items-center justify-center p-4">
            <div ref={containerRef} className="relative w-full max-w-[420px] h-full max-h-[460px] flex items-center justify-center border-2 border-neutral-800 rounded-lg overflow-hidden shadow-2xl shadow-neutral-900 bg-black">
                <canvas ref={canvasRef} className="block" style={{ imageRendering: 'pixelated' }} />
                {paused && <PauseOverlay game={GAMES.find(g => g.label === 'FROGGER')} onResume={handleResume} />}
                {/* #1654: the discoverable WATCH line, before the first Y press. bottom:'24%' is the
                    harness-pinned clear-band-above-the-pad law (watchphonecheck) — do not "improve"
                    this without changing that check first (#3436). */}
                {attractUi && !paused && (
                    <div className="absolute inset-x-0 z-[70] flex flex-col items-center gap-2 pointer-events-none" style={{ bottom: '24%' }}>
                        <div className="text-emerald-200/70 font-mono text-[11px] tracking-widest">{WATCH_ATTRACT_HINT}</div>
                        <AttractWatchButton />
                    </div>
                )}
                {/* #1637 b25 — the planner crosses the roads and river; any key, pad push or tap takes over. */}
                {!attractUi && watching && <WatchToast className="fixed z-50" />}
                {!attractUi && !paused && (
                    <div className="fixed z-50 pointer-events-auto" style={{ top: 'calc(4.75rem + var(--sat, 0px))', right: 'calc(0.75rem + var(--sar, 0px) + var(--rail-w, 0px))' }}>
                        <WatchButton on={watching} />
                    </div>
                )}
            </div>
            {/* #12436 stickWell — the floating stick's zone is invisible at rest
                and this board is a near-black blue night; the opt-in floor
                (#11129/#11301, the SSX/GrindCity/LunarLander precedent) makes
                the steering surface findable before the first thumb lands. */}
            <VirtualControls visible={!paused} stickWell />
        </div>
    )
}

export default FroggerGame
