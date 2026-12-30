import React, { useEffect, useRef } from 'react'
import { audioController } from '../../utils/AudioController'
import PauseOverlay from '../../components/PauseOverlay'
import VirtualControls from '../../components/VirtualControls'
import { GAMES } from '../../config/games'
import { press, release, currentPad } from '../../utils/onePad'
import { MAP, COLS, ROWS, CELL_SIZE, FRUIT_POS, makePacman, stepPlayer, stepGhost, scaredSkin, makeFruitTracker, stepFruit, FRUIT_BLINK, fruitForRound, speedStage, energizerTicks, mazeCleared, briefForRound, CLEAR_FREEZE, BRIEF_TICKS, intermissionFrame, intermissionVariant, fruitEatTones, makeTunnelRumble, stepTunnelRumble, makeSiren, stepSiren, TOTAL_PELLETS, frighten, makeGhostChain, ghostChainEat, ghostChainReset, ghostEatTone, makeWaveTimer, stepWave, resetWave, waveMode, makeAttractDriver, resetAttractDriver, attractStep, makeExtraLife, stepExtraLife, resetExtraLife, EXTRA_LIFE_TONES, makeAlternate, alternateJoin, resetAlternate, alternateDeath, ALTERNATE_LIVES } from './move'
import { attractFrame, DIM, DOCK } from './attract.js'
import { exposeFeedbackState, unexposeFeedbackState, seedFromQuery, seedRng } from '../../utils/gameContract'
import { mountDbg, unmountDbg } from '../../utils/DebugKit'
import { fitStage } from '../../utils/fitCanvas'

// Touch devices have no arrow keys — the attract prompt must say TAP, not keys (#420).
const TOUCH = typeof window !== 'undefined' &&
    (window.matchMedia?.('(pointer: coarse)')?.matches === true || 'ontouchstart' in window)

// #7832 (art pass): the capture beat. On a catch the world stops for
// DEATH_TICKS while the wedge spin-collapses on the capture tile, then
// READY_TICKS of READY! before the respawn. Presentation only — no dice
// drawn, move.js never sees it, and the freeze rides the same phase precedent
// as the round lift (#3667), so the seed stream and the round-1 identity
// floor pass through untouched.
const DEATH_TICKS = 66 // spin-collapse (~1.1 s)
const READY_TICKS = 48 // READY! flash before respawn (~0.8 s)
const OVER_HOLD = 180 // #9546: GAME OVER holds ~3 s, then the ride returns to attract
const POPUP_TICKS = 60 // #9546: the value card rides ~1 s on the world clock, then fades

const PacmanGame = () => {
    const canvasRef = useRef(null)
    const containerRef = useRef(null)
    const [paused, setPaused] = React.useState(false)
    const pausedRef = useRef(false)

    // Resume callback
    const handleResume = () => {
        setPaused(false)
        pausedRef.current = false
        canvasRef.current?.focus()
    }

    useEffect(() => {
        const canvas = canvasRef.current
        const ctx = canvas.getContext('2d')
        let animationFrameId

        let isAttractMode = true
        let attractTick = 0

        // MAP DATA lives in ./move — the live copy is mutated as dots are eaten
        const map = MAP.map(row => [...row])

        // Entities
        const pacman = makePacman()
        const gs = { map, pacman, score: 0 }
        const fruitTr = makeFruitTracker() // bonus fruit (#1517)
        // #3677 item 1: tunnel-crawl rumble tracker (pure law in ./move)
        const rumbleTr = makeTunnelRumble()
        const sirenTr = makeSiren() // #9377: the background warble's pulse state
        // #5087: escalating ghost-chain tracker (pure arithmetic in ./move) —
        // 200/400/800/1600 across one energizer, reset by a new pellet (the
        // power branch below) and by death/restart (resetPositions).
        const ghostChain = makeGhostChain()
        // #5095: scatter/chase wave clock + the handicapped attract driver —
        // both pure in ./move; the wave rides gs so stepGhost sees the mode.
        const waveTr = makeWaveTimer()
        const attractTr = makeAttractDriver()
        // #9628: the 1UP tracker — one extra life at 7,000 points, once per
        // game (pure law in ./move; the door below pays it at the HUD edge)
        const extraLifeTr = makeExtraLife()
        // #9546 round 4: the cabinet's two-player alternate — the seat law is
        // pure in ./move; the keyboard seat and the announce ride here (Jon
        // 2026-10-11: two players is a desktop keyboard option, no second
        // on-screen touchpad — seat 2 lives on W/A/S/D).
        const altTr = makeAlternate()
        const p2Held = { up: false, down: false, left: false, right: false }
        gs.waveTr = waveTr // stepGhost reads the wave mode off gs (pure in ./move)

        let ghosts = [
            { id: 1, x: 13, y: 11, color: '#ff0000', path: [], progress: 0, speed: 0.08, state: 'chase', type: 'blinky', penTimer: 0, penGate: false },
            { id: 2, x: 13, y: 14, color: '#ffb8ff', path: [], progress: 0, speed: 0.075, state: 'pen', type: 'pinky', penTimer: 120, penGate: true },
            { id: 3, x: 12, y: 14, color: '#00ffff', path: [], progress: 0, speed: 0.07, state: 'pen', type: 'inky', penTimer: 360, penGate: true },
            { id: 4, x: 15, y: 14, color: '#ffb852', path: [], progress: 0, speed: 0.06, state: 'pen', type: 'clyde', penTimer: 600, penGate: true }
        ]

        let gameOver = false
        let lives = 3
        let deaths = 0 // #3679 — cumulative captures, the probe counts what sampling can miss
        // #3661: round number drives the fruit kind and the energizer decay
        // (the speed ladder rides the score). Human start resets to 1; a
        // cleared maze advances it.
        let round = 1
        // #3667 item 1: round-clear phases — 'freeze' (maze flash) then, every
        // round (#12400 — the arcade's story screen ran after every level),
        // 'brief' (the chase short) before the ladder climbs.
        let phase = ''
        let phaseT = 0
        // #7832: the capture beat — set on a catch, played out in update()
        // before the world steps again (see DEATH_TICKS above).
        let deathTr = null
        // #3667 item 3: stage-lift tell — a sweep + HUD pulse when the score
        // ladder climbs, so the speed-up is legible mid-play
        let lastStage = 0
        let stageFlash = 0
        let turnFlash = 0 // #9546: the seat hand-off announce window (READY beat)

        // ---------- world + seed (#1473 seed-param, batch 15) ----------
        // Every gameplay die (ghost wander, inky coin flip, attract picks) draws
        // from one seeded mulberry32 stream; the seed regenerates at every human
        // start and ?seed=N replays the exact ghost script.
        let seed = Math.floor(Math.random() * 1000000)
        let rand = seedRng(seed)
        let tickN = 0
        // #9546: the house high-score slot (arcade.pacman.top) — the cabinet's
        // chase, loaded once at mount, private-mode safe. Draw-side only: never
        // a sim field, never a dice draw, and the attract demo never writes it
        // (#9586's arcade.asteroids.top precedent).
        let topScore = 0
        try { topScore = Number(localStorage.getItem('arcade.pacman.top')) || 0 } catch { /* private mode */ }
        let overT = 0 // #9546: GAME OVER hold clock — the terminal waits, then the ride returns to attract
        // #9546: the cabinet's value cards — the eaten-ghost rung and the
        // fruit's price, posted where they fell. Draw-side only: the sim
        // never sees them, and no dice draw ever touches them.
        let popups = []

        const resetPositions = () => {
            Object.assign(pacman, makePacman())
            ghosts[0].x = 13; ghosts[0].y = 11; ghosts[0].state = 'chase'; ghosts[0].progress = 0; ghosts[0].penTimer = 0; ghosts[0].penGate = false;
            // #12396: the respawn re-arms the house's dot gates — the cabinet
            // re-stages the release with every life (dots ride through, so a
            // passed gate stays passed for the round). The stall trackers
            // restart with the fresh ride.
            ghosts[1].x = 13; ghosts[1].y = 14; ghosts[1].state = 'pen'; ghosts[1].progress = 0; ghosts[1].penTimer = 120; ghosts[1].penGate = true; ghosts[1].penStall = 0; ghosts[1].penSawDots = 0;
            ghosts[2].x = 12; ghosts[2].y = 14; ghosts[2].state = 'pen'; ghosts[2].progress = 0; ghosts[2].penTimer = 360; ghosts[2].penGate = true; ghosts[2].penStall = 0; ghosts[2].penSawDots = 0;
            ghosts[3].x = 15; ghosts[3].y = 14; ghosts[3].state = 'pen'; ghosts[3].progress = 0; ghosts[3].penTimer = 600; ghosts[3].penGate = true; ghosts[3].penStall = 0; ghosts[3].penSawDots = 0;
            // #5087: death (and restart, and the new-round path through
            // resetLevel) clears the ghost chain — the arcade counter starts
            // over with the respawn; only a fresh pellet re-arms the ladder.
            ghostChainReset(ghostChain)
            // #9546: the value cards clear with the respawn — the cabinet's
            // display never outlives the ride that earned it.
            popups = []
            // #5095: the arcade restarts the wave pattern when Pac is caught,
            // and the attract driver re-arms its dare with the fresh ride.
            resetWave(waveTr)
            resetAttractDriver(attractTr)
        }

        const resetLevel = () => {
            for (let r = 0; r < ROWS; r++) {
                for (let c = 0; c < COLS; c++) {
                    map[r][c] = MAP[r][c]
                }
            }
            wallContours = null  // recompute on next draw
            resetPositions()
            // new stage, new fruit schedule (#1517); a death (resetPositions)
            // does NOT reset it — the arcade fruit timer rides through lives
            fruitTr.pellets = 0; fruitTr.dropped = 0; fruitTr.fruit = null
        }

        // #9546: the terminal is a moment, not a dead end — after the hold the
        // machine hands itself back to the attract demo (coin-op: the cabinet
        // never waits for a player). A full reset: fresh map, fresh demo
        // driver, re-armed 1UP — everything a human start rebuilds.
        const returnToAttract = () => {
            isAttractMode = true
            gs.score = 0
            round = 1
            lives = 3
            resetExtraLife(extraLifeTr) // #9628: the next run starts with the 1UP armed
            gameOver = false
            overT = 0
            phase = ''; phaseT = 0
            deathTr = null // #7832: never resume mid-collapse
            lastStage = 0; stageFlash = 0
            resetAlternate(altTr) // #9546: the terminal re-arms single player
            turnFlash = 0
            resetLevel() // rebuilds map + positions + wave + attract driver + fruit
        }

        // #9546: one door for every human start — the attract key, the game-over
        // key and the DebugKit coin-up all rebuild the run the same way. The
        // cabinet's second coin slot: '2' seats the two-player alternate, any
        // other key the single-player run.
        const startRun = (twoPlayer) => {
            // every human start regenerates the seed (?seed=N wins) and
            // clears the run — the attract demo never spends the seed (#1473)
            seed = seedFromQuery(window.location.search) ?? Math.floor(Math.random() * 1000000)
            rand = seedRng(seed)
            round = 1 // #3661: a human start begins the ladder at round 1
            phase = ''; phaseT = 0 // #3667: never start mid-brief
            deathTr = null // #7832: nor mid-collapse
            lastStage = 0; stageFlash = 0; turnFlash = 0
            if (twoPlayer) alternateJoin(altTr) // #9546: seat 1 rides first
            else resetAlternate(altTr)
            resetLevel()
            gs.score = 0
            lives = 3
            resetExtraLife(extraLifeTr) // #9628: the fresh run re-arms the 1UP
            gameOver = false
            overT = 0 // #9546: the hold clock never rides into a fresh run
            isAttractMode = false
        }

        let viewWidth = 0, viewHeight = 0
        const resize = () => {
            if (containerRef.current && canvas) {
                // #4190 — the stage fits the viewport, not just the width cap:
                // `w-full max-w-[600px] aspect-[3/4]` grew to 600×800 on short
                // landscape windows and the flex-centered spill clipped the
                // SCORE/lives row under the shelf pills and the ROUND/fruit row
                // off-screen. fitStage caps width by height too (the p-4 shell
                // leaves −32px); portrait phones answer the same as before.
                const parent = containerRef.current.parentElement
                if (parent) {
                    const sw = fitStage(parent.clientWidth - 32, parent.clientHeight - 32)
                    if (sw > 0) {
                        containerRef.current.style.width = `${sw}px`
                        containerRef.current.style.height = `${sw * 4 / 3}px`
                    }
                }
                const { width, height } = containerRef.current.getBoundingClientRect()
                const dpr = window.devicePixelRatio || 1
                canvas.width = width * dpr
                canvas.height = height * dpr
                canvas.style.width = `${width}px`
                canvas.style.height = `${height}px`
                ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
                viewWidth = width
                viewHeight = height
            }
        }
        window.addEventListener('resize', resize)
        resize()

        const update = () => {
            tickN++
            if (pausedRef.current) return
            // #9546: the value cards ride the world clock like everything
            // else — each tick ages one, the spent ones fall away (phase
            // clocks included, so nothing survives into READY!).
            popups = popups.filter(p => --p.t > 0)
            // #3667 item 1: a round is lifting — the world stops stepping and
            // only the phase clock runs (WORLD ticks, dice-free: the seed
            // stream rides through the freeze/brief untouched).
            if (phase) {
                phaseT++
                if (phase === 'freeze' && phaseT >= CLEAR_FREEZE) {
                    if (briefForRound(round)) { phase = 'brief'; phaseT = 0 }
                    else { round++; resetLevel(); phase = ''; phaseT = 0 }
                } else if (phase === 'brief' && phaseT >= BRIEF_TICKS) {
                    round++ // the short ends — the ladder climbs
                    resetLevel()
                    phase = ''; phaseT = 0
                } else if (phase === 'ready' && phaseT >= READY_TICKS) {
                    phase = ''; phaseT = 0 // #7832: the flash ends — the ride begins
                }
                return
            }
            // #7832: the capture beat runs BEFORE the game-over gate — the
            // collapse plays even on the last life, and GAME OVER waits for it.
            if (deathTr) {
                deathTr.t++
                if (deathTr.t >= DEATH_TICKS) {
                    deathTr = null
                    if (!gameOver) {
                        resetPositions()
                        phase = 'ready'
                        phaseT = 0
                    }
                }
                return
            }
            if (gameOver) {
                // #9546: the terminal holds 3 s (OVER_HOLD), then the machine
                // hands itself back to the attract demo — the old random
                // self-restart resumed the SAME run with the score intact;
                // a coin-op cabinet never does that.
                overT++
                if (overT >= OVER_HOLD) returnToAttract()
                return
            }

            if (pacman.poweredUp) {
                pacman.powerTimer--
                if (pacman.powerTimer <= 0) {
                    pacman.poweredUp = false
                    ghosts.forEach(g => { if (g.state === 'scared') g.state = 'chase' })
                }
            }

            // PACMAN AI (attract) — the human path is the arcade input rules in ./move;
            // the demo's brain is the pure attractStep in ./move (#5095 item 3:
            // dare-window handicap so the capture + respawn beat keeps showing).
            if (isAttractMode && pacman.progress === 0) {
                const dir = attractStep(gs, ghosts, attractTr, rand)
                if (dir) pacman.nextDir = dir
                pacman.dir = pacman.nextDir || pacman.dir
            }

            // #472: arcade input — a held diagonal keeps the heading and pre-turns
            // the other axis, a 180 is instant, and the turn starts up to CORNER px
            // before the tile centre. One pad per tick (see ./move).
            // #9546: seat 2 of the alternate rides W/A/S/D; seat 1 (and every
            // single-player run) rides THE one pad — one source per tick.
            const op = isAttractMode ? null : (altTr.on && altTr.turn === 2 ? p2Held : currentPad('dpad'))
            const held = []
            if (op) {
                if (op.up) held.push({ x: 0, y: -1 })
                if (op.down) held.push({ x: 0, y: 1 })
                if (op.left) held.push({ x: -1, y: 0 })
                if (op.right) held.push({ x: 1, y: 0 })
            }
            const eaten = stepPlayer(gs, held)
            if (eaten === 'dot') {
                audioController.playTone(300 + rand() * 200, 0.05, 'triangle', 0.1)
                // #5095: the attract driver's dare windows arm on the ride's
                // dot count — driver-side bookkeeping, the sim never sees it.
                if (isAttractMode) attractTr.dots++
            } else if (eaten === 'power') {
                // #3661: from round 14 the pellet scores but nobody frightens —
                // stepPlayer already left poweredUp false, mirror that here.
                if (pacman.poweredUp) {
                    // #5087: the tables turn INSTANTLY — ./move.frighten flips
                    // every out-of-pen ghost on the spot (tunnel-locked ghosts
                    // hold their heading) and colours them scared; the ghost
                    // chain restarts at 200 with this pellet.
                    frighten(ghosts)
                    ghostChainReset(ghostChain)
                    audioController.playSweep(600, 800, 0.5, 'sine', 0.1)
                }
            }

            // #3667 item 1: LIVE maze clear — the round lifts the moment the
            // last pellet or energizer goes (pre-#3667 the loop only noticed a
            // clear through a game over). Dice-free path: no rand draw here.
            if (mazeCleared(map)) {
                phase = 'freeze'
                phaseT = 0
                audioController.playSweep(300, 900, 0.4, 'triangle', 0.15)
                return
            }

            // BONUS FRUIT (#1517) — drops at the 70th/170th pellet, lives ~10 s
            // on the world timer; the KIND and its value follow the round
            // (#3661). The attract demo never drops fruit.
            if (!isAttractMode) {
                const fruitPaid = stepFruit(fruitTr, eaten === 'dot' || eaten === 'power', pacman, {
                    eat: (kind) => {
                        // #3667 item 2: the arpeggio grows with the value
                        fruitEatTones(kind).forEach((f, i) =>
                            audioController.playTone(f, 0.09, 'square', 0.18, i * 0.07))
                    }
                }, round)
                gs.score += fruitPaid
                // #9546: the cabinet posts the fruit's price where it fell —
                // a draw-side value card, the sim never sees it.
                if (fruitPaid > 0) popups.push({
                    x: FRUIT_POS.x * CELL_SIZE + CELL_SIZE / 2,
                    y: FRUIT_POS.y * CELL_SIZE + CELL_SIZE / 2,
                    text: String(fruitPaid), t: POPUP_TICKS
                })
            }

            // GHOST AI — pure per-ghost step from ./move (seeded stream; see
            // move.js). Scoring, lives and the respawn stay here at the door.
            // gs (not a fresh literal) so the ghosts read the live score stage.
            // #5095: the wave clock advances ONCE per world tick (never per
            // ghost), so the scatter/chase phase is exact.
            stepWave(waveTr)
            // #12380 scout round 2: inky's vector ambush reads Blinky's tile
            // off gs — component-set like the waveTr, so hand-built replay
            // traces stay pure (a gs without ghosts falls back to Pac's tile).
            gs.ghosts = ghosts
            // #12396: the pen's dot gates read the round's eaten-dot counter
            // off gs — the same component-set channel (a hand-built gs without
            // it reads zero dots, and the stall budgets still empty the house).
            gs.dotsEaten = fruitTr.pellets
            ghosts.forEach(g => {
                stepGhost(g, gs, rand, {
                    eat: () => {
                        // #5087: the chain doubles the catch — 200, 400, 800,
                        // 1600 across one energizer (cap on the top rung; the
                        // pure tracker ./move pins the arithmetic).
                        // #5095 item 2: the tone climbs with the rung — the
                        // chain is audible, not just scoreable (n is already
                        // post-increment, so the rung is n-1, capped).
                        const paid = ghostChainEat(ghostChain)
                        gs.score += paid
                        // #9546: the cabinet posts the rung where the ghost
                        // fell — a draw-side value card at the ghost's drawn
                        // centre; the sim never sees it.
                        popups.push({
                            x: (g.x + (g.nextDir?.x || 0) * g.progress) * CELL_SIZE + CELL_SIZE / 2,
                            y: (g.y + (g.nextDir?.y || 0) * g.progress) * CELL_SIZE + CELL_SIZE / 2,
                            text: String(paid), t: POPUP_TICKS
                        })
                        audioController.playTone(ghostEatTone(ghostChain.n - 1), 0.1, 'square', 0.2)
                    },
                    hit: () => {
                        // #9546: the cabinet's display never outlives the ride —
                        // the value cards clear the instant Pac is caught.
                        popups = []
                        deaths++
                        lives--
                        if (lives <= 0) {
                            // #9546: the cabinet's seat law — in the alternate,
                            // P1's last death passes the seat (fresh lives, same
                            // maze, score carries); one player, or P2's last
                            // death, ends the ride.
                            const seat = alternateDeath(altTr)
                            if (seat === 'p2') {
                                lives = ALTERNATE_LIVES
                                turnFlash = 96 // announce the new seat across the READY beat
                            } else {
                                gameOver = true
                                lives = 3
                                overT = 0 // #9546: the hold clock starts with the terminal
                                // #9546: bank the chase at the terminal — the score is
                                // final at this instant; the attract demo never writes.
                                if (!isAttractMode && gs.score > topScore) {
                                    topScore = gs.score
                                    try { localStorage.setItem('arcade.pacman.top', String(topScore)) } catch { /* private mode */ }
                                }
                            }
                        }
                        audioController.playSweep(400, 100, 0.5, 'sawtooth', 0.2)
                        // #7832: the capture beat — freeze here and play the
                        // spin-collapse on the capture tile; the respawn and
                        // the READY! flash wait for it to end (update()).
                        deathTr = {
                            t: 0,
                            x: (pacman.x + pacman.dir.x * pacman.progress) * CELL_SIZE + CELL_SIZE / 2,
                            y: (pacman.y + pacman.dir.y * pacman.progress) * CELL_SIZE + CELL_SIZE / 2
                        }
                    }
                })
            })

            // #3677 item 1: tunnel-crawl audio — a low two-layer rumble pulses
            // while any ghost crawls the tunnel mouths (half speed is law in
            // ./move; this only makes it audible on a phone). Component-side
            // dressing: the sim, dice and round-1 identity are untouched.
            if (stepTunnelRumble(rumbleTr, ghosts)) {
                audioController.playFilteredNoise(0.5, 0.07, 320)
                audioController.playFilteredNoise(0.34, 0.045, 220, 0.18)
            }

            // #9377: THE SIREN — the arcade's background warble. The law is
            // pure in ./move (pitch + tempo climb with the eaten fraction, the
            // fright band while the energizer burns, silence once every ghost
            // is eyes); the component only answers each fire with one short
            // sweep of the warble's two tones — sim, dice and the round-1
            // identity floor never see it. Silent through the capture
            // collapse, the READY! flash and the round-lift machine, like the
            // cabinet.
            if (phase === '' && !deathTr && !gameOver) {
                const fire = stepSiren(sirenTr, {
                    dotsLeft: TOTAL_PELLETS - fruitTr.pellets,
                    dotsTotal: TOTAL_PELLETS,
                    power: pacman.poweredUp ? pacman.powerTimer : 0,
                    hunting: ghosts.some(g => g.state !== 'dead'),
                    round,
                })
                if (fire) {
                    const f = fire.up ? fire.freq : Math.round(fire.freq * 0.78)
                    audioController.playSweep(f, fire.up ? Math.round(f * 1.16) : Math.round(f * 0.9),
                        0.09, 'triangle', 0.05)
                }
            }

            // #3667 item 3: stage-lift tell — when the score ladder climbs,
            // one rising sweep plus a HUD pulse (the speed change itself is
            // stepPlayer/stepGhost law; this only makes it visible+audible).
            const stNow = speedStage(gs.score)
            if (stNow !== lastStage) {
                if (stNow > lastStage) {
                    stageFlash = 30
                    audioController.playSweep(500 + stNow * 120, 1100 + stNow * 180, 0.25, 'triangle', 0.12)
                }
                lastStage = stNow
            }
            if (stageFlash > 0) stageFlash--
            if (turnFlash > 0) turnFlash-- // #9546: the seat announce rides the same clock

            // #9628: THE 1UP — the cabinet pays one extra life at 7,000
            // points (the default dip-switch), once per game, with its chime.
            // The demo ride never pays it (#4190: the demo's score/lives are
            // not the player's); the human-start door re-arms the tracker
            // with the fresh run. One check per tick, after every scoring
            // door (dot, fruit, chain) has moved gs.score.
            if (!isAttractMode && stepExtraLife(extraLifeTr, gs.score)) {
                lives++
                EXTRA_LIFE_TONES.forEach((f, i) =>
                    audioController.playTone(f, 0.08, 'square', 0.2, i * 0.09))
            }
        }

        // Pre-compute wall contour loops once (recalculated on level reset)
        let wallContours = null
        let fieldGlow = null // #6000: cached seated-field ambient (map-space, dims constant)

        const computeContours = () => {
            const S = CELL_SIZE
            const isWall = (r, c) => r >= 0 && r < ROWS && c >= 0 && c < COLS && map[r][c] === 1

            // Collect all boundary edges as directed segments
            // Convention: wall is on the RIGHT side of the edge direction
            // Each edge has an index for O(1) used-tracking
            const edges = []
            const startMap = new Map() // "x,y" -> [{edge, idx}]

            for (let r = 0; r < ROWS; r++) {
                for (let c = 0; c < COLS; c++) {
                    if (!isWall(r, c)) continue
                    if (!isWall(r - 1, c)) {    // top: go right
                        const idx = edges.length
                        const e = { x1: c, y1: r, x2: c + 1, y2: r, dx: 1, dy: 0 }
                        edges.push(e)
                        const k = `${c},${r}`
                        if (!startMap.has(k)) startMap.set(k, [])
                        startMap.get(k).push({ edge: e, idx })
                    }
                    if (!isWall(r + 1, c)) {    // bottom: go left
                        const idx = edges.length
                        const e = { x1: c + 1, y1: r + 1, x2: c, y2: r + 1, dx: -1, dy: 0 }
                        edges.push(e)
                        const k = `${c + 1},${r + 1}`
                        if (!startMap.has(k)) startMap.set(k, [])
                        startMap.get(k).push({ edge: e, idx })
                    }
                    if (!isWall(r, c - 1)) {    // left: go up
                        const idx = edges.length
                        const e = { x1: c, y1: r + 1, x2: c, y2: r, dx: 0, dy: -1 }
                        edges.push(e)
                        const k = `${c},${r + 1}`
                        if (!startMap.has(k)) startMap.set(k, [])
                        startMap.get(k).push({ edge: e, idx })
                    }
                    if (!isWall(r, c + 1)) {    // right: go down
                        const idx = edges.length
                        const e = { x1: c + 1, y1: r, x2: c + 1, y2: r + 1, dx: 0, dy: 1 }
                        edges.push(e)
                        const k = `${c + 1},${r}`
                        if (!startMap.has(k)) startMap.set(k, [])
                        startMap.get(k).push({ edge: e, idx })
                    }
                }
            }

            // Chain into contour loops using right-hand turn priority
            // When arriving at a vertex from direction (dx,dy), the right-turn preference is:
            // turn right > go straight > turn left (to maintain consistent winding)
            const turnOrder = (inDx, inDy) => {
                // Given incoming direction, return outgoing directions in right-turn priority
                // Right turn from (1,0) is (0,1), from (0,1) is (-1,0), etc
                return [
                    { dx: -inDy, dy: inDx },   // right turn
                    { dx: inDx, dy: inDy },     // straight
                    { dx: inDy, dy: -inDx },    // left turn
                ]
            }

            const used = new Set()
            const contours = []

            for (let i = 0; i < edges.length; i++) {
                if (used.has(i)) continue
                const loop = []
                let curIdx = i
                let cur = edges[i]

                while (!used.has(curIdx)) {
                    used.add(curIdx)
                    loop.push(cur)

                    const endKey = `${cur.x2},${cur.y2}`
                    const candidates = startMap.get(endKey) || []
                    const preferred = turnOrder(cur.dx, cur.dy)

                    let found = false
                    for (const pref of preferred) {
                        for (const c of candidates) {
                            if (!used.has(c.idx) && c.edge.dx === pref.dx && c.edge.dy === pref.dy) {
                                cur = c.edge
                                curIdx = c.idx
                                found = true
                                break
                            }
                        }
                        if (found) break
                    }
                    if (!found) {
                        // Fallback: any unused edge
                        for (const c of candidates) {
                            if (!used.has(c.idx)) {
                                cur = c.edge
                                curIdx = c.idx
                                found = true
                                break
                            }
                        }
                    }
                    if (!found) break
                }

                if (loop.length >= 3) {
                    const vertices = loop.map(e => ({ x: e.x1 * S, y: e.y1 * S }))
                    contours.push(vertices)
                }
            }

            wallContours = contours
        }

        const drawWalls = (ctx, stroke) => {
            if (!wallContours) computeContours()

            const S = CELL_SIZE
            const R = S * 0.4 // corner radius

            const traceContours = () => {
                ctx.beginPath()
                for (const verts of wallContours) {
                    const n = verts.length
                    if (n < 3) continue

                    // Start at the midpoint of the first edge
                    const firstMid = {
                        x: (verts[0].x + verts[1].x) / 2,
                        y: (verts[0].y + verts[1].y) / 2
                    }
                    ctx.moveTo(firstMid.x, firstMid.y)

                    for (let i = 1; i <= n; i++) {
                        const curr = verts[i % n]
                        const next = verts[(i + 1) % n]
                        const mid = { x: (curr.x + next.x) / 2, y: (curr.y + next.y) / 2 }
                        ctx.arcTo(curr.x, curr.y, mid.x, mid.y, R)
                        ctx.lineTo(mid.x, mid.y)
                    }
                    ctx.closePath()
                }
            }

            ctx.lineCap = 'round'
            ctx.lineJoin = 'round'

            // #5996 (art pass, gap 1): the maze is LIT, not drawn — CRT phosphor
            // bloom. Two soft wide low-alpha passes under the crisp stroke give the
            // blue lines their arcade-tube halo; the destination-out cutout below
            // still punches the black gap, so the era's double-line identity, the
            // geometry and the freeze-flash colour all ride unchanged. Draw-side
            // only — the sim never sees it.
            const base = stroke || '#2121ff'
            ctx.save()
            ctx.strokeStyle = base
            traceContours()
            ctx.globalAlpha = 0.17
            ctx.lineWidth = 9
            ctx.stroke()
            ctx.globalAlpha = 0.26
            ctx.lineWidth = 5
            ctx.stroke()
            ctx.restore()

            // Pass 1: Blue wall outline
            ctx.strokeStyle = stroke || '#2121ff'
            ctx.lineWidth = 3
            traceContours()
            ctx.stroke()

            // Pass 2: Cut out center for double-line effect
            ctx.save()
            ctx.globalCompositeOperation = 'destination-out'
            ctx.strokeStyle = 'black'
            ctx.lineWidth = 1
            traceContours()
            ctx.stroke()
            ctx.restore()

            // Ghost house gate (#5415): the arcade draws ONE continuous pink
            // band across the house opening, sitting on the house top line —
            // not per-tile dashes floating inside the pen. Merge horizontal
            // runs of door tiles into a single bar centered on the row's top
            // edge, the same line the contour stroke runs along at the
            // opening, 3px like the wall stroke so it replaces the blue there.
            //
            // #10081 (art pass round 2, gap 1): the gate now carries the
            // field's OWN shade language instead of sitting on it flat — the
            // same two-pass phosphor bloom the walls ride (#5996) and a
            // two-tone shade band under the bright core (the #6716 ghostShade
            // law: the structure's own hue, darkened), round caps like the
            // wall strokes. The gate was the only un-shaded structure in the
            // play view; now one stroke language spans the whole frame.
            // Draw-side only — the sim never sees it.
            ctx.lineCap = 'round'
            for (let r = 0; r < ROWS; r++) {
                let c = 0
                while (c < COLS) {
                    if (map[r][c] !== 4) { c++; continue }
                    const c0 = c
                    while (c < COLS && map[r][c] === 4) c++
                    const y = r * S
                    const x0 = c0 * S
                    const x1 = c * S
                    // bloom: the wall's two soft passes, in the gate's hue
                    ctx.save()
                    ctx.strokeStyle = '#ffb8ff'
                    ctx.globalAlpha = 0.13
                    ctx.lineWidth = 9
                    ctx.beginPath(); ctx.moveTo(x0, y); ctx.lineTo(x1, y); ctx.stroke()
                    ctx.globalAlpha = 0.2
                    ctx.lineWidth = 5
                    ctx.stroke()
                    ctx.restore()
                    // shade band: the gate's own hue darkened (#6716 law),
                    // 5px so a 1px rim peeks above and below the 3px core
                    ctx.strokeStyle = ghostShade('#ffb8ff', 0.5)
                    ctx.lineWidth = 5
                    ctx.beginPath(); ctx.moveTo(x0, y); ctx.lineTo(x1, y); ctx.stroke()
                    // bright core: the same 3px the old flat bar carried
                    ctx.strokeStyle = '#ffb8ff'
                    ctx.lineWidth = 3
                    ctx.beginPath(); ctx.moveTo(x0, y); ctx.lineTo(x1, y); ctx.stroke()
                }
            }
        }

        // #5063 (art pass, gap 1): the wedge gets its face. ONE dark bead on
        // the head side of the mouth axis, rotated with the heading the way a
        // rotated sprite set rotates (the bead sits 0.62 rad back from the
        // mouth axis), so the hero reads as a character at a glance and the
        // mouth is no longer the only tell. Original code art — our own bead,
        // nothing traced. One helper, one stroke language: play wedge, life
        // icons, brief glyph. Draw-side only; the sim never sees it.
        const drawPacEye = (ctx, px, py, angle, r) => {
            // The bead sits 0.62 rad off the mouth axis. Right/up/down rotate
            // the bead with the heading; LEFT MIRRORS it (the sprite set
            // mirrors the left-facing glyph instead of rotating it), so the
            // bead stays on the head side in all four directions.
            const ea = angle === Math.PI ? angle + 0.62 : angle - 0.62
            ctx.fillStyle = '#000000'
            ctx.beginPath()
            ctx.arc(px + Math.cos(ea) * r * 0.52, py + Math.sin(ea) * r * 0.52, r * 0.2, 0, Math.PI * 2)
            ctx.fill()
        }

        // #6716 (art pass, gap 1): the ghost's own hue, darkened — the two-tone
        // shade and outline below stay inside the sprite's palette family, so
        // the silhouette lifts without importing a colour the cabinet never had.
        const ghostShade = (hex, f) => {
            const n = parseInt(hex.slice(1), 16)
            return `rgb(${Math.round(((n >> 16) & 255) * f)},${Math.round(((n >> 8) & 255) * f)},${Math.round((n & 255) * f)})`
        }

        const drawGhost = (ctx, x, y, color, state, dir, powerTimer) => {
            ctx.save()
            ctx.translate(x + CELL_SIZE / 2, y + CELL_SIZE / 2)
            if (state === 'dead') {
                // eyes-only ghost heading home: the pupils LOOK along the direction
                // of travel — the arcade's dead-ghost direction cue (#1517)
                const ex = dir?.x * 1.2 || 0
                const ey = dir?.y * 1.2 || 0
                ctx.fillStyle = 'white'
                ctx.beginPath()
                ctx.arc(-4, -2, 3, 0, Math.PI * 2); ctx.fill()
                ctx.arc(4, -2, 3, 0, Math.PI * 2); ctx.fill()
                ctx.fillStyle = 'black'
                ctx.beginPath()
                ctx.arc(-4 + ex, -2 + ey, 1, 0, Math.PI * 2); ctx.fill()
                ctx.arc(4 + ex, -2 + ey, 1, 0, Math.PI * 2); ctx.fill()
                ctx.restore()
                return
            }
            const skin = state === 'scared' ? scaredSkin(powerTimer) : null
            if (state === 'scared') {
                ctx.fillStyle = skin === 'white' ? 'white' : '#2121ff'
                ctx.strokeStyle = skin === 'white' ? '#ff0000' : 'white'
            } else {
                ctx.fillStyle = color
                ctx.strokeStyle = 'white'
            }
            // #4193 (ART.md bar #2 — everything that moves animates): the hem
            // zigzag flips which teeth hang low while ghosts roam — a 2-frame
            // flap keyed off WORLD ticks, so a paused frame freezes mid-step like
            // every other world animation and replays stay deterministic. The
            // dead state above and the scared face below are untouched.
            // #6716 (art pass, gap 1): the teeth deepen to 2 px — the 1 px flap
            // was sub-pixel at play scale and the skirt never read.
            const hemY = Math.floor(tickN / 12) % 2 ? [6, 4, 6, 4, 6] : [4, 6, 4, 6, 4]
            const bodyPath = () => {
                ctx.beginPath()
                ctx.arc(0, -2, 6, Math.PI, 0)
                ctx.lineTo(6, 6)
                let hemX = 4
                for (const hy of hemY) { ctx.lineTo(hemX, hy); hemX -= 2 }
                ctx.lineTo(-6, 6)
                ctx.lineTo(-6, -2)
                ctx.closePath()
            }
            bodyPath()
            ctx.fill()
            if (state !== 'scared') {
                // #6716 (art pass, gap 1): the silhouette holds at play scale — a
                // two-tone lower band in the hue's own dark shade, clipped to the
                // body, under a 1 px outline in the same shade. Flat fill and the
                // palette family untouched; the scared face and dead eyes keep
                // their own language. Draw-side only; the sim never sees it.
                ctx.save()
                bodyPath()
                ctx.clip()
                ctx.fillStyle = ghostShade(color, 0.62)
                ctx.fillRect(-6, 1, 12, 6)
                ctx.restore()
                bodyPath()
                ctx.strokeStyle = ghostShade(color, 0.45)
                ctx.lineWidth = 1
                ctx.stroke()
            }

            if (state === 'scared') {
                ctx.fillStyle = skin === 'white' ? 'black' : 'white'
                ctx.fillRect(-3, -2, 2, 2); ctx.fillRect(1, -2, 2, 2)
                ctx.beginPath();
                ctx.moveTo(-3, 2); ctx.lineTo(-1, 0); ctx.lineTo(1, 2); ctx.lineTo(3, 0);
                ctx.stroke()
            } else {
                ctx.fillStyle = 'white'
                ctx.beginPath()
                ctx.arc(-2.5, -3, 2.5, 0, Math.PI * 2); ctx.fill()
                ctx.arc(2.5, -3, 2.5, 0, Math.PI * 2); ctx.fill()
                ctx.fillStyle = 'black'
                let lx = dir?.x * 1.5 || 0
                let ly = dir?.y * 1.5 || 0
                ctx.beginPath()
                ctx.arc(-2.5 + lx, -3 + ly, 1.2, 0, Math.PI * 2); ctx.fill()
                ctx.arc(2.5 + lx, -3 + ly, 1.2, 0, Math.PI * 2); ctx.fill()
            }
            ctx.restore()
        }

        // Per-kind bonus fruit art (#3661) — original synth, one visual family:
        // cherry pair → strawberry → peach → galaxian → bell → key. Each sits
        // inside the ~14px cell around (fx, fy), blinking handled by the caller.
        const drawFruit = (ctx, fx, fy, kind) => {
            if (kind === 'strawberry') {
                ctx.fillStyle = '#ff3050'
                ctx.beginPath()
                ctx.moveTo(fx, fy + 6)
                ctx.quadraticCurveTo(fx - 6, fy + 1, fx - 4, fy - 3)
                ctx.quadraticCurveTo(fx, fy - 5.5, fx + 4, fy - 3)
                ctx.quadraticCurveTo(fx + 6, fy + 1, fx, fy + 6)
                ctx.fill()
                ctx.fillStyle = '#ffd8a0'
                for (const [sx, sy] of [[-2, -1], [1, 0], [-1, 2], [2.5, -2], [0, -3], [3, 1], [-3, 1]]) ctx.fillRect(fx + sx, fy + sy, 1, 1)
                ctx.fillStyle = '#30c030'
                ctx.beginPath(); ctx.ellipse(fx, fy - 4.5, 4.2, 1.6, 0, 0, Math.PI * 2); ctx.fill()
                ctx.strokeStyle = '#208020'; ctx.lineWidth = 1
                ctx.beginPath(); ctx.moveTo(fx, fy - 4.5); ctx.lineTo(fx + 1.5, fy - 7.5); ctx.stroke()
                return
            }
            if (kind === 'peach') {
                ctx.fillStyle = '#ffb060'
                ctx.beginPath(); ctx.arc(fx - 2, fy + 1, 4.2, 0, Math.PI * 2); ctx.fill()
                ctx.beginPath(); ctx.arc(fx + 2.4, fy + 1, 4.2, 0, Math.PI * 2); ctx.fill()
                ctx.strokeStyle = '#d07030'; ctx.lineWidth = 1
                ctx.beginPath(); ctx.moveTo(fx + 0.4, fy - 2.5); ctx.quadraticCurveTo(fx - 0.6, fy + 1, fx + 0.4, fy + 4.5); ctx.stroke()
                ctx.fillStyle = '#30c030'
                ctx.beginPath(); ctx.ellipse(fx + 3, fy - 5, 3, 1.4, -0.4, 0, Math.PI * 2); ctx.fill()
                return
            }
            if (kind === 'galaxian') {
                ctx.fillStyle = '#40a0ff'
                ctx.fillRect(fx - 6.5, fy - 1, 4, 3); ctx.fillRect(fx + 2.5, fy - 1, 4, 3)
                ctx.fillStyle = '#e8e8ff'
                ctx.beginPath(); ctx.moveTo(fx, fy - 6); ctx.lineTo(fx + 2.6, fy + 2); ctx.lineTo(fx - 2.6, fy + 2); ctx.closePath(); ctx.fill()
                ctx.fillStyle = '#ff3030'
                ctx.fillRect(fx - 1, fy - 6, 2, 2.5)
                return
            }
            if (kind === 'bell') {
                ctx.fillStyle = '#ffd23f'
                ctx.beginPath(); ctx.arc(fx, fy, 5.5, Math.PI, 0); ctx.lineTo(fx + 5.5, fy + 3.5); ctx.lineTo(fx - 5.5, fy + 3.5); ctx.closePath(); ctx.fill()
                ctx.fillStyle = '#c8901c'
                ctx.fillRect(fx - 6.5, fy + 3.5, 13, 1.8)
                ctx.beginPath(); ctx.arc(fx, fy + 5.8, 1.4, 0, Math.PI * 2); ctx.fill()
                return
            }
            if (kind === 'key') {
                ctx.strokeStyle = '#e8d060'; ctx.lineWidth = 2
                ctx.beginPath(); ctx.arc(fx - 3.2, fy, 2.6, 0, Math.PI * 2); ctx.stroke()
                ctx.beginPath()
                ctx.moveTo(fx - 0.6, fy); ctx.lineTo(fx + 6, fy)
                ctx.moveTo(fx + 3.5, fy); ctx.lineTo(fx + 3.5, fy + 3)
                ctx.moveTo(fx + 6, fy); ctx.lineTo(fx + 6, fy + 3)
                ctx.stroke()
                return
            }
            // cherry (#1517) — two red orbs, joined stems, a leaf. Default kind.
            ctx.strokeStyle = '#00c000'
            ctx.lineWidth = 1.5
            ctx.beginPath()
            ctx.moveTo(fx - 4, fy + 2)
            ctx.quadraticCurveTo(fx - 1, fy - 7, fx + 2, fy - 8)
            ctx.moveTo(fx + 4, fy + 2)
            ctx.quadraticCurveTo(fx + 3, fy - 5, fx + 2, fy - 8)
            ctx.stroke()
            ctx.fillStyle = '#30d030'
            ctx.beginPath()
            ctx.ellipse(fx + 4, fy - 8, 3, 1.5, -0.4, 0, Math.PI * 2)
            ctx.fill()
            ctx.fillStyle = '#ff2020'
            ctx.beginPath()
            ctx.arc(fx - 4, fy + 2, 3.5, 0, Math.PI * 2)
            ctx.arc(fx + 4, fy + 2, 3.5, 0, Math.PI * 2)
            ctx.fill()
            ctx.fillStyle = '#ff9090'
            ctx.beginPath()
            ctx.arc(fx - 5, fy + 1, 1, 0, Math.PI * 2)
            ctx.arc(fx + 3, fy + 1, 1, 0, Math.PI * 2)
            ctx.fill()
        }

        // #3667 item 1: the intermission short — OUR Pac runs down OUR Blinky
        // on an open road. #12429: the panel cycles by the round —
        // intermissionFrame(phaseT, intermissionVariant(round)): pure,
        // tick-scripted, dice-free, so the run never repeats the same short.
        // #12434 gap 1: the cycle carries a fourth panel — the text story
        // screen the era led with. Original art — our own glyphs and our own
        // words, no original sprites or story text; the shorts are wordless
        // except one caption.
        const drawBrief = (ctx, w, h) => {
            ctx.fillStyle = '#04061c'
            ctx.fillRect(0, 0, w, h)
            const f = intermissionFrame(phaseT, intermissionVariant(round))
            // #12434 gap 1 (scout read, gpu3090): the road was a strip floating
            // in a void — the sky above and the ground below the road line were
            // the same flat navy, so the actors read as marionettes on a ribbon.
            // Seat the scene in the #6000 language: a faint cool phosphor-family
            // horizon glow rises to the road (drawn before the night sky so the
            // stars stay crisp), and below the road lip the ground falls a tone
            // darker under a curb edge. Draw-side only — the frame data
            // (intermissionFrame) and its pins are untouched.
            const glowTop = h * 0.54 - 140
            const glow = ctx.createLinearGradient(0, glowTop, 0, h * 0.54 - 30)
            glow.addColorStop(0, 'rgba(33,33,255,0)')
            glow.addColorStop(1, 'rgba(33,33,255,0.10)')
            ctx.fillStyle = glow
            ctx.fillRect(0, glowTop, w, h * 0.54 - 30 - glowTop)
            // #12627 item 1: the fixed sky rides EVERY panel — one night across
            // the whole cycle. The night panel's crescent + star crosses read
            // intentional, but the hop, reversal and story panels sat under bare
            // voids / type-on-field, so one panel was decorated and the rest
            // read unfinished (#12434's scout #4). Hoisted out of the f.night
            // branch, drawn after the horizon glow (stars stay crisp) and before
            // every branch, so the story's type lands on the same night as the
            // runs. Draw-only: intermissionFrame and its pins are untouched —
            // the frame data carries no sky; the draw owns it.
            ctx.fillStyle = '#cdd6ff'
            for (const [sx, sy] of [[0.12, 0.10], [0.30, 0.17], [0.52, 0.08], [0.70, 0.15], [0.90, 0.10]]) {
                ctx.fillRect(sx * w - 1, sy * h - 3, 2, 6)
                ctx.fillRect(sx * w - 3, sy * h - 1, 6, 2)
            }
            ctx.fillStyle = '#e8ecff' // crescent: a lit disc, the sky bites out of it
            ctx.beginPath()
            ctx.arc(w * 0.82, h * 0.15, 13, 0, Math.PI * 2)
            ctx.fill()
            ctx.fillStyle = '#04061c'
            ctx.beginPath()
            ctx.arc(w * 0.82 + 6, h * 0.15 - 4, 11, 0, Math.PI * 2)
            ctx.fill()
            if (f.story) { // #12434 gap 1 (scout-named top gap): the text story
                // screen — the era's cabinets led with type between levels, and
                // the palette already carries it. Four lines in the run's own
                // voice (never the cabinet's story text), each revealed on the
                // world clock a quarter of the short in; the type IS the panel —
                // no road, no actors, no bottom caption (the title carries it).
                // Draw-only: storyFrame is pure and its pins own the law.
                const lines = [
                    `ROUND ${round} CLEARED`,
                    'THE MAZE COOLS UNDER ITS LIGHTS.',
                    'THE CHASERS DREAM OF THE ROAD.',
                    `ROUND ${round + 1} RUNS FASTER.`,
                ]
                ctx.textAlign = 'center'
                ctx.textBaseline = 'middle'
                for (let i = 0; i < f.story; i++) {
                    const age = phaseT - i * (BRIEF_TICKS / 4) // tick age since the line's reveal
                    const a = Math.min(1, Math.max(0, age / 14)) // 14-tick fade, world clock
                    ctx.globalAlpha = a
                    ctx.fillStyle = i === 0 ? '#cdd6ff' : '#9aa4b2'
                    ctx.font = i === 0 ? '16px monospace' : '12px monospace'
                    ctx.fillText(lines[i], w / 2, h * (i === 0 ? 0.32 : 0.44 + (i - 1) * 0.08))
                }
                ctx.globalAlpha = 1
                return
            }
            const roadY = h * 0.54
            ctx.fillStyle = '#101a33'
            ctx.fillRect(0, roadY - 30, w, 60)
            ctx.fillStyle = '#42527a'
            for (let dx = 8; dx < w; dx += 36) ctx.fillRect(dx, roadY + 26, 18, 2)
            // the ground below the lip: a tone darker than the sky, curb-lit so
            // the road rests on a surface (the void read is gone at both scales)
            ctx.fillStyle = '#020409'
            ctx.fillRect(0, roadY + 30, w, h - roadY - 30)
            ctx.fillStyle = 'rgba(66,82,122,0.45)'
            ctx.fillRect(0, roadY + 30, w, 2)
            if (f.pellet) { // #12429 panel 2: the energizer waits mid-road, pulsing
                const px = w * 0.5
                const py = roadY - 10
                // #12434 gap 2: the halo used to be a flat alpha disc — a hard-
                // edged, desaturated ring on the dark road (the "gray donut"
                // read, both scales). The maze energizer (#6000) already carries
                // the family: a radial falloff with the mid stop OUTSIDE the
                // crisp core, so the visible annulus is light, not a disc. Same
                // law here, and the pulse now owns the light: a warm pool spills
                // over the road it sits on — the look page says the maze is the
                // light source, so the pulsing energizer is the brightest thing
                // in its panel. Draw-only: pelletPulse and every pin untouched.
                const pulse = f.pelletPulse
                // the pool: wide, soft, warm — light falling on the road band
                const pool = ctx.createRadialGradient(px, py + 6, 2, px, py + 6, 36 + pulse * 8)
                pool.addColorStop(0, `rgba(255, 244, 160, ${0.16 + 0.12 * pulse})`)
                pool.addColorStop(0.6, `rgba(255, 230, 120, ${0.07 + 0.06 * pulse})`)
                pool.addColorStop(1, 'rgba(255, 230, 120, 0)')
                ctx.fillStyle = pool
                ctx.beginPath()
                ctx.ellipse(px, py + 8, 42 + pulse * 10, 15, 0, 0, Math.PI * 2)
                ctx.fill()
                // the halo: radial falloff, mid stop outside the core circle
                const hr = 15 + pulse * 5
                const a = 0.42 + 0.3 * pulse
                const halo = ctx.createRadialGradient(px, py, 1, px, py, hr)
                halo.addColorStop(0, `rgba(255, 255, 205, ${a})`)
                halo.addColorStop(0.55, `rgba(255, 250, 150, ${a * 0.5})`)
                halo.addColorStop(1, 'rgba(255, 250, 150, 0)')
                ctx.fillStyle = halo
                ctx.beginPath()
                ctx.arc(px, py, hr, 0, Math.PI * 2)
                ctx.fill()
                // the crisp core — the energizer's identity disc, yellow as the
                // cabinet's power pellet
                ctx.fillStyle = '#ffff00'
                ctx.beginPath()
                ctx.arc(px, py, 5.5 + pulse * 2, 0, Math.PI * 2)
                ctx.fill()
                // the hot kernel: a white centre so the core reads as a light
                // source, not a flat disc
                ctx.fillStyle = `rgba(255, 255, 240, ${0.7 + 0.3 * pulse})`
                ctx.beginPath()
                ctx.arc(px, py, 2.2 + pulse * 0.8, 0, Math.PI * 2)
                ctx.fill()
            }
            const bx = f.blinkyX * w
            // shadow + Pac first so the ghost reads on top during the leap-back
            ctx.fillStyle = `rgba(255,255,255,${0.10 + 0.12 * (1 - f.hop)})`
            ctx.beginPath()
            ctx.ellipse(f.pacX * w, roadY - 4, 9 + f.hop * 5, 2.5, 0, 0, Math.PI * 2)
            ctx.fill()
            ctx.fillStyle = '#ffff00'
            const mo = 0.18 + 0.22 * Math.abs(Math.sin(phaseT / 5))
            ctx.beginPath()
            ctx.arc(f.pacX * w, roadY - 14 - f.hop * 30, CELL_SIZE / 2 + 6, mo, Math.PI * 2 - mo)
            ctx.lineTo(f.pacX * w, roadY - 14 - f.hop * 30)
            ctx.fill()
            drawPacEye(ctx, f.pacX * w, roadY - 14 - f.hop * 30, 0, CELL_SIZE / 2 + 6)
            ctx.save()
            ctx.translate(bx, roadY - 10 - (f.blinkyTilt ? 3 : 0))
            if (f.blinkyTilt) ctx.rotate(Math.PI / 2.4) // tripped — tumbling sideways
            ctx.scale(2.4, 2.4)
            drawGhost(ctx, -CELL_SIZE / 2, -CELL_SIZE / 2, '#ff0000',
                f.scared ? 'scared' : 'chase', { x: f.ghostDir || 1, y: 0 }, f.scared ? 999 : 0)
            ctx.restore()
            if (f.stars) { // tick-twinkled dazed stars, dice-free
                ctx.fillStyle = '#ffd54a'
                for (const [ox, oy] of [[-14, -22], [12, -28], [0, -34]]) {
                    ctx.fillRect(bx + ox - 1, roadY + oy - 3, 2, 7)
                    ctx.fillRect(bx + ox - 3, roadY + oy - 1, 7, 2)
                }
            }
            ctx.fillStyle = '#9aa4b2'
            ctx.font = '12px monospace'
            ctx.textAlign = 'center'
            ctx.fillText(`ROUND ${round} CLEARED — ROUND ${round + 1} IS FASTER`, w / 2, h - 22)
        }

        const draw = () => {
            ctx.fillStyle = '#000000'
            ctx.fillRect(0, 0, viewWidth, viewHeight)

            const mapWidth = COLS * CELL_SIZE
            const mapHeight = ROWS * CELL_SIZE
            const scale = Math.min(viewWidth / mapWidth, viewHeight / mapHeight) * 0.95

            ctx.save()
            ctx.translate((viewWidth - mapWidth * scale) / 2, (viewHeight - mapHeight * scale) / 2)
            ctx.scale(scale, scale)

            if (phase === 'brief') {
                drawBrief(ctx, mapWidth, mapHeight)
            } else {
            // #6000 (art residual, gap 2): the field is SEATED, not void — a
            // faint cool ambient pools under the maze so the lit walls rest on
            // a surface instead of floating on #000. One radial gradient in the
            // wall-bloom's phosphor family; corners fall back to pure black, so
            // the board reads as a tube-lit cabinet at a glance. Draw-side only.
            if (!fieldGlow) {
                fieldGlow = ctx.createRadialGradient(
                    mapWidth / 2, mapHeight / 2, mapHeight * 0.08,
                    mapWidth / 2, mapHeight / 2, mapWidth * 0.6)
                // #10995 rung-7 pass: the pool was declared but below perception
                // on a black tube (0.18/0.09 read as nothing). Stronger core and
                // mid stop in the same phosphor family, corners still pure black:
                // the cabinet's tube light now seats the maze at a glance.
                // #11990 rung-7 pass: measured, still below perception — the
                // inner field averaged RGB(5,5,23) against an outer ring of
                // (2,1,6), so the tube read as void and the maze floated. The
                // seat now carries a lit-glass plateau (core 0.55, mid 0.32 at
                // 0.55 of the radius) in the same phosphor family: inner field
                // measures ~RGB(9,9,34) against the outer ring's (2,2,6), walls and dots still an order of
                // magnitude brighter, corners still pure black.
                fieldGlow.addColorStop(0, 'rgba(60, 60, 170, 0.55)')
                fieldGlow.addColorStop(0.55, 'rgba(36, 36, 128, 0.32)')
                fieldGlow.addColorStop(1, 'rgba(0, 0, 0, 0)')
            }
            ctx.fillStyle = fieldGlow
            ctx.fillRect(0, 0, mapWidth, mapHeight)

            drawWalls(ctx, phase === 'freeze' && Math.floor(phaseT / 15) % 2 === 0 ? '#e8ecff' : null)

            // #12667: the stage-lift tell (#3667 item 3's residual) also frames
            // the maze edge — the second place the eye actually is while the
            // speed ladder climbs. A thin tell-yellow trace inside the outer
            // wall, decaying across the 30-tick flash (alpha 0.85→0), so the
            // frame reads as lighting up rather than snapping on/off. Never
            // rides the attract demo (#4190: the demo's climb is not the
            // player's). Draw-side only; the sim never sees a byte.
            if (stageFlash > 0 && !isAttractMode) {
                ctx.strokeStyle = `rgba(255, 225, 74, ${(0.85 * stageFlash) / 30})`
                ctx.lineWidth = 2
                ctx.strokeRect(1, 1, mapWidth - 2, mapHeight - 2)
            }

            // Dots — period peach (#ffb8ae family), not cold UI white (#4194
            // critique 3): food against blue walls, still original code art.
            ctx.fillStyle = '#ffb8ae'
            for (let r = 0; r < ROWS; r++) {
                for (let c = 0; c < COLS; c++) {
                    const x = c * CELL_SIZE
                    const y = r * CELL_SIZE
                    if (map[r][c] === 2) {
                        ctx.beginPath()
                        ctx.arc(x + CELL_SIZE / 2, y + CELL_SIZE / 2, 1.7, 0, Math.PI * 2)
                        ctx.fill()
                    } else if (map[r][c] === 3) {
                        // #5678: blink rides tickN — 12t on/off ≈ old 400ms.
                        if (Math.floor(tickN / 12) % 2 === 0) {
                            // #6000 (art residual, gap 3): the energizer BREATHES
                            // inside the ON phase — a soft radial halo oscillating
                            // on tickN (period ≈25t, desynced from the 12t blink so
                            // it never reads as mechanical). The blink gate above is
                            // untouched: same on/off law, same world clock, sim never
                            // sees it. Draw-side only.
                            const breath = 0.5 + 0.5 * Math.sin(tickN / 4)
                            const hx = x + CELL_SIZE / 2
                            const hy = y + CELL_SIZE / 2
                            // Halo radius clears the crisp r=5 circle at every breath
                            // phase, and the mid stop sits OUTSIDE it so the visible
                            // annulus carries the glow (first pass hid the halo under
                            // the circle — critique on #6000).
                            const hr = 8 + 6 * breath
                            const a = 0.34 + 0.2 * breath
                            const halo = ctx.createRadialGradient(hx, hy, 0.5, hx, hy, hr)
                            halo.addColorStop(0, `rgba(255, 205, 170, ${a})`)
                            halo.addColorStop(0.55, `rgba(255, 184, 174, ${a * 0.5})`)
                            halo.addColorStop(1, 'rgba(255, 184, 174, 0)')
                            ctx.fillStyle = halo
                            ctx.beginPath()
                            ctx.arc(hx, hy, hr, 0, Math.PI * 2)
                            ctx.fill()
                            ctx.fillStyle = '#ffd2b0'
                            ctx.beginPath()
                            ctx.arc(x + CELL_SIZE / 2, y + CELL_SIZE / 2, 5, 0, Math.PI * 2)
                            ctx.fill()
                            ctx.fillStyle = '#ffb8ae'
                        }
                    }
                }
            }

            // Bonus fruit — original per-kind synth art (#3661): the round picks
            // the kind; one visual family, arcade-close. Blinks near expiry on
            // the WORLD timer, never the wall clock.
            if (fruitTr.fruit &&
                (fruitTr.fruit.timer > FRUIT_BLINK || Math.floor(fruitTr.fruit.timer / 10) % 2 === 0)) {
                const fx = fruitTr.fruit.x * CELL_SIZE + CELL_SIZE / 2
                const fy = fruitTr.fruit.y * CELL_SIZE + CELL_SIZE / 2
                drawFruit(ctx, fx, fy, fruitTr.fruit.kind || 'cherry')
            }

            // Draw Entities — #7832: during the capture beat the hero IS the
            // collapse on the capture tile and the ghosts are clear, the way
            // the cabinet empties the maze for the death spin.
            if (!deathTr) {
                const px = (pacman.x + pacman.dir.x * pacman.progress) * CELL_SIZE + CELL_SIZE / 2
                const py = (pacman.y + pacman.dir.y * pacman.progress) * CELL_SIZE + CELL_SIZE / 2
                ctx.fillStyle = '#ffff00'
                ctx.beginPath()
                // #5678 (art pass): the chomp rides the world clock too — tickN/3
                // keeps the old ≈50ms period (a ≈315ms cycle), and with the blink
                // above this leaves no wall-clock animation in the draw pass.
                // #8792 (art pass): the chomp deepens to cabinet weight. The old
                // 0–0.4 rad half-angle peaked at a ~46° notch — at play scale the
                // hero read as a nicked ball, the mouth the one tell (#5063) but
                // too weak to carry it. The sweep now runs 0.06→0.78 rad half-angle
                // (a near-right-angle wedge at peak, the cabinet's feel bar), same
                // period, same world clock, sim never sees it.
                const mouthOpen = Math.max(0.06, 0.42 + 0.36 * Math.sin(tickN / 3))
                let angle = 0
                if (pacman.dir.x === 1) angle = 0
                if (pacman.dir.x === -1) angle = Math.PI
                if (pacman.dir.y === 1) angle = Math.PI / 2
                if (pacman.dir.y === -1) angle = -Math.PI / 2
                const pacRadius = CELL_SIZE / 2 + 1
                ctx.arc(px, py, pacRadius, angle + mouthOpen, angle + 2 * Math.PI - mouthOpen)
                ctx.lineTo(px, py)
                ctx.fill()
                drawPacEye(ctx, px, py, angle, pacRadius)

                ghosts.forEach(g => {
                    const gx = (g.x + (g.nextDir?.x || 0) * g.progress) * CELL_SIZE
                    const gy = (g.y + (g.nextDir?.y || 0) * g.progress) * CELL_SIZE
                    drawGhost(ctx, gx, gy, g.color, g.state, g.nextDir || g.dir, pacman.powerTimer)
                })

                // #9546: the cabinet's value cards — the eaten-ghost rung and
                // the fruit's price, posted where they fell in pale phosphor
                // blue (a hue none of the maze furniture wears), fading over
                // the last fifth of their world-clock life. Draw-side only.
                if (popups.length) {
                    ctx.save()
                    ctx.textAlign = 'center'
                    ctx.textBaseline = 'middle'
                    for (const p of popups) {
                        // #12627 bullet 2: the card wears its plate. The night
                        // base as a dark chip with a pale-phosphor rim, the
                        // digits one size up so they survive phone scale, and a
                        // spawn pop on the world clock — the eat's flash (ART.md
                        // bar 5), the chip's texture (bar 3). Draw-side only;
                        // the sim never sees a byte.
                        const age = POPUP_TICKS - p.t
                        const pop = age < 8 ? 1 + (8 - age) * 0.05 : 1
                        ctx.save()
                        ctx.translate(p.x, p.y)
                        ctx.scale(pop, pop)
                        ctx.globalAlpha = p.t > 20 ? 1 : p.t / 20
                        ctx.font = '12px monospace'
                        const w = ctx.measureText(p.text).width
                        ctx.fillStyle = 'rgba(4, 6, 28, 0.9)'
                        ctx.fillRect(-w / 2 - 5, -8, w + 10, 16)
                        ctx.strokeStyle = 'rgba(143, 212, 255, 0.55)'
                        ctx.lineWidth = 1
                        ctx.strokeRect(-w / 2 - 4.5, -7.5, w + 9, 15)
                        ctx.fillStyle = '#cfe9ff'
                        ctx.fillText(p.text, 0, 0.5)
                        ctx.restore()
                    }
                    ctx.restore()
                }
            } else {
                // #7832: the spin-collapse — the mouth keeps opening (the wedge
                // narrows to a sliver) while the sliver spins, shrinks and fades
                // on the capture tile. Code-drawn arcs, our own tell: no traced
                // sprite, and the whole beat is a world-clock function of t.
                const t = deathTr.t
                const open = Math.min(0.2 + (t / 40) * 2.0, 2.2)
                const spin = t > 40 ? (t - 40) * 0.3 : 0
                const shrink = t > 40 ? Math.max(0.05, 1 - (t - 40) / 24) : 1
                ctx.save()
                ctx.globalAlpha = t > 50 ? Math.max(0, (DEATH_TICKS - t) / 12) : 1
                ctx.translate(deathTr.x, deathTr.y)
                ctx.rotate(spin)
                ctx.scale(shrink, shrink)
                ctx.fillStyle = '#ffff00'
                ctx.beginPath()
                ctx.arc(0, 0, CELL_SIZE / 2 + 1, open, 2 * Math.PI - open)
                ctx.lineTo(0, 0)
                ctx.fill()
                ctx.restore()
            }

            // #7832: READY! — the cabinet's restart cue, under the house on the
            // world clock like every other phase text, never over the HUD.
            if (phase === 'ready') {
                ctx.fillStyle = '#ffff00'
                ctx.font = '20px monospace'
                ctx.textAlign = 'center'
                ctx.fillText('READY!', COLS * CELL_SIZE / 2, ROWS * CELL_SIZE * 0.62)
                // #9546: the seat hand-off announces over the READY beat —
                // the cabinet never swaps players in silence.
                if (altTr.on && turnFlash > 0) {
                    ctx.fillStyle = '#ffd23f'
                    ctx.font = '14px monospace'
                    ctx.fillText(`PLAYER ${altTr.turn} — TAKE THE MAZE`, COLS * CELL_SIZE / 2, ROWS * CELL_SIZE * 0.62 - 26)
                }
            }
            } // end !brief

            if (gameOver) {
                ctx.fillStyle = '#ff0000'
                ctx.font = '24px monospace'
                ctx.textAlign = 'center'
                ctx.fillText("GAME OVER", COLS * CELL_SIZE / 2, ROWS * CELL_SIZE / 2)
                // #9546: the terminal keeps the score visible and names the
                // chase — NEW RECORD when this ride IS the record (the bank
                // already ran at the terminal; the demo's score never claims it).
                const isRecord = !isAttractMode && gs.score > 0 && gs.score >= topScore
                ctx.font = '12px monospace'
                ctx.fillStyle = '#ffffff'
                ctx.fillText(`SCORE ${gs.score}`, COLS * CELL_SIZE / 2, ROWS * CELL_SIZE / 2 + 22)
                ctx.fillStyle = isRecord ? '#ffd23f' : '#9aa4b2'
                ctx.fillText(isRecord ? 'NEW RECORD!' : `HIGH SCORE ${topScore}`, COLS * CELL_SIZE / 2, ROWS * CELL_SIZE / 2 + 38)
            }

            if (isAttractMode && !phase) {
                attractTick++
                ctx.fillStyle = DIM
                ctx.fillRect(0, 0, COLS * CELL_SIZE, ROWS * CELL_SIZE)
                // Arcade-style attract panel (#4580): docked below the outer wall
                // on the black band — the ghosts roam the dimmed maze unobstructed.
                // If the viewport leaves no band (near-square canvas), fall back to
                // the maze-centre slab so the card is never clipped.
                const dock = (viewHeight - mapHeight * scale) / (2 * scale)
                const roomy = dock >= DOCK + 8 // #9546: the band must fit the chase line too
                const slabY = dock >= DOCK ? mapHeight + 4 : mapHeight / 2 - 38
                const slabH = dock >= DOCK ? (roomy ? 54 : 40) : 54
                ctx.fillStyle = 'rgba(0, 0, 0, 0.62)'
                ctx.fillRect((mapWidth - 240) / 2, slabY, 240, slabH)
                ctx.strokeStyle = 'rgba(255, 210, 63, 0.45)'
                ctx.lineWidth = 1.5
                ctx.strokeRect((mapWidth - 240) / 2, slabY, 240, slabH)
                ctx.textAlign = 'center'
                for (const l of attractFrame(attractTick, TOUCH, dock)) {
                    ctx.font = `${l.size}px monospace`
                    ctx.fillStyle = l.col
                    ctx.fillText(l.text, l.x, l.y)
                }
                // #9546: the house record rides the attract card when the band
                // has room — the demo itself never writes the slot.
                if (roomy) {
                    ctx.font = '10px monospace'
                    ctx.fillStyle = '#ffd23f'
                    ctx.textAlign = 'center'
                    ctx.fillText(`HIGH SCORE ${topScore}`, mapWidth / 2, slabY + 46)
                }
            }

            ctx.restore()

            // HUD (drawn in screen space, outside map transform). #4190: attract
            // never draws it — the demo's score/lives/round are not the player's
            // (the invaders precedent #4186: no phantom SCORE rides the attract).
            if (!isAttractMode) {
                const hudY = (viewHeight - mapHeight * scale) / 2
                // #12667: the stage-lift tell rides the SCORE row too — the eye
                // is on the score and the maze while the ladder climbs, not on
                // the bottom ROUND/fruit row (#3667 item 3's residual). The
                // player's own number takes the tell yellow and pops 2 px for
                // the flash window; the font stays 14 px so the #10072 gutter
                // measurement (width-only) never moves. Draw-side only.
                ctx.fillStyle = stageFlash > 0 ? '#ffe14a' : '#ffffff'
                ctx.font = '14px monospace'
                ctx.textAlign = 'left'
                const hudLeft0 = (viewWidth - mapWidth * scale) / 2
                const scoreStr = `SCORE: ${gs.score}`
                ctx.fillText(scoreStr, hudLeft0, hudY - 6 - (stageFlash > 0 ? 2 : 0))
                // #9546: the chase rides the HUD too — the house record, top
                // centre, the arcade's own placement (never the demo's score).
                // #10072 (art pass, HUD clarity): the centred record and the
                // score shared no gutter — a three-digit score already touched
                // `HIGH SCORE` and six digits overlapped it, so the row read as
                // one string at a glance. The record keeps the cabinet's
                // top-centre slot while it fits with a gutter on both sides
                // (score's right edge, the lives' left edge); when the band is
                // too narrow it follows the score with a measured gutter,
                // stepping the font down (14→12→10 px) until the row reads
                // clean at any score length. Draw-side only; sim never sees it.
                const highStr = `HIGH SCORE: ${topScore}`
                const hudGutter = 12
                const hudRightEdge = (viewWidth + mapWidth * scale) / 2
                const livesLeft = lives > 0 ? hudRightEdge - 10 - (lives - 1) * 18 - 6 : hudRightEdge
                const scoreRight = hudLeft0 + ctx.measureText(scoreStr).width
                let highFont = 14
                let highAlign = 'center'
                let highX = viewWidth / 2
                for (;;) {
                    ctx.font = `${highFont}px monospace`
                    const highW = ctx.measureText(highStr).width
                    const highLeft = highAlign === 'center' ? highX - highW / 2 : highX
                    if (highLeft >= scoreRight + hudGutter && highLeft + highW <= livesLeft - hudGutter) break
                    if (highFont > 10) { highFont -= 2; continue }
                    if (highAlign === 'center') { highAlign = 'left'; highX = scoreRight + hudGutter; continue }
                    break
                }
                ctx.textAlign = highAlign
                ctx.fillStyle = '#ffd23f'
                ctx.fillText(highStr, highX, hudY - 6)
                ctx.font = '14px monospace'
                ctx.textAlign = 'right'
                const hudRight = (viewWidth + mapWidth * scale) / 2
                for (let i = 0; i < lives; i++) {
                    ctx.fillStyle = '#ffff00'
                    ctx.beginPath()
                    ctx.arc(hudRight - 10 - i * 18, hudY - 10, 6, 0.3, Math.PI * 2 - 0.3)
                    ctx.lineTo(hudRight - 10 - i * 18, hudY - 10)
                    ctx.fill()
                    drawPacEye(ctx, hudRight - 10 - i * 18, hudY - 10, 0, 6)
                }
                // #3661: the arcade marks the round with the fruit at the bottom —
                // the icon of the kind this round will drop.
                const hudBottom = hudY + mapHeight * scale + 14
                const hudLeft = (viewWidth - mapWidth * scale) / 2
                ctx.textAlign = 'left'
                ctx.fillStyle = stageFlash > 0 ? '#ffe14a' : '#9aa4b2'
                // #3678: bell/key rounds (round 7+) lift the label + icon so a
                // first-timer can tell a bell from a key at arm's length on a
                // phone. Rounds 1-6 keep the exact 12px/icon-at-+78 floor — the
                // identity check pins that pixel floor unchanged.
                const legible = round >= 7
                if (legible) {
                    ctx.font = `${stageFlash > 0 ? 20 : 18}px monospace`
                    ctx.fillText(`ROUND ${round}`, hudLeft, hudBottom + 4)
                    const labelW = ctx.measureText(`ROUND ${round}`).width
                    const iconX = hudLeft + labelW + 16
                    ctx.save()
                    ctx.translate(iconX, hudBottom)
                    ctx.scale(1.7, 1.7)
                    drawFruit(ctx, 0, 0, fruitForRound(round).kind)
                    ctx.restore()
                } else {
                    ctx.font = `${stageFlash > 0 ? 14 : 12}px monospace`
                    ctx.fillText(`ROUND ${round}`, hudLeft, hudBottom + 4)
                    drawFruit(ctx, hudLeft + 78, hudBottom, fruitForRound(round).kind)
                }
                // #9546: the alternate names the seat on the hour — bottom
                // centre, clear of the ROUND/fruit row's left anchor.
                if (altTr.on) {
                    ctx.textAlign = 'center'
                    ctx.fillStyle = '#ffd23f'
                    ctx.font = '12px monospace'
                    ctx.fillText(`PLAYER ${altTr.turn}`, viewWidth / 2, hudBottom + 4)
                }
            }
        }

        let lastTime = 0
        let accumulator = 0
        const FIXED_DT = 1000 / 60
        const loop = (timestamp) => {
            if (!lastTime) lastTime = timestamp
            const frameTime = Math.min(timestamp - lastTime, 100)
            lastTime = timestamp
            accumulator += frameTime
            while (accumulator >= FIXED_DT) {
                update()
                accumulator -= FIXED_DT
            }
            draw()
            animationFrameId = requestAnimationFrame(loop)
        }
        const handleKeyDown = (e) => {
            if (e.key === '?' || (e.shiftKey && e.key === '/')) {
                const newState = !pausedRef.current
                pausedRef.current = newState
                setPaused(newState)
                return
            }
            if (pausedRef.current) return

            if (isAttractMode || gameOver) {
                // #9546: the second coin slot — '2' coins the two-player
                // alternate, any other key the single-player run (startRun
                // regenerates the seed and clears the run, #1473).
                startRun(e.code === 'Digit2' || e.code === 'Numpad2')
            }
            // #420: desktop keys write THE one pad (the touch d-pad does the same);
            // update() reads currentPad('dpad') — one pad per tick, one source.
            if (e.code === 'ArrowUp') press('up')
            if (e.code === 'ArrowDown') press('down')
            if (e.code === 'ArrowLeft') press('left')
            if (e.code === 'ArrowRight') press('right')
            // #9546: seat 2's keyboard — W/A/S/D, read only on seat 2's turn
            // (the op selection above is the one door; the pad never sees it).
            if (e.code === 'KeyW') p2Held.up = true
            if (e.code === 'KeyS') p2Held.down = true
            if (e.code === 'KeyA') p2Held.left = true
            if (e.code === 'KeyD') p2Held.right = true
        }
        const handleKeyUp = (e) => {
            if (e.code === 'ArrowUp') release('up')
            if (e.code === 'ArrowDown') release('down')
            if (e.code === 'ArrowLeft') release('left')
            if (e.code === 'ArrowRight') release('right')
            if (e.code === 'KeyW') p2Held.up = false
            if (e.code === 'KeyS') p2Held.down = false
            if (e.code === 'KeyA') p2Held.left = false
            if (e.code === 'KeyD') p2Held.right = false
        }

        // Init Logic
        resize()
        window.addEventListener('keydown', handleKeyDown)
        window.addEventListener('keyup', handleKeyUp)
        window.addEventListener('resize', resize)
        animationFrameId = requestAnimationFrame(loop)

        // production report carries the seed (#1473) and the progression (#3661)
        exposeFeedbackState(() => ({
            tick: tickN, score: gs.score, done: gameOver, seed: seed, lives: lives,
            round: round, stage: speedStage(gs.score),
            twoPlayer: altTr.on, turn: altTr.turn, // #9546: the alternate's seat
        }))

        // DEV probe for the harness (#3661) — the mcsaucerdrive convention:
        // the live ladder state, so pixels can be checked against the sim.
        if (import.meta.env.DEV) {
            window.__pacTest = {
                probe: () => ({
                    tick: tickN, score: gs.score, done: gameOver, seed, lives, deaths,
                    round, stage: speedStage(gs.score),
                    pac: { x: pacman.x, y: pacman.y, p: pacman.progress, speed: pacman.speed,
                        // #3755: dir + attract so pacmandrive can map the drawn
                        // wedge onto the logical cell and prove attract vs play
                        dir: { x: pacman.dir.x, y: pacman.dir.y } },
                    attract: isAttractMode,
                    power: pacman.poweredUp ? pacman.powerTimer : 0,
                    chain: ghostChain.n, // #5087: ghost rung already paid this energizer (0–4)
                    popups: popups.length, // #9546: value cards on screen — the drive's popup leg reads this
                    wave: waveMode(waveTr), // #5095: scatter | chase — the wave clock is visible to QA
                    extraLife: extraLifeTr.awarded ? 1 : 0, // #9628: the 1UP already paid this game (0/1)
                    twoPlayer: altTr.on, turn: altTr.turn, // #9546: the alternate's seat, visible to QA
                    siren: sirenTr.mode, // #9377: silent | normal | fright — the bed's mode is visible to QA
                    dare: attractTr.dare > 0 ? 1 : 0, // #5095: the attract driver is in a risk window
                    fruit: fruitTr.fruit ? { x: fruitTr.fruit.x, y: fruitTr.fruit.y, kind: fruitTr.fruit.kind || 'cherry' } : null,
                    phase: phase, phaseT: phaseT, // #3667: the round-lift machine, visible to QA
                    // #4193: dir/progress ride along so QA can locate the DRAWN
                    // ghost exactly (the hem-flap proof), not just its tile
                    ghosts: ghosts.map(g => ({ type: g.type, x: g.x, y: g.y, state: g.state,
                        dir: g.dir ? { x: g.dir.x, y: g.dir.y } : null, nextDir: g.nextDir ? { x: g.nextDir.x, y: g.nextDir.y } : null,
                        progress: g.progress })),
                }),
            }
        }

        mountDbg({
            title: 'PAC-MAN',
            getState: () => [
                `score ${gs.score}  lives ${lives}  power ${pacman.poweredUp ? pacman.powerTimer : '-'}  chain ×${ghostChain.n}  over ${gameOver}`,
                `pac ${pacman.x},${pacman.y} p${pacman.progress.toFixed(2)} dir ${pacman.dir.x},${pacman.dir.y} spd ${pacman.speed}`,
                `ghosts ${ghosts.map(g => `${g.type}:${g.x},${g.y}/${g.state}`).join(' ')}`,
                `fruit ${fruitTr.fruit ? `@${fruitTr.fruit.x},${fruitTr.fruit.y} t${fruitTr.fruit.timer} ${fruitTr.fruit.kind || 'cherry'}` : '-'} pellets ${fruitTr.pellets} dropped ${fruitTr.dropped}`,
                `round ${round}  stage ${speedStage(gs.score)}  energizer ${energizerTicks(round)}t  seed ${seed}  tick ${tickN}  siren ${sirenTr.mode}`,
            ],
            actions: [
                { label: 'Reset positions', run: () => resetPositions() },
                { label: 'Force game over', run: () => { gameOver = true } },
                // #9546: the alternate's QA hooks — coin the seat up through the
                // REAL start door, then park the counter one capture from the
                // hand-off (the death door itself stays the real one).
                { label: '2P: coin up', run: () => startRun(true) },
                { label: 'Lives → 1', run: () => { lives = 1 } },
                // #3661 cheat hooks so QA can ride the ladder without the grind
                { label: 'Next round', run: () => { round++ } },
                { label: 'Round → 14', run: () => { round = 14 } },
                { label: 'Score → 5000', run: () => { gs.score = 5000 } },
                // #9628: one dot from the 1UP — the next pellet crosses 7,000
                { label: 'Score → 6990', run: () => { gs.score = 6990 } },
                // #9628: past the line — the door pays the wedge next tick
                { label: 'Score → 7500', run: () => { gs.score = 7500 } },
                // #3667: ride the clear → freeze → brief → round++ machine without eating 240 dots
                { label: 'Clear maze', run: () => { for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) if (map[r][c] === 2 || map[r][c] === 3) map[r][c] = 0 } },
            ],
        })

        return () => {
            window.removeEventListener('keydown', handleKeyDown)
            window.removeEventListener('keyup', handleKeyUp)
            window.removeEventListener('resize', resize)
            cancelAnimationFrame(animationFrameId)
            unexposeFeedbackState()
            unmountDbg()
            if (import.meta.env.DEV && window.__pacTest) delete window.__pacTest
        }
    }, [])

    return (
        <div className="fixed inset-0 bg-black flex items-center justify-center p-4">
            <div ref={containerRef} className="relative w-full max-w-[600px] aspect-[3/4] border-2 border-neutral-800 rounded-lg overflow-hidden shadow-2xl shadow-neutral-900 bg-black">
                <canvas ref={canvasRef} className="block w-full h-full" />
                {paused && <PauseOverlay game={GAMES.find(g => g.label === 'PAC-MAN')} onResume={handleResume} />}
            </div>
            <VirtualControls />
        </div>
    )
}

export default PacmanGame
