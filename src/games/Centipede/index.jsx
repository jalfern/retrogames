import React, { useEffect, useRef } from 'react'
import { audioController } from '../../utils/AudioController'
import PauseOverlay from '../../components/PauseOverlay'
import VirtualControls from '../../components/VirtualControls'
import { GAMES } from '../../config/games'
import { attractFrame, DIM } from './attract.js'
import { exposeGame, unexposeGame, exposeFeedbackState, unexposeFeedbackState, seedFromQuery, seedRng } from '../../utils/gameContract'
import { CELL_SIZE, LOGICAL_W, LOGICAL_H, fieldTop, fieldBottom, START_LIVES, INVULN_TICKS, scoreForSegment, MUSHROOM_POINTS, MUSHROOM_HEALTH, EXTRA_LIFE_EVERY, MAX_BULLETS, extraLifeAward, mushroomField, SPIDER_POINTS, SCORPION_POINTS, FLEA_POINTS, SPIDER_EVERY, SCORPION_EVERY, FLEA_COOLDOWN, poisonMushroom, bulletEscapes, waveSpeed, splitSpd, waveColumnLength, columnSeat, entryDir, waveDetachedHeads, detachedSpd, munchCue, reviveGarden, REVIVE_POINTS, spiderDevours, scorpionStings, biteFlash, stingFlash, CHOMP_FRAMES, crawlClamp, crawlFloor, poisonSegment, POISON_DIVE_SPEED, SIDE_HEAD_CAP, SIDE_HEAD_JITTER, sideHeadEvery, sideHeadSpec, matchWinner } from './sim.js'

// CENTIPEDE (#1473 batch 16) — the Feb port's score was dead, one touch was
// instant hard-reset, cut bodies never grew heads, and the mushroom field
// scattered off Math.random. Restored to the 1981 arcade law: body 10 / head
// 100 / mushroom 1; the segment behind every cut becomes a new head; three
// lives — death respawns the zapper at the bottom and restarts the centipede
// from the top while the field persists; GAME OVER at zero lives restarts
// from any key, click or tap; the field is seeded and honors ?seed=N.
// #13053 — PER-TRAIN HUE STEP. Late waves hold two-plus trains at different
// paces (the compounded rear boost, #3631) and the field read as one green
// scatter instead of distinct centipedes. Every train wears one skin from
// this ladder — all inside the green family, so red keeps meaning venom
// (#3633) and the menagerie keeps its purple/orange/blue — and a chain still
// reads as ONE creature while separate trains read apart. Train 0 (every
// wave's opening column) wears the machine's green; the step is what a split
// wears afterwards. Render only: cells, pace and laws untouched.
const TRAIN_SKINS = [
    { seg: '#35d435', dark: '#0e7d1e', lite: '#b6ffb0' }, // the machine's green
    { seg: '#a9d435', dark: '#5d7d0e', lite: '#eeffb0' }, // chartreuse — the yellow step
    { seg: '#35d48a', dark: '#0e7d50', lite: '#b0ffd9' }, // spring green — the cool step
    { seg: '#8ce896', dark: '#2f9e48', lite: '#e4ffe8' }, // pale mint — the lightness step
]

const CentipedeGame = () => {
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
        // #12222 gap 1 — the cabinet's logical frame: the sim draws at the
        // arcade's resolution (224x288, 14x18 cells of 16 px) into this
        // offscreen, and draw()'s final blit integer-scales it onto the
        // device canvas, letterboxed — the shelf's pixel-title pattern
        // (SPACE INVADERS 224x256, GALAGA 224x288). Device px exist only in
        // the blit; every draw call below stays in logical px.
        const view = document.createElement('canvas')
        view.width = LOGICAL_W
        view.height = LOGICAL_H
        const ctx = view.getContext('2d')
        const outCtx = canvas.getContext('2d')
        // art(#11147): the frame's pixel language survives phone dpr. The cap
        // halos are pre-rendered 26x26 canvases; a smoothing drawImage
        // bilinearly upscales them — #11123's stepped bands and
        // checker-dithered seams blur into bokeh and clover neighbours fuse
        // into one mass at phone scale. Nearest-neighbor keeps every scale
        // drawing the same chunky lattice the fillRect sprites carry. The
        // backdrop cache is built at logical resolution and blitted 1:1 into
        // the frame; the presentation blit carries the dpr, nearest-neighbor.
        ctx.imageSmoothingEnabled = false
        outCtx.imageSmoothingEnabled = false
        let animationFrameId

        // Game Constants
        const PLAYER_SPEED = 4
        const BULLET_SPEED = 8
        const CENTIPEDE_SPEED = 2
        // The arcade marquee — a solid strip at the top of the field, title
        // left and score right. Nothing lives in it: the column spawns just
        // below it, so the column is never drawn over the score.
        const MARQUEE_H = 32

        let state = {
            width: 0,
            height: 0,
            player: { x: 0, y: 0, w: 16, h: 16 },
            bullets: [],
            mushrooms: [], // {x, y, health, poison?}
            centipedes: [], // Array of Segments {x, y, vx, vy, head, fast?}
            // #3604 menagerie: the garden's three wandering threats.
            spider: null,   // {x,y,vx,vy,health,seekAt} the bouncing eater
            scorpion: null, // {x,y,vx,vy,wobble} the quicksilver streak
            flea: null,     // {x,y,vy,health} the summoned reward — it drops (#9554)
            // #3620 kill-pop juice: debris {x,y,vx,vy,life,color} and score
            // digits {x,y,vy,life,text}. Render-only — no hitboxes in here.
            fx: [],
            score: 0,
            frame: 0
        }

        // #3633 — render-only bookkeeping: the scorpion's venom trail.
        // Never read by the sim; cleared on exit/respawn.
        let scorpionTrail = []

        // #11147 — render-only bookkeeping: the dart's spent-casing wake and
        // the muzzle flare's birth tick. One dart in flight (MAX_BULLETS), so
        // one trail — the same pattern as the scorpion's venom trail above.
        let dartTrail = []
        let dartFlare = null

        // #1473 run state: seeded field, arcade lives loop, honest terminal.
        let seed = Math.floor(Math.random() * 1000000)
        let rand = seedRng(seed)
        let tickN = 0
        let lives = START_LIVES
        let nextExtraAt = EXTRA_LIFE_EVERY // #9554 — the 12,000-point threshold law
        let over = false
        // #12945 — the two-player cabinet (Jon's multiplayer law: CPU default,
        // two humans a shared-keyboard option, no second touchpad). Digit2 at
        // the title picks 2P; any other key (and every tap) stays solo. Seats
        // alternate on ONE keyboard: P1 until out of lives, then P2 on a fresh
        // board; highest banked score wins, a tie crowns nobody.
        let players = 1            // 1 = solo, 2 = alternating duel
        let seat = 1               // whose zapper is hot right now
        let scores = { 1: 0, 2: 0 } // banked per-seat totals (state.score is the live seat's)
        let banner = 0             // handoff/duel-start banner ticks (0 = hidden)
        let winner = 0             // 0 = solo/draw, 1|2 = the crowned seat
        let wave = 1              // #3631 — the speed ladder; cleared fields climb it
        let respawnAt = -1       // tick the zapper returns, -1 = alive
        let invulnUntil = 0
        let revivedTotal = 0     // #3664 — mushrooms healed since run start (score attribution)
        let bitesTotal = 0       // #3726 — segments the spider devoured this run (witness)
        let stingsTotal = 0      // #3726 — segments the scorpion raced this run (witness)
        let spiderAt = SPIDER_EVERY     // tick the next spider enters
        let munchAt = 0                // #3632 — the swarm's chewing clack clock
        let munchAlt = false           // two-syllable click-et-a texture
        let scorpionAt = SCORPION_EVERY // tick the next scorpion crosses
        let fleaAt = 0                  // earliest tick a high shot may summon again
        let sideHeadsArmed = false      // #9567 — the column bottomed out; heads are coming
        let sideHeadAt = 0              // #9567 — tick of the next emergence
        let sideHeadsBorn = 0           // #9567 — heads emerged this run (witness)
        let trainSeq = 0                // #13053 — train ids handed out at spawn/cut; TRAIN_SKINS indexes them

        // #12945 — HIGH SCORE: the cabinet keeps the machine's best across
        // runs; the marquee carried no HI column and a run's best evaporated
        // with the tab. House pattern `arcade.<slug>.top` (SpaceInvaders
        // #12594, Asteroids #9496, …): load once at mount, draw-side only —
        // never a sim field, never the dice stream. Attract never writes.
        let topScore = 0
        try { topScore = Number(localStorage.getItem('arcade.centipede.top') || 0) || 0 } catch { /* private mode */ }

        // --- #3604 menagerie: fairness of entry + the mushroom rain --------
        // The spider enters on a side, in its roaming band (never inside the
        // zapper's own strip at spawn); the scorpion crosses the garden band,
        // never the player pad. Both enter from a side on the run's stream.
        const spawnSpider = () => {
            const fromLeft = rand() < 0.5
            const y0 = Math.round((state.height * 0.45 + rand() * state.height * 0.3) / CELL_SIZE) * CELL_SIZE
            state.spider = {
                x: fromLeft ? 0 : state.width - 16,
                y: y0,
                vx: (fromLeft ? 1 : -1) * 2,
                vy: 2,
                health: 3,
                seekAt: tickN + 90,
                chomp: 0, // #3733 — jaw-clamp timer, set the tick it devours
            }
        }
        const spawnScorpion = () => {
            const fromLeft = rand() < 0.5
            // #12222 gap 1 — the garden band at the cabinet resolution: the
            // old 70 + (height-240) streak was tuned to the container-pixel
            // field; at 224x288 it would cross the top third only. The streak
            // now crosses the cap garden and never the pad.
            const y0 = Math.round((64 + rand() * (state.height - 128)) / CELL_SIZE) * CELL_SIZE
            state.scorpion = {
                x: fromLeft ? -16 : state.width,
                y: y0,
                vx: (fromLeft ? 1 : -1) * 4,
                vy: 1,
                wobble: 0,
            }
        }
        // The zapper calls the flea by firing past the whole garden: it drops
        // in where the shot vanished, at the near edge of the spawn band, so a
        // high empty shot always answers something.
        // #9554 — the arcade law (Wikipedia, verbatim): "Fleas drop vertically
        // and disappear upon touching the bottom of the screen." Straight down:
        // no sideways drift, no ceiling dip, no floor bounce, no life timer —
        // the bottom of the screen is the whole exit.
        const TRAIL_FEW = 8    // "when only a few mushrooms are in the player movement area"
        const TRAIL_DICE = 0.5 // "occasionally" — the trail rolls on the run's stream
        const spawnFlea = (x) => {
            state.flea = {
                x: Math.max(0, Math.min(state.width - 16, Math.floor(x / CELL_SIZE) * CELL_SIZE)),
                y: 50,
                vy: 2.5,
                health: 2,
            }
        }
        // A flea hit rains two fresh mushrooms somewhere in the garden — on
        // the grid, in the bands the field law already owns (never the spawn
        // lane, never the zapper strip, never stacked on an existing cap).
        const rainMushrooms = (n) => {
            const cols = Math.floor(state.width / CELL_SIZE)
            // #12222 gap 1 — the field law's own bands (one source, sim.js).
            const top = fieldTop()
            const bottom = fieldBottom(state.height)
            for (let i = 0; i < n; i++) {
                for (let tries = 0; tries < 8; tries++) {
                    const x = Math.floor(rand() * cols) * CELL_SIZE
                    const y = (top + Math.floor(rand() * Math.max(1, bottom - top))) * CELL_SIZE
                    if (state.mushrooms.some((m) => m.x === x && m.y === y)) continue
                    state.mushrooms.push({ x, y, health: MUSHROOM_HEALTH })
                    break
                }
            }
        }

        // #3620 kill-pop: a fixed radial burst of debris plus a score digit
        // at the kill site. No dice — the angles are fixed, so the seeded
        // stream and the drive replays stay byte-identical (juice that eats
        // rand would desync every cadence behind it).
        const burst = (x, y, color, n, points) => {
            for (let i = 0; i < n; i++) {
                const a = (Math.PI * 2 * i) / n
                state.fx.push({ x: x + 8, y: y + 8, vx: Math.cos(a) * 1.6, vy: Math.sin(a) * 1.6, life: 16, max: 16, color })
            }
            if (points > 0) state.fx.push({ x: x + 8, y: y + 4, vx: 0, vy: -0.5, life: 26, max: 26, text: String(points) })
        }

        // #3749 authored kill-pop — every bug dies in the language of its own
        // body. Original mask-table glyph art, era-cheap 1px rects: the round
        // body breaks into two mirrored C-shaped husk halves that drift apart
        // along the strike axis; the spider's legs scatter as four diagonal
        // shards; the scorpion's pincers peel off and snap shut as they fade
        // (life parity — the same one-clock trick the sprites' legs use).
        // Dice-free: fixed offsets and velocities only, so `?seed=N` drives
        // stay byte-identical (same law as every burst in this garden).
        const SHAPES = {
            huskL: ['.##', '###', '###', '###', '.##'], // left half of the round body
            huskR: ['##.', '.##', '.##', '.##', '##.'], // its mirror
            leg: ['..#', '.#.', '#..', '#..'], // a snapped leg, knee bent
            pincerO: ['###', '..#', '..#'], // claw open
            pincerS: ['#.#', '##.', '#..'], // claw snapped shut
        }
        const shapeFx = (x, y, sh, vx, vy, life, color) => {
            state.fx.push({ x, y, vx, vy, life, max: life, color, sh })
        }
        const pointDigit = (x, y, points) => {
            if (points > 0) state.fx.push({ x, y, vx: 0, vy: -0.5, life: 26, max: 26, text: String(points) })
        }
        const huskBreak = (x, y, color) => {
            shapeFx(x + 8, y + 8, 'huskL', -1.3, -0.7, 14, color)
            shapeFx(x + 8, y + 8, 'huskR', 1.3, -0.7, 14, color)
        }
        const spiderPop = (x, y, points) => {
            huskBreak(x, y, '#7f5cff') // the body itself halves, sprite-purple
            for (let i = 0; i < 4; i++) { // four of its eight legs fling out diagonally
                shapeFx(x + 8, y + 8, 'leg', i % 2 ? 1.1 : -1.1, i < 2 ? -1.4 : 1.0, 12, '#b48cff')
            }
            pointDigit(x + 8, y + 4, points)
        }
        const scorpionPop = (x, y, points) => {
            burst(x, y, '#ff9d2e', 4, points) // body chips and the amber price
            shapeFx(x + 8, y + 8, 'pincerO', -1.0, -1.2, 14, '#f0a02e') // claws peel off ahead
            shapeFx(x + 8, y + 8, 'pincerO', 1.0, -1.2, 14, '#f0a02e')
        }

        // #3736 — the plant law on screen: the sim turns a shot segment into a
        // mushroom (arcade rule), and since #3620 the kill said so only in the
        // state. Now the pop speaks it: body segments spray cap-skin chips (the
        // colour the new cap wears) under an expanding sprout ring at the cell
        // that receives them; a head reads bigger than the body's 10 — its 100
        // pays like the machine's table. Dice-free like every burst here: fixed
        // angles only, so `?seed=N` replays every pop byte-identical.
        const plantPop = (x, y, cellX, cellY, isHead, points) => {
            burst(x, y, isHead ? '#ffffff' : MUSHROOM_SKIN[4].cap, isHead ? 10 : 6, points)
            huskBreak(x, y, isHead ? '#ffffff' : MUSHROOM_SKIN[4].cap) // #3749 — the body halves under the chips
            state.fx.push({ ring: 1, x: cellX + 8, y: cellY + 8, life: 10, max: 10, color: MUSHROOM_SKIN[4].lite })
        }

        const spawnCentipede = () => {
            state.centipedes = []
            // #13053 — every rebuilt field opens on the machine's green:
            // train numbering restarts with the wave.
            trainSeq = 0
            // #9567 — a rebuilt column re-arms nothing: side heads belong to
            // the wave that bottomed out and die with it (they ride this same
            // array), so the emergence latch resets with every rebuild —
            // wave-up, respawn, fresh run. Death is the arcade's breather.
            sideHeadsArmed = false
            sideHeadAt = 0
            // #3631 — the wave the field rebuilds on sets the column's pace.
            const spd = waveSpeed(wave)
            // #9554 — the wave-ladder shape: each wave the column is one segment
            // shorter and one more detached, faster head joins it (Wikipedia).
            // The total stays LADDER_BASE — the ladder scatters the swarm into
            // faster heads, it never grows it.
            const colLen = waveColumnLength(wave)
            // #12945 — the column seats as ONE column: the whole chain on
            // screen, centred on the field, the tail inside the wall law
            // (columnSeat, sim.js). The wave opens the way the arcade opens —
            // one column entering from the top — instead of ragged: the tail
            // used to start past the left wall and trip the bounce law on
            // tick one, a row down and heading back out before the wave began.
            // #13051 — THE ENTRY DIRECTION: "The centipede starts at the top of
            // the screen, traveling either left or right" (Wikipedia). The roll
            // rides the run's stream at spawn only; the seat mirrors for a
            // left-going column and the body trails opposite the travel.
            const dir = entryDir(rand)
            const headX = columnSeat(colLen, state.width, dir)
            // Head
            const colTrain = trainSeq++ // #13053 — the whole column is ONE train
            state.centipedes.push({ x: headX, y: MARQUEE_H, vx: dir * CENTIPEDE_SPEED, vy: 0, head: true, spd, train: colTrain })
            // Body
            for (let i = 1; i < colLen; i++) {
                state.centipedes.push({ x: headX - dir * i * CELL_SIZE, y: MARQUEE_H, vx: dir * CENTIPEDE_SPEED, vy: 0, head: false, spd, train: colTrain })
            }
            // #9554 — the detached heads: lone single-segment heads racing over
            // the column's pace, scattered across the top band on the run's
            // stream (dice at spawn only, so ?seed=N replays bit-exact). They
            // ride this same array, so every law they meet — contact kill, bullet
            // hit (head = 100), venom, the spider's appetite, the crawl floor —
            // is the shipped law, and `length === 0` stays the only wave gate:
            // the field rebuilds once the column AND all detached heads are gone.
            const dSpd = detachedSpd(wave)
            for (let i = 0; i < waveDetachedHeads(wave); i++) {
                state.centipedes.push({
                    x: Math.floor(rand() * Math.max(1, state.width - 16)),
                    y: MARQUEE_H,
                    vx: rand() < 0.5 ? CENTIPEDE_SPEED : -CENTIPEDE_SPEED,
                    vy: 0,
                    head: true,
                    detached: true,
                    spd: dSpd,
                    train: trainSeq++, // #13053 — each lone head is its own train
                })
            }
        }

        const resetPlayer = () => {
            state.player.x = state.width / 2
            state.player.y = state.height - 30
            respawnAt = -1
            invulnUntil = tickN + INVULN_TICKS
        }

        const init = () => {
            // Fresh board: zapper + seeded mushroom field + a centipede on top
            wave = 1 // #3631 — a fresh run restarts the ladder at the base pace
            respawnAt = -1
            invulnUntil = 0
            spiderAt = tickN + SPIDER_EVERY
            scorpionAt = tickN + SCORPION_EVERY
            fleaAt = 0
            state.spider = null
            state.scorpion = null
            state.flea = null
            state.bullets = [] // fresh board, fresh gun — a stale volley riding
            // across a reset diverges two identical seeded drives (#3604 drive)
            state.fx = [] // #3620 — a fresh board shows no last-life debris
            state.player.x = state.width / 2
            state.player.y = state.height - 30
            state.mushrooms = mushroomField(rand, state.width, state.height)
            spawnCentipede()
        }

        // Fresh run: seed regenerated (?seed=N wins), score and lives reset.
        // #12945 — the players argument arms the duel: 2P opens with the
        // PLAYER 1 banner and both seats' scoreboards zeroed.
        const startRun = (newPlayers = 1) => {
            seed = seedFromQuery(window.location.search) ?? Math.floor(Math.random() * 1000000)
            rand = seedRng(seed)
            state.score = 0
            lives = START_LIVES
            players = newPlayers === 2 ? 2 : 1
            seat = 1
            scores = { 1: 0, 2: 0 }
            winner = 0
            banner = players === 2 ? 120 : 0 // #12945 — the duel announces its opener
            nextExtraAt = EXTRA_LIFE_EVERY // #9554 — the threshold law restarts with the run
            revivedTotal = 0 // #3664
            bitesTotal = 0 // #3726
            stingsTotal = 0 // #3726
            sideHeadsBorn = 0 // #9567
            over = false
            isAttractMode = false
            init()
        }

        let initialized = false
        const resize = () => {
            if (containerRef.current && canvas) {
                const { width, height } = containerRef.current.getBoundingClientRect()
                const dpr = window.devicePixelRatio || 1
                canvas.width = Math.max(1, Math.round(width * dpr))
                canvas.height = Math.max(1, Math.round(height * dpr))
                canvas.style.width = `${width}px`
                canvas.style.height = `${height}px`
                // #12222 gap 1 — the sim lives at the cabinet's logical
                // resolution; the container only decides the presentation
                // scale (draw()'s blit). No transform on the offscreen: it is
                // 1x by definition.
                state.width = LOGICAL_W
                state.height = LOGICAL_H
                if (!initialized) {
                    init()
                    initialized = true
                }
            }
        }
        window.addEventListener('resize', resize)
        resize()

        // Input
        let isAttractMode = true
        let attractTick = 0
        let keys = { ArrowLeft: false, ArrowRight: false, ArrowUp: false, ArrowDown: false, Space: false }
        const handleKeyDown = (e) => {
            if (e.key === '?' || (e.shiftKey && e.key === '/')) {
                const newState = !pausedRef.current
                pausedRef.current = newState
                setPaused(newState)
                return
            }
            if (pausedRef.current) return

            // #12945 — the cabinet's mode select: 2 at the title (or the
            // terminal) arms the alternating duel; any other key starts solo.
            if (over || isAttractMode) { startRun(e.code === 'Digit2' ? 2 : 1); return }
            if (keys[e.code] !== undefined) keys[e.code] = true
            if (e.code === 'Space') fireBullet()
        }
        const handleUp = (e) => {
            if (keys[e.code] !== undefined) keys[e.code] = false
        }
        // Phones: any tap starts or restarts the run.
        const handleCanvasTap = () => {
            if (pausedRef.current) return
            if (over || isAttractMode) startRun()
        }
        window.addEventListener('keydown', handleKeyDown)
        window.addEventListener('keyup', handleUp)
        canvas.addEventListener('pointerdown', handleCanvasTap)

        const fireBullet = () => {
            if (respawnAt >= 0 || over) return
            if (state.bullets.length < MAX_BULLETS) { // one dart in flight — the arcade's gun law
                state.bullets.push({
                    x: state.player.x + 8,
                    y: state.player.y,
                    vx: 0,
                    vy: -BULLET_SPEED
                })
                // #11147 — render-only: the muzzle flare is born on the fire
                // tick; the wake restarts empty (one dart in flight).
                dartFlare = { x: state.player.x + 8, y: state.player.y, born: tickN }
                dartTrail.length = 0
                // #3632 — the zapper: a crack, not a beep. Sharp square crack
                // falling fast under a static tick, the machine's snap report.
                audioController.playSweep(1500, 320, 0.09, 'square', 0.07)
                audioController.playNoise(0.04, 0.05)
            }
        }

        const playerAlive = () => respawnAt < 0

        const killPlayer = () => {
            // #12904 (scout round 2) — THE DEATH SPEAKS: every other kill in
            // the garden pops debris (#3620 burst, #3736 sprout ring, #3749
            // husk halves), but the zapper's own death was sound-only — the
            // ship vanished into an empty pad for the whole second of
            // darkness. The fall site now breaks into the ship's white shards
            // under a ring of its own canopy teal (#57c9a6), render-only and
            // dice-free like every burst in this garden (fixed angles, no
            // rand — seeded drives stay byte-identical). Born before the
            // attract branch so the demo dies in the same language as a run.
            burst(state.player.x, state.player.y, '#ffffff', 10)
            state.fx.push({ ring: 1, x: state.player.x + 8, y: state.player.y + 8, life: 12, max: 12, color: '#57c9a6' })
            // #3632 — the death: a static burst, the zapper's engine winding
            // all the way down, and a low thud to land it (three layers, ours).
            audioController.playNoise(0.18, 0.22)
            audioController.playSweep(700, 70, 0.65, 'sawtooth', 0.11)
            audioController.playTone(110, 0.3, 'triangle', 0.1, 0.3)
            if (isAttractMode) { respawnAt = tickN + 60; return }
            lives--
            if (lives <= 0) {
                lives = 0
                // #12945 — bank THIS seat's total before anything moves it.
                scores[seat] = state.score
                // #12945 — the alternating law: seat 1's last life hands the
                // garden to seat 2 (fresh lives, fresh board, banner). Seat 2's
                // last life ends the match — the higher banked score wins, a
                // tie crowns nobody (matchWinner, the pure sim law).
                if (players === 2 && seat === 1) {
                    seat = 2
                    state.score = 0
                    lives = START_LIVES
                    nextExtraAt = EXTRA_LIFE_EVERY // each seat climbs the 12k ladder on its own
                    banner = 120
                    init() // seat 2 plays its own garden — the cabinet's turn change
                    audioController.playSweep(330, 990, 0.18, 'square', 0.08) // the handoff chirp
                    return
                }
                over = true
                if (players === 2) winner = matchWinner(scores[1], scores[2])
                // #12945 — the terminal banks the high score (house pattern).
                // The compare is the guard: once banked, score > topScore is
                // false. The attract branch above returns early — the demo's
                // score is never the player's best. In the duel the machine's
                // best is the crowned seat's total (solo: seat 1's, same as
                // before — scores[2] rests at 0).
                const best = Math.max(scores[1], scores[2])
                if (best > topScore) {
                    topScore = best
                    try { localStorage.setItem('arcade.centipede.top', String(topScore)) } catch { /* private mode */ }
                }
            } else {
                respawnAt = tickN + 60
            }
        }

        // #9554 — THE EXTRA LIFE (Wikipedia, verbatim): "An extra life is
        // awarded every 12,000 points." Every score site pays through here, so
        // the threshold is checked once — a crossing banks a life (the pure
        // sim law does the arithmetic) and rolls the next threshold
        // (12,000 / 24,000 / …). The chime is a short rising triad, distinct
        // from the wave jingle (660/990/1320) and the revive bell (880/1175).
        const addScore = (pts) => {
            state.score += pts
            const award = extraLifeAward(state.score, nextExtraAt)
            lives += award.lives
            nextExtraAt = award.nextExtraAt
            if (award.lives > 0) {
                audioController.playTone(1046, 0.07, 'square', 0.06)
                audioController.playTone(1318, 0.07, 'square', 0.06, 0.07)
                audioController.playTone(1568, 0.12, 'square', 0.07, 0.14)
            }
        }

        const update = () => {
            state.frame++
            tickN++
            // #3620 juice decays on its own clock — debris and digits fade
            // even under the terminal, nothing in here can outlive its life.
            state.fx.forEach((f) => { f.x += f.vx; f.y += f.vy; f.life-- })
            state.fx = state.fx.filter((f) => f.life > 0)
            if (over) return

            // #12945 — the between-players pause: while the banner counts down
            // the garden holds its breath (the cabinet freezes the field between
            // turns), then the incoming seat takes the zapper. tickN still runs
            // above, so the banner blinks and the respawn clocks stay honest.
            if (banner > 0) { banner--; return }

            // Respawn: back to the bottom pad, centipede restarts on top,
            // mushrooms persist (arcade death — not a hard reset).
            if (!playerAlive() && tickN >= respawnAt) {
                resetPlayer()
                spawnCentipede()
                audioController.playSweep(200, 600, 0.15, 'square', 0.07) // re-seat blip (#3632)
                // #3664 — the garden heals with the zapper (Wikipedia, verbatim):
                // poisoned and partially damaged mushrooms revert to normal,
                // 5 points each; caps shot away stay gone. Soft green sparkles
                // carry which caps came back; the two-note bell is ours.
                const hurt = state.mushrooms.filter((m) => m.poison || m.health < MUSHROOM_HEALTH)
                const healed = reviveGarden(state.mushrooms)
                if (healed > 0) {
                    addScore(healed * REVIVE_POINTS)
                    revivedTotal += healed
                    for (const m of hurt) {
                        state.fx.push({ x: m.x + 8, y: m.y + 8, vx: 0, vy: -0.4, life: 18, max: 18, color: '#8fe388' })
                    }
                    audioController.playTone(880, 0.05, 'triangle', 0.05)
                    audioController.playTone(1175, 0.08, 'triangle', 0.05, 0.07)
                }
                // The garden calms for the respawned zapper — the menagerie
                // leaves, and its cadence restarts from this tick.
                state.spider = null
                state.scorpion = null
                state.flea = null
                spiderAt = tickN + SPIDER_EVERY
                scorpionAt = tickN + SCORPION_EVERY
                fleaAt = 0
            }

            // --- AI LOGIC ---
            if (isAttractMode && playerAlive()) {
                // #3604 — the demo dodges: when a menace looms within reach
                // overhead, the WATCH seat sidesteps before it hunts.
                let dodge = 0
                ;[state.spider, state.flea, state.scorpion].forEach((t) => {
                    if (t && t.y > state.player.y - 110 && t.y < state.player.y + 12 && Math.abs(t.x - state.player.x) < 56) {
                        dodge = t.x >= state.player.x ? -1 : 1
                    }
                })
                // Find lowest centipede
                let target = null
                let maxY = -1
                state.centipedes.forEach(c => {
                    if (c.y > maxY) {
                        maxY = c.y
                        target = c
                    }
                })

                if (dodge !== 0) {
                    keys.ArrowLeft = dodge < 0
                    keys.ArrowRight = dodge > 0
                } else if (target) {
                    const dx = target.x - state.player.x
                    if (Math.abs(dx) > 4) {
                        if (dx > 0) { keys.ArrowRight = true; keys.ArrowLeft = false }
                        else { keys.ArrowLeft = true; keys.ArrowRight = false }
                    } else {
                        keys.ArrowRight = false; keys.ArrowLeft = false
                        // Fire
                        if (state.frame % 10 === 0) fireBullet()
                    }
                }
            }

            // Player Move
            if (playerAlive()) {
                if (keys.ArrowLeft) state.player.x -= PLAYER_SPEED
                if (keys.ArrowRight) state.player.x += PLAYER_SPEED
                if (keys.ArrowUp) state.player.y -= PLAYER_SPEED
                if (keys.ArrowDown) state.player.y += PLAYER_SPEED

                // Clamp Player to bottom area — #12222 gap 1: the pad strip at
                // the cabinet resolution is 64 px (the field law's bottom band
                // and the crawl-floor corridor live above it); the old 150 px
                // was a container-pixel figure.
                const safeZone = state.height - 64
                if (state.player.y < safeZone) state.player.y = safeZone
                if (state.player.y > state.height - 16) state.player.y = state.height - 16
                if (state.player.x < 0) state.player.x = 0
                if (state.player.x > state.width - 16) state.player.x = state.width - 16
            }

            // Bullets
            state.bullets.forEach((b, i) => {
                b.y += b.vy

                // #11147 — render-only wake: a spent-casing dash left at the
                // dart's tail each tick; the render fades them out by age.
                dartTrail.push({ x: b.x, y: b.y + 6, born: tickN })
                if (dartTrail.length > 12) dartTrail.shift()

                // Hit Mushroom?
                let hitMushroom = -1
                state.mushrooms.forEach((m, mi) => {
                    if (Math.abs(b.x - (m.x + 8)) < 8 && Math.abs(b.y - (m.y + 8)) < 8) {
                        hitMushroom = mi
                    }
                })

                if (hitMushroom !== -1) {
                    state.mushrooms[hitMushroom].health--
                    if (state.mushrooms[hitMushroom].health <= 0) {
                        const dead = state.mushrooms.splice(hitMushroom, 1)[0]
                        addScore(MUSHROOM_POINTS) // arcade: 1 pt per mushroom
                        burst(dead.x, dead.y, dead.poison ? '#ff2d2d' : MUSHROOM_SKIN[1].cap, 6, MUSHROOM_POINTS)
                        audioController.playFilteredNoise(0.09, 0.12, 1400)
                        audioController.playTone(150, 0.06, 'triangle', 0.07)
                    } else {
                        // #3632 — the chip: a two-tone woodblock click (hit, and
                        // a lower syllable an echo-length behind it).
                        audioController.playTone(340, 0.03, 'square', 0.07)
                        audioController.playTone(250, 0.035, 'square', 0.05, 0.03)
                    }
                    state.bullets.splice(i, 1)
                    return
                }

                // Hit Centipede?
                let hitSeg = -1
                state.centipedes.forEach((c, ci) => {
                    if (Math.abs(b.x - (c.x + 8)) < 12 && Math.abs(b.y - (c.y + 8)) < 12) {
                        hitSeg = ci
                    }
                })

                if (hitSeg !== -1) {
                    // Kill the segment: it turns into a mushroom where it fell,
                    // and the arcade table pays 100 for the head, 10 for body.
                    const seg = state.centipedes[hitSeg]
                    addScore(scoreForSegment(seg.head))
                    state.mushrooms.push({ x: Math.floor(seg.x / CELL_SIZE) * CELL_SIZE, y: Math.floor(seg.y / CELL_SIZE) * CELL_SIZE, health: MUSHROOM_HEALTH })

                    // The segment behind the gap becomes a new head — the
                    // arcade's chain rule (the pre-batch code punted on it).
                    state.centipedes.splice(hitSeg, 1)
                    if (state.centipedes[hitSeg]) {
                        state.centipedes[hitSeg].head = true
                        // #13053 — the rear sub-chain is a NEW train: it wears
                        // the next skin on the ladder, so the cut reads as two
                        // centipedes instead of one scatter.
                        const rearTrain = trainSeq++
                        // #3631 — the arcade's escape rule: the rear sub-chain
                        // behind every cut races at a compounded faster pace.
                        for (let j = hitSeg; j < state.centipedes.length; j++) {
                            state.centipedes[j].spd = splitSpd(state.centipedes[j].spd)
                            state.centipedes[j].train = rearTrain
                        }
                    }

                    // #3736 — the pop speaks the plant: cap chips + sprout ring
                    // at the cell that just received the new mushroom.
                    plantPop(seg.x, seg.y, Math.floor(seg.x / CELL_SIZE) * CELL_SIZE, Math.floor(seg.y / CELL_SIZE) * CELL_SIZE, seg.head, scoreForSegment(seg.head))
                    // #3632 — the segment pew: a fast falling chirp with a static
                    // tick underneath; the head dies brighter, two rising sparkle
                    // notes over the pew (the machine's exclamation mark).
                    audioController.playSweep(900, 180, 0.13, 'square', 0.11)
                    audioController.playNoise(0.05, 0.07)
                    if (seg.head) {
                        audioController.playTone(1300, 0.04, 'square', 0.07, 0.10)
                        audioController.playTone(1750, 0.05, 'square', 0.07, 0.16)
                    }
                    state.bullets.splice(i, 1)
                    return
                }

                // #3604 — Hit the menagerie? Spider first (three shots, bravery
                // bands), then scorpion (one shot, quicksilver), then flea (two
                // shots, each hit rains mushrooms). All inside the garden only.
                if (state.spider) {
                    const s = state.spider
                    if (Math.abs(b.x - (s.x + 8)) < 12 && Math.abs(b.y - (s.y + 8)) < 12) {
                        s.health--
                        state.bullets.splice(i, 1)
                        if (s.health <= 0) {
                            const dist = Math.abs(s.x - state.player.x) + Math.abs(s.y - state.player.y)
                            addScore(SPIDER_POINTS(dist))
                            spiderPop(s.x, s.y, SPIDER_POINTS(dist)) // #3749 — husk + leg shards, in its band's purple
                            state.spider = null
                            spiderAt = tickN + SPIDER_EVERY
                            // #3632 — the squelch-boing: down in a harsh buzz,
                            // a rubbery rebound ride back up, dust over it.
                            audioController.playSweep(320, 80, 0.22, 'square', 0.11)
                            audioController.playSweep(120, 300, 0.16, 'triangle', 0.08, null, 0.2)
                            audioController.playNoise(0.06, 0.08)
                        } else {
                            audioController.playFilteredNoise(0.1, 0.14, 700)
                            audioController.playTone(110, 0.08, 'triangle', 0.08)
                        }
                        return
                    }
                }
                if (state.scorpion) {
                    const s = state.scorpion
                    if (Math.abs(b.x - (s.x + 8)) < 12 && Math.abs(b.y - (s.y + 8)) < 10) {
                        addScore(SCORPION_POINTS)
                        scorpionPop(s.x, s.y, SCORPION_POINTS) // #3749 — chips + snapping shed pincers
                        state.scorpion = null
                        scorpionAt = tickN + SCORPION_EVERY
                        // #3632 — the sting: a whip-crack up then off, static on
                        // the strike — quicksilver deserves more than one beep.
                        audioController.playSweep(240, 1400, 0.12, 'square', 0.09)
                        audioController.playSweep(1400, 300, 0.2, 'sawtooth', 0.06, null, 0.12)
                        audioController.playNoise(0.05, 0.07)
                        state.bullets.splice(i, 1)
                        return
                    }
                }
                if (state.flea) {
                    const f = state.flea
                    if (Math.abs(b.x - (f.x + 8)) < 12 && Math.abs(b.y - (f.y + 8)) < 12) {
                        f.health--
                        rainMushrooms(2) // every hit rains the bonus mushrooms
                        state.bullets.splice(i, 1)
                        if (f.health <= 0) {
                            addScore(FLEA_POINTS)
                            burst(f.x, f.y, '#5ea8ff', 6, FLEA_POINTS)
                            state.flea = null
                            // #3632 — the hop pops off with a sparkle over the pop.
                            audioController.playSweep(520, 160, 0.14, 'square', 0.1)
                            audioController.playNoise(0.04, 0.06)
                            audioController.playTone(1400, 0.05, 'square', 0.06, 0.12)
                        } else {
                            // the chewed hopper pings, and the rain it shakes out
                            // hisses down through the garden.
                            audioController.playTone(760, 0.04, 'square', 0.07)
                            audioController.playFilteredNoise(0.12, 0.08, 1600, 0.03)
                        }
                        return
                    }
                }

                if (b.y < 0) {
                    // A shot that flies clear out of the field was aimed at the
                    // empty sky — the arcade answers with a flea, on cooldown so
                    // mashing can't summon a plague.
                    if (!state.flea && playerAlive() && tickN >= fleaAt && bulletEscapes(b.y)) {
                        spawnFlea(b.x)
                        fleaAt = tickN + FLEA_COOLDOWN
                        // #3632 — the sky answers with a zoom: the flea's dive-in
                        // falls in pitch as it drops from the top of the field.
                        audioController.playSweep(1500, 420, 0.22, 'square', 0.08)
                    }
                    state.bullets.splice(i, 1)
                }
            })

            // Centipede Logic
            // We need to look ahead for mushrooms
            state.centipedes.forEach(c => {
                // #9554 — the poison dive (Wikipedia, verbatim): "A centipede
                // touching a poison mushroom will attack straight down toward
                // the bottom, then return to normal behavior upon reaching it."
                // A diving segment ignores turns, drops and cap-bounces —
                // straight down at POISON_DIVE_SPEED — until the floor pins it.
                if (c.dive) {
                    c.y += POISON_DIVE_SPEED
                } else {
                    // Move — #3631 stacks the chain's own speed (wave pace ×
                    // split boosts) under everything. The venom double-speed
                    // rule is gone: poison now dives (#9554).
                    c.x += (c.spd || 1) * c.vx
                    c.y += c.vy

                    // Turn/Drop Logic
                    let hitSide = (c.x < 0 || c.x > state.width - 16)
                    let hitPoison = false
                    let hitShroom = state.mushrooms.some(m => {
                        if (!(Math.abs(c.x - m.x) < 10 && Math.abs(c.y - m.y) < 10)) return false
                        if (m.poison) hitPoison = true
                        return true
                    })
                    if (hitPoison) poisonSegment(c, state.height) // #9554 — venom arms the dive

                    if (hitSide || hitShroom) {
                        // If just hit, drop down
                        if (c.vy === 0) { // Only if moving horizontally
                            c.vy = CELL_SIZE / 8 // Start drop
                            // c.vx = 0? No, usually descend then flip.
                            // Simplified: Instant drop and reverse
                            if (!c.crawl) c.y += CELL_SIZE // #9387 — the floor row holds: a crawler flips, never sinks
                            c.vx = -c.vx
                            // Unstuck from wall
                            if (c.x < 0) c.x = 0
                            if (c.x > state.width - 16) c.x = state.width - 16
                            c.vy = 0
                        }
                    }
                }

                // #9387 — the bottom law: "Once the centipede reaches the
                // bottom of the screen, it stays within the player area"
                // (Wikipedia). The column pins to the shootable crawl floor
                // and crawls there — wall-bouncing, still contact-killing —
                // until the zapper clears it. Dice-free: ?seed=N replays.
                // #9554 — "…then return to normal behavior upon reaching it":
                // the dive ends the moment the floor pins the segment.
                const pinned = crawlClamp(c, state.height)
                if (pinned && c.dive) { c.dive = false; c.vy = 0 }

                // Collision with Player (honors the respawn grace)
                if (playerAlive() && tickN >= invulnUntil && Math.abs(c.x - state.player.x) < 12 && Math.abs(c.y - state.player.y) < 12) {
                    killPlayer()
                }
            })

            // #9567 — SIDE-HEADS: the second half of the bottom law. The moment
            // the column's front touches the crawl floor the garden fights back:
            // one-segment heads emerge from the screen edges and patrol the
            // player band — same array, same laws (contact kill, bullet hit,
            // venom, the spider's appetite) — until the wave is cleared. The
            // latch arms once; every emergence dice (side, row, jitter) rides
            // the run's stream, so ?seed=N replays stay bit-exact.
            if (!sideHeadsArmed && state.centipedes.some((c) => c.crawl)) {
                sideHeadsArmed = true
                sideHeadAt = tickN + sideHeadEvery(wave)
            }
            if (sideHeadsArmed && state.centipedes.length) {
                const heads = state.centipedes.filter((c) => c.side).length
                if (heads < SIDE_HEAD_CAP && tickN >= sideHeadAt) {
                    const seg = sideHeadSpec(rand, wave, state.width, state.height)
                    seg.train = trainSeq++ // #13053 — each emergence is its own train
                    state.centipedes.push(seg)
                    sideHeadsBorn++
                    sideHeadAt = tickN + sideHeadEvery(wave) + Math.floor(rand() * SIDE_HEAD_JITTER)
                    // The emergence tells: a pale burst at the edge cell and a
                    // low burrowing chirp — the head announces where it lands.
                    burst(seg.x, seg.y, '#ffffff', 5, 0)
                    audioController.playSweep(240, 90, 0.16, 'sawtooth', 0.08)
                }
            }

            // #3632 — THE MUNCH. The swarm is never silent: its column clacks
            // as it moves, two syllables alternating, and munchCue (sim.js)
            // rises in pitch and tightens the interval the nearer the lowest
            // segment comes to the zapper — the arcade's dread curve, pure
            // arithmetic. The clack pauses with the swarm (respawn dark time).
            if (state.centipedes.length && playerAlive()) {
                let lowest = state.centipedes[0]
                for (const c of state.centipedes) if (c.y > lowest.y) lowest = c
                const cue = munchCue(Math.abs(lowest.x - state.player.x) + Math.abs(lowest.y - state.player.y))
                if (tickN >= munchAt) {
                    munchAlt = !munchAlt
                    audioController.playTone(munchAlt ? cue.freq : Math.round(cue.freq * 0.75), 0.03, 'square', 0.05)
                    munchAt = tickN + cue.every
                }
            } else {
                munchAt = tickN // silent while dead — restart the chew on landing
            }

            if (state.centipedes.length === 0) {
                wave += 1 // #3631 — the field rebuilds one rung faster
                spawnCentipede() // Next level
                // #3632 — the wave jingle: three rising arcade notes (ours,
                // original), the garden's round bell instead of one long sine.
                audioController.playTone(660, 0.07, 'square', 0.09)
                audioController.playTone(990, 0.07, 'square', 0.09, 0.09)
                audioController.playTone(1320, 0.12, 'square', 0.09, 0.18)
            }

            // --- #3604 menagerie: the garden walks --------------------------
            if (!state.spider && tickN >= spiderAt) spawnSpider()
            if (!state.scorpion && tickN >= scorpionAt) {
                spawnScorpion()
                // #3632 — the quicksilver announces its crossing with a low hiss.
                audioController.playFilteredNoise(0.35, 0.09, 500)
            }

            if (state.spider) {
                const s = state.spider
                if (s.chomp > 0) s.chomp-- // #3733 — the jaw clamp decays on the tick clock
                let bounced = false // #3632 — did the eater strike something this tick?
                // Seek: every so often the eater leans toward the nearest
                // mushroom it can smell — that's the bounce grammar of the
                // arcade's lunch run.
                if (tickN >= s.seekAt) {
                    let best = null, bestD = 1e9
                    state.mushrooms.forEach((m) => {
                        const d = Math.abs(m.x - s.x) + Math.abs(m.y - s.y)
                        if (d < bestD) { bestD = d; best = m }
                    })
                    if (best) {
                        if (Math.abs(best.x - s.x) > 4) s.vx = Math.sign(best.x - s.x) * 2
                        if (Math.abs(best.y - s.y) > 4) s.vy = Math.sign(best.y - s.y) * 2
                    }
                    s.seekAt = tickN + 90
                }
                s.x += s.vx
                s.y += s.vy
                if (s.x < 0) { s.x = 0; s.vx = -s.vx; bounced = true }
                if (s.x > state.width - 16) { s.x = state.width - 16; s.vx = -s.vx; bounced = true }
                const sTop = Math.round(state.height * 0.3), sBottom = state.height - 16
                if (s.y < sTop) { s.y = sTop; s.vy = -s.vy; bounced = true }
                if (s.y > sBottom) { s.y = sBottom; s.vy = -s.vy; bounced = true }
                // #3632 — the spider boing: every ricochet is a rubbery spring,
                // the eater announces itself across the garden.
                if (bounced) audioController.playSweep(140, 340, 0.07, 'triangle', 0.07)
                // Eat everything it touches — the garden shrinks behind it.
                const before = state.mushrooms.length
                state.mushrooms = state.mushrooms.filter((m) => !(Math.abs(m.x - s.x) < 12 && Math.abs(m.y - s.y) < 12))
                if (state.mushrooms.length < before) audioController.playFilteredNoise(0.07, 0.1, 900)
                // #3726 — the eater takes bites out of the column too. Eaten
                // is NOT shot: the lunch is gone (no mushroom planted where it
                // fell) and only the shooter's kill pays, so a bug-kill banks
                // nothing. The chain splits by the existing cut law (#3631):
                // the segment behind the gap grows a head and the rear sub-
                // chain takes the split boost. One chew per tick — the spider
                // chews, it doesn't mow.
                for (let i = state.centipedes.length - 1; i >= 0; i--) {
                    if (!spiderDevours(s, state.centipedes[i])) continue
                    const seg = state.centipedes.splice(i, 1)[0]
                    if (state.centipedes[i]) {
                        state.centipedes[i].head = true
                        const rearTrain = trainSeq++ // #13053 — the chewed chain splits into a new train
                        for (let j = i; j < state.centipedes.length; j++) {
                            state.centipedes[j].spd = splitSpd(state.centipedes[j].spd)
                            state.centipedes[j].train = rearTrain
                        }
                    }
                    bitesTotal++
                    huskBreak(seg.x, seg.y, '#c17bff') // #3749 — the victim's husk, no digits: it pays 0
                    state.fx.push(biteFlash(seg.x, seg.y)) // #3733 — the fall site flashes white: the lunch is SEEN
                    s.chomp = CHOMP_FRAMES // #3733 — the spider clamps its jaws over the bite
                    // #3726 — the crunch: a low mauling under a wet squelch,
                    // distinct from the shooter's pew and the cap-chew click.
                    audioController.playSweep(220, 60, 0.12, 'square', 0.09)
                    audioController.playFilteredNoise(0.08, 0.12, 500)
                    break // one bite per tick
                }
                if (playerAlive() && tickN >= invulnUntil && Math.abs(s.x - state.player.x) < 12 && Math.abs(s.y - state.player.y) < 12) killPlayer()
            }

            if (state.scorpion) {
                const s = state.scorpion
                s.wobble++
                if (s.wobble % 36 === 0) s.vy = -s.vy // the zigzag dip
                s.x += s.vx
                s.y += s.vy
                if (s.y < 60) { s.y = 60; s.vy = 1 }
                // #12222 gap 1 — the streak's floor is the garden's bottom
                // (the pad strip starts at height-64), not height-180 (a
                // container-pixel figure that at 288 px left the top third).
                if (s.y > state.height - 64) { s.y = state.height - 64; s.vy = -1 }
                // Venom trail: every full cap under the streak turns red.
                state.mushrooms.forEach((m) => {
                    if (Math.abs(m.x - s.x) < 10 && Math.abs(m.y - s.y) < 10 && poisonMushroom(m)) {
                        m.poisonAt = tickN // #3633 — the crawl stamps the moment
                        // #3632 — venom sizzles: a detuned two-note fizz, not a
                        // plain blip (each cap is only sizzled once — no spam).
                        audioController.playTone(820, 0.03, 'sawtooth', 0.045)
                        audioController.playTone(1230, 0.035, 'sawtooth', 0.035, 0.02)
                    }
                })
                // #3726 — the quicksilver stings the column too: a segment its
                // body touches takes the same venom law the caps already do —
                // the red mark, and the armed dive (#9554).
                state.centipedes.forEach((c) => {
                    if (!c.fast && scorpionStings(s, c)) {
                        poisonSegment(c, state.height)
                        stingsTotal++
                        state.fx.push(stingFlash(c.x, c.y)) // #3733 — warm venom spark: a column sting reads distinct from cap-venom
                        audioController.playTone(980, 0.03, 'sawtooth', 0.045) // the sting hiss
                    }
                })
                if (playerAlive() && tickN >= invulnUntil && Math.abs(s.x - state.player.x) < 12 && Math.abs(s.y - state.player.y) < 12) killPlayer()
                // The streak exits the far side and the desert resumes.
                if (s.x < -20 || s.x > state.width + 4) {
                    state.scorpion = null
                    scorpionAt = tickN + SCORPION_EVERY
                }
            }

            if (state.flea) {
                const f = state.flea
                // #9554 — the trail law: "occasionally leaving a trail of
                // mushrooms in their path when only a few mushrooms are in the
                // player movement area". At each row crossing, when the garden
                // runs low (<= TRAIL_FEW caps), the drop seeds a fresh cap —
                // health 4 (MUSHROOM_HEALTH), on the grid, in the field bands
                // only (#3620), never stacked, dice on the run's stream so
                // ?seed=N replays stay bit-exact.
                const prevRow = Math.floor(f.y / CELL_SIZE)
                f.y += f.vy
                const row = Math.floor(f.y / CELL_SIZE)
                if (row !== prevRow && state.mushrooms.length <= TRAIL_FEW && rand() < TRAIL_DICE) {
                    // #12222 gap 1 — the field law's own bands (sim.js).
                    const top = fieldTop()
                    const bottom = fieldBottom(state.height)
                    if (row >= top && row < bottom &&
                        !state.mushrooms.some((m) => m.x === f.x && m.y === row * CELL_SIZE)) {
                        state.mushrooms.push({ x: f.x, y: row * CELL_SIZE, health: MUSHROOM_HEALTH })
                    }
                }
                // The arcade's exit: the flea disappears upon touching the
                // bottom of the screen — no bounce, no sound, no grace period.
                if (f.y >= state.height) state.flea = null
                else if (playerAlive() && tickN >= invulnUntil && Math.abs(f.x - state.player.x) < 12 && Math.abs(f.y - state.player.y) < 12) killPlayer()
            }
        }

        // art(#3413): original Centipede mushrooms — a toadstool silhouette (cap +
        // stem) with a coherent per-health palette (violet→teal→amber→pink, the
        // arcade's "mushroom changes colour as you chew it"), a stepped dome, a
        // lighter cap highlight, a dark underside and cream stem shading. All
        // generated in code; nothing traced. Render-only: the field, hitboxes
        // and health→shrink law are untouched, and the sprite stays inside the
        // same 16px cell the collision code tests (m.x+8 ±8).
        const MUSHROOM_SKIN = {
            4: { cap: '#a86cf5', dark: '#6f3fc0', lite: '#d9c2ff' }, // full — the fourth shot (#9554)
            3: { cap: '#2fd6c3', dark: '#17988a', lite: '#a6f5ec' },
            2: { cap: '#f0a02e', dark: '#b56d10', lite: '#ffd98f' },
            1: { cap: '#ff5c8a', dark: '#c22f5b', lite: '#ffb6c8' },
        }
        // art(#10089): the garden lights itself. The look page's promise
        // ("the toadstools glow like lamp-light") was draw-code silence — caps
        // sat as flat colour on a void. Every cap now hangs a halo in its own
        // hue (venom red included), pre-rendered per colour into an offscreen
        // canvas so a frame costs one drawImage per cap. #11123: the halo speaks
        // the frame's pixel language — stepped bands with checker-dithered seams
        // (the excitebike sun lesson, #11089), not a smooth radial blur; a lamp
        // in a chunky-pixel garden rings, it does not bokeh. Tighter radius so
        // clover neighbours stay separate lamps, not one fused mass. Render-only:
        // hitboxes, pace and the sim never see the light.
        const GLOW_R = 13
        const GLOW_BANDS = [
            { r: 4.5, a: 0.30 },
            { r: 7.5, a: 0.17 },
            { r: 10.5, a: 0.09 },
            { r: GLOW_R, a: 0.045 },
        ]
        const glowCache = new Map()
        const capGlow = (hex) => {
            let cv = glowCache.get(hex)
            if (cv) return cv
            cv = document.createElement('canvas')
            cv.width = cv.height = GLOW_R * 2
            const g = cv.getContext('2d')
            const r = parseInt(hex.slice(1, 3), 16)
            const gg = parseInt(hex.slice(3, 5), 16)
            const b = parseInt(hex.slice(5, 7), 16)
            // per-pixel bands: the first band whose radius the pixel reaches,
            // with the boundary jittered +-0.7px on a checker so each seam is a
            // dither lattice instead of a smooth curve
            const img = g.createImageData(GLOW_R * 2, GLOW_R * 2)
            const px = img.data
            for (let y = 0; y < GLOW_R * 2; y++) {
                for (let x = 0; x < GLOW_R * 2; x++) {
                    const dist = Math.hypot(x - GLOW_R + 0.5, y - GLOW_R + 0.5)
                    const j = (x + y) % 2 === 0 ? 0.7 : -0.7
                    let a = 0
                    for (const band of GLOW_BANDS) {
                        if (dist <= band.r + j) { a = band.a; break }
                    }
                    if (!a) continue
                    const o = (y * GLOW_R * 2 + x) * 4
                    px[o] = r
                    px[o + 1] = gg
                    px[o + 2] = b
                    px[o + 3] = Math.round(a * 255)
                }
            }
            g.putImageData(img, 0, 0)
            glowCache.set(hex, cv)
            return cv
        }
        const drawMushroom = (m) => {
            const c = m.poison
                ? { cap: '#ff2d2d', dark: '#a3111a', lite: '#ffb3b3' } // scorpion venom (arcade red)
                : (MUSHROOM_SKIN[m.health] || MUSHROOM_SKIN[1])
            const capW = m.health === 4 ? 14 : m.health === 3 ? 12 : m.health === 2 ? 10 : 8
            const capX = m.x + Math.round((16 - capW) / 2)
            const capY = m.y + 2
            const capH = 6
            const stemX = m.x + 6
            const stemY = capY + capH - 1
            // art(#10089): the halo first — the cap reads as a light source
            // planted in the dark garden, not a sticker on a void.
            ctx.drawImage(capGlow(c.cap), capX + Math.round(capW / 2) - GLOW_R, capY + 3 - GLOW_R)
            // stem (#12222 gap 2) — a toadstool stem, not a toothpick: one
            // shade step where the cap's lip shadows it, a cream shaft shaded
            // on the right, and a base that flares into the garden so the
            // silhouette plants the cap instead of floating it. The venom
            // never climbs the stem.
            ctx.fillStyle = '#a68e5c'
            ctx.fillRect(stemX, stemY + 1, 4, 1)
            ctx.fillStyle = '#ecdcac'
            ctx.fillRect(stemX, stemY + 2, 4, 1)
            ctx.fillRect(stemX - 1, stemY + 3, 6, 2)
            ctx.fillStyle = '#c8b17f'
            ctx.fillRect(stemX + 3, stemY + 2, 1, 1)
            ctx.fillRect(stemX + 4, stemY + 3, 1, 2)
            // #3633 — the venom crawl: poisoned caps fill column-by-column
            // from the left tip (a drip trails the frontier), then settle in
            // a red that glints. Render-only — the hit law is untouched.
            const crawl = m.poison ? (m.poisonAt == null ? 1 : Math.min(1, (tickN - m.poisonAt) / 60)) : 1
            // shimmer cadence — one clock, shared with the fast segments.
            const shimmer = Math.floor(tickN / 6) % 2 === 0
            const venom = m.poison ? {
                cap: shimmer ? '#ff2d2d' : '#ff6b5e',
                dark: shimmer ? '#a3111a' : '#d4242a',
                lite: shimmer ? '#ffb3b3' : '#ffffff',
            } : c
            // cap-lip overhang (#12222 gap 2): the brim reaches a pixel past
            // the body on each side — a lit top row over a dark underside row
            // — so the cap reads as a toadstool's lip, not a dome on a stick.
            ctx.fillStyle = c.cap
            ctx.fillRect(capX - 1, capY + capH - 2, capW + 2, 1)
            ctx.fillStyle = c.dark
            ctx.fillRect(capX - 1, capY + capH - 1, capW + 2, 1)
            ctx.fillStyle = c.cap
            ctx.fillRect(capX, capY + 1, capW, capH - 3)
            ctx.fillRect(capX + 2, capY, capW - 4, 2)
            // top-left highlight
            ctx.fillStyle = c.lite
            ctx.fillRect(capX + 2, capY + 1, 2, 2)
            // toadstool spots on a full mushroom
            if (m.health === 4) {
                ctx.fillStyle = '#ffffff'
                ctx.fillRect(capX + capW - 5, capY + 2, 2, 2)
                ctx.fillRect(capX + 4, capY + 3, 2, 1)
            }
            if (m.poison) {
                if (crawl >= 1) {
                    // settled: whole cap in venom, with a bright glint sweeping the cap
                    ctx.fillStyle = venom.cap
                    ctx.fillRect(capX - 1, capY + capH - 2, capW + 2, 1)
                    ctx.fillStyle = venom.dark
                    ctx.fillRect(capX - 1, capY + capH - 1, capW + 2, 1)
                    ctx.fillStyle = venom.cap
                    ctx.fillRect(capX, capY + 1, capW, capH - 3)
                    ctx.fillRect(capX + 2, capY, capW - 4, 2)
                    ctx.fillStyle = venom.lite
                    ctx.fillRect(capX + 2, capY + 1, 2, 2)
                    const cols = Math.max(1, Math.ceil(capW / 2))
                    const glintX = capX + (Math.floor(tickN / 6) % cols) * 2
                    ctx.fillStyle = shimmer ? '#ffffff' : '#ffd0c2'
                    ctx.fillRect(Math.min(glintX, capX + capW - 2), capY + 1, 2, 2)
                } else {
                    // mid-crawl: reached columns render venom, the boundary
                    // column fills in, the drip hangs off the cap's edge.
                    const cols = Math.max(1, Math.ceil(capW / 2))
                    const frontier = crawl * cols
                    const fullCols = Math.floor(frontier)
                    const boundary = Math.min(cols - 1, fullCols)
                    const through = frontier - fullCols // 0..1 how far into the boundary column
                    for (let col = 0; col < fullCols; col++) {
                        const colX = capX + col * 2
                        ctx.fillStyle = venom.cap
                        ctx.fillRect(colX, capY + 1, 2, capH - 3)
                        ctx.fillRect(colX, capY + capH - 2, 2, 1) // lip top
                        ctx.fillStyle = venom.dark
                        ctx.fillRect(colX, capY + capH - 1, 2, 1) // lip underside
                        ctx.fillRect(colX + 2, capY, 2, 2) // dome inset keeps the step
                    }
                    // the brim's overhang pixels ride the frontier: the left
                    // one as soon as the first column turns, the right one once
                    // the last column does
                    if (fullCols >= 1) {
                        ctx.fillStyle = venom.cap
                        ctx.fillRect(capX - 1, capY + capH - 2, 1, 1)
                        ctx.fillStyle = venom.dark
                        ctx.fillRect(capX - 1, capY + capH - 1, 1, 1)
                    }
                    if (fullCols >= cols) {
                        ctx.fillStyle = venom.cap
                        ctx.fillRect(capX + capW, capY + capH - 2, 1, 1)
                        ctx.fillStyle = venom.dark
                        ctx.fillRect(capX + capW, capY + capH - 1, 1, 1)
                    }
                    const bx = capX + boundary * 2
                    const bodyH = Math.max(1, Math.round((capH - 3) * (0.4 + 0.6 * through)))
                    ctx.fillStyle = venom.cap
                    ctx.fillRect(bx, capY + 1, 2, bodyH)
                    ctx.fillStyle = venom.dark
                    ctx.fillRect(bx, capY + capH - 2, 2, 2) // the frontier's brim reads dark
                    // the drip trailing the frontier — venom off the cap's edge
                    const drip = 1 + Math.round(through * 2)
                    ctx.fillRect(bx + 1, capY + capH, 1, drip)
                }
            }
        }

        // #3604 — the menagerie sprites. Chunky 16px pixel bugs in the
        // arcade's roles: the purple eater with eight skittering legs, the
        // orange streak with raised claws and curled tail, the tiny blue
        // hopper. All drawn in code; legs animate on a frame parity like the
        // centipede already does (one clock, one garden).
        const drawSpider = (s) => {
            const step = Math.floor(state.frame / 6) % 2 === 0
            const chomp = s.chomp > 0 // #3733 — legs clamp and fangs drop the tick after a bite
            ctx.strokeStyle = '#b48cff'
            for (let i = 0; i < 4; i++) {
                const ly = s.y + 3 + i * 2
                const dx = chomp ? 1 : step ? 5 : 3, dy = step ? -2 : 3
                ctx.beginPath(); ctx.moveTo(s.x + 3, ly); ctx.lineTo(s.x + 3 - dx, ly + dy); ctx.stroke()
                ctx.beginPath(); ctx.moveTo(s.x + 13, ly); ctx.lineTo(s.x + 13 + dx, ly + dy); ctx.stroke()
            }
            ctx.fillStyle = '#7f5cff' // body
            ctx.fillRect(s.x + 3, s.y + 2, 10, chomp ? 10 : 9) // #3733 — the body hunches over the kill
            ctx.fillStyle = '#b48cff' // head + back highlight
            ctx.fillRect(s.x + 5, s.y + 1, 6, 3)
            ctx.fillStyle = '#ffd23f' // eyes
            ctx.fillRect(s.x + 6, s.y + 5, 1, 1)
            ctx.fillRect(s.x + 9, s.y + 5, 1, 1)
            if (chomp) {
                ctx.fillStyle = '#ffffff' // #3733 — fangs
                ctx.fillRect(s.x + 6, s.y + 12, 1, 2)
                ctx.fillRect(s.x + 9, s.y + 12, 1, 2)
            }
        }
        // art(#12222 gap 4): the menagerie reads as CHARACTERS at 1x, not
        // specks. Both sprites keep the garden's pixel language — the
        // light-from-above ladder (lit crest over mid body over dark
        // underside), chunky 2px masses, gait on the wall-clock frame like
        // the chain's legs — and stay inside the 16px cell the collision
        // code tests. Render-only: no sim field, no die, no hitbox moved.
        const drawScorpion = (s) => {
            const flip = s.vx < 0
            // mirror an offset into cell coords so the whole bug faces travel
            const rx = (o, w = 1) => (flip ? s.x + 16 - o - w : s.x + o)
            const step = Math.floor(state.frame / 4) % 2 === 0
            const snap = step ? 0 : 1 // claw notch: open on one parity, shut on the next
            // legs — four near-side walkers on the gait clock, dark as the
            // carapace's underside so they hang under the body, not through it
            ctx.strokeStyle = '#b56d10'
            for (let i = 0; i < 4; i++) {
                const lx = rx(5 + i * 2)
                const reach = (i + (step ? 1 : 0)) % 2 === 0 ? 1 : -1
                ctx.beginPath(); ctx.moveTo(lx, s.y + 9); ctx.lineTo(lx + reach, s.y + 12); ctx.stroke()
            }
            // carapace — the ladder: dark underside row, mid body, lit crest,
            // and two dark seams splitting the abdomen into plates
            ctx.fillStyle = '#b56d10'
            ctx.fillRect(rx(4, 8), s.y + 9, 8, 1)
            ctx.fillStyle = '#f0a02e'
            ctx.fillRect(rx(4, 8), s.y + 6, 8, 3)
            ctx.fillStyle = '#ffd98f'
            ctx.fillRect(rx(5, 5), s.y + 6, 5, 1)
            ctx.fillStyle = '#b56d10'
            ctx.fillRect(rx(7), s.y + 7, 1, 2)
            ctx.fillRect(rx(10), s.y + 7, 1, 2)
            // tail — three joints rising off the rear and curling forward over
            // the back, each knuckle wearing a lit top row; the stinger hooks
            // down ahead with a wet tip, venom still on it
            ctx.fillStyle = '#f0a02e'
            ctx.fillRect(rx(2, 2), s.y + 4, 2, 3)
            ctx.fillRect(rx(2, 2), s.y + 2, 2, 2)
            ctx.fillStyle = '#ffd98f'
            ctx.fillRect(rx(2, 2), s.y + 2, 2, 1)
            ctx.fillStyle = '#f0a02e'
            ctx.fillRect(rx(5, 3), s.y + 1, 3, 2)
            ctx.fillStyle = '#ffd98f'
            ctx.fillRect(rx(5, 3), s.y + 1, 3, 1)
            ctx.fillStyle = '#ff5c8a'
            ctx.fillRect(rx(7, 2), s.y + 2, 2, 2)
            ctx.fillStyle = '#ff9db4'
            ctx.fillRect(rx(8), s.y + 4, 1, 1)
            // claws — a wrist and two fingers with a notch between: the gap
            // opens and shuts on the gait clock so the reach reads as grip
            ctx.fillStyle = '#f0a02e'
            ctx.fillRect(rx(12, 2), s.y + 6, 2, 2)
            ctx.fillRect(rx(14, 3), s.y + 5, 3, 1)
            ctx.fillRect(rx(14, 3), s.y + 6 + snap, 3, 1)
            ctx.fillStyle = '#b56d10'
            ctx.fillRect(rx(13), s.y + 6, 1, 2)
        }
        const drawFlea = (f) => {
            const hop = Math.floor(state.frame / 5) % 2 === 0
            // art(#12222 gap 4): the sky's answer reads as a DIVER at 1x — an
            // arched hump back on the light ladder over a head-down pose, the
            // teal eye leading the drop, antennae feeling ahead, and one
            // folded spring leg per side that extends on the hop clock with a
            // one-pixel bob so the fall pulses. The fall itself is the sim's;
            // the pose is decor on the same wall-clock frame.
            const y = f.y + (hop ? 0 : 1)
            // spring legs — femur kicked back from the hip, tibia snapping
            // down; folded under the body on one parity, extended on the next
            ctx.fillStyle = '#5c6bff'
            ctx.fillRect(f.x + 2, y + 5, 2, hop ? 3 : 2)
            ctx.fillRect(f.x + 12, y + 5, 2, hop ? 3 : 2)
            ctx.fillStyle = '#3a46b8'
            ctx.fillRect(f.x + 3, y + (hop ? 8 : 7), 1, hop ? 3 : 4)
            ctx.fillRect(f.x + 12, y + (hop ? 8 : 7), 1, hop ? 3 : 4)
            // hump back — peak, lit crest, mid body, dark underside, seam
            ctx.fillStyle = '#5c6bff'
            ctx.fillRect(f.x + 6, y + 2, 4, 2)
            ctx.fillStyle = '#a6b4ff'
            ctx.fillRect(f.x + 5, y + 3, 6, 1)
            ctx.fillStyle = '#5c6bff'
            ctx.fillRect(f.x + 4, y + 4, 8, 3)
            ctx.fillStyle = '#3a46b8'
            ctx.fillRect(f.x + 5, y + 7, 6, 1)
            ctx.fillRect(f.x + 8, y + 4, 1, 3)
            // head-down: jaw, the teal eye leading the drop, antennae ahead
            ctx.fillStyle = '#5c6bff'
            ctx.fillRect(f.x + 6, y + 8, 4, 2)
            ctx.fillStyle = '#3a46b8'
            ctx.fillRect(f.x + 6, y + 9, 4, 1)
            ctx.fillStyle = '#2fd6c3'
            ctx.fillRect(f.x + 9, y + 8, 1, 1)
            ctx.fillRect(f.x + 5, y + 10, 1, 1)
            ctx.fillRect(f.x + 10, y + 10, 1, 1)
            // front legs tucked at the thorax
            ctx.strokeStyle = '#3a46b8'
            ctx.beginPath(); ctx.moveTo(f.x + 5, y + 7); ctx.lineTo(f.x + 4, y + 9); ctx.stroke()
            ctx.beginPath(); ctx.moveTo(f.x + 10, y + 7); ctx.lineTo(f.x + 11, y + 9); ctx.stroke()
        }

        // #5191 — the turret: the arcade's player role in the garden's own
        // chunky language — a lit muzzle, a stepped shoulder, a body over a
        // dark underside and a base skirt. One glyph, two jobs: the ship on
        // the floor and the small ships that are the remaining lives.
        const drawShipGlyph = (x, y, fx) => {
            // art(#12218): the live ship and the reserve pips shared one bright
            // silhouette, so at 1x the eye could not tell the hero from its own
            // echoes on the earth strip. Two render-only changes: the pips wear
            // a dimmed palette (reserves read quiet), and the live ship wears a
            // 1px moat of the garden's dark — the silhouette one pixel fat under
            // the white, so the cluster pops off the mid-green soil and the dark
            // field alike (the #12209 cabin trick, in the garden's own language).
            const live = !!fx
            const body = live ? '#e8e8f2' : '#a7a7b6'
            const dark = live ? '#9d9db2' : '#7b7b8c'
            const lit = live ? '#ffffff' : '#cfcfda'
            // art(#8670): the glide — the glyph leans into travel and the
            // thrust plume rides under the skirt. The life pips call it without
            // fx and stay still, so the live ship reads apart from the pips at
            // a glance (ART.md rule 2: the hero moves, something trails).
            const lean = fx && Math.abs(fx.vx) > 0.4 ? (fx.vx > 0 ? 1 : -1) : 0
            if (live) {
                ctx.fillStyle = '#07120c'
                ctx.fillRect(x + 6 + lean, y, 4, 7)        // barrel + shoulder moat
                ctx.fillRect(x + 4 + lean, y + 4, 8, 4)    // shoulder step moat
                ctx.fillRect(x + 2, y + 6, 12, 6)          // body + underside moat
                ctx.fillRect(x + 1 - lean, y + 12, 14, 4)  // skirt + fin-tip moat
            }
            ctx.fillStyle = body; ctx.fillRect(x + 7 + lean, y + 1, 2, 5)   // barrel
            ctx.fillStyle = dark; ctx.fillRect(x + 8 + lean, y + 1, 1, 5)   // barrel shade
            ctx.fillStyle = lit;  ctx.fillRect(x + 7 + lean, y, 2, 1)       // muzzle glint
            ctx.fillStyle = body; ctx.fillRect(x + 5 + lean, y + 5, 6, 2)   // shoulder step
            ctx.fillStyle = body; ctx.fillRect(x + 3, y + 7, 10, 4)  // body
            // art(#10121): the resting silhouette. A teal canopy window gives
            // the body a face and flared skirt fins give it a stance, so at
            // phone scale the hero reads as a character, not a white cluster
            // (the plume + sparks stay the motion half, judged in play).
            ctx.fillStyle = live ? '#57c9a6' : '#3f8f76'; ctx.fillRect(x + 6, y + 7, 4, 2) // canopy
            ctx.fillStyle = lit;  ctx.fillRect(x + 6, y + 7, 2, 1)   // canopy glint
            ctx.fillStyle = dark; ctx.fillRect(x + 3, y + 11, 10, 2) // underside
            ctx.fillStyle = body; ctx.fillRect(x + 2 - lean, y + 13, 12, 2) // skirt
            ctx.fillStyle = dark; ctx.fillRect(x + 2 - lean, y + 14, 12, 1)
            ctx.fillStyle = dark; ctx.fillRect(x + 1 - lean, y + 13, 1, 2)  // fin tips
            ctx.fillStyle = dark; ctx.fillRect(x + 14 - lean, y + 13, 1, 2)
            ctx.fillStyle = lit;  ctx.fillRect(x + 4, y + 7, 2, 1)   // lit corner
            if (fx) {
                // the live ship's gunport — the pips call this glyph
                // without fx and stay clean, so the ship the player drives
                // reads apart from them even at rest
                ctx.fillStyle = dark
                ctx.fillRect(x + 7, y + 9, 2, 1)
            }
            // the thrust plume — flicker on the garden's one clock, taller the
            // longer the glide runs; this is what settles after the motion ends.
            if (fx && fx.thrust > 0) {
                const h = 1 + Math.round(fx.thrust / 2)
                const flick = Math.floor(tickN / 4) % 2 === 0
                ctx.fillStyle = flick ? lit : dark
                ctx.fillRect(x + 6 - lean, y + 15, 4, h)
                ctx.fillStyle = flick ? dark : body
                ctx.fillRect(x + 4 - lean, y + 15, 2, Math.max(1, h - 1))
                ctx.fillRect(x + 10 - lean, y + 15, 2, Math.max(1, h - 1))
            }
        }

        // art(#5928): the garden gets its ground — a render-only backdrop.
        // The arcade's black is a backdrop, not a texture budget (ART.md #3):
        // a near-black vertical gradient, a seeded static spore dither, dim
        // stalk silhouettes for mid-depth and an earth-and-grass strip under
        // the zapper's pad, so the caps read as planted in a garden instead of
        // floating in a void. Seeded PRNG, built once per size into an
        // offscreen canvas at device resolution (crisp 1px at any dpr) — pure
        // render: field, hitboxes, pace and the marquee are untouched.
        const bgCache = { key: '', canvas: null }
        // art(#8670): the zapper's glide — ART.md rule 2 for the hero the
        // player watches: lean into travel, a thrust plume while moving, and a
        // settling trail of spent sparks behind it. Render-only: the frame's
        // own step feeds it; positions, hitboxes and pace are untouched.
        const shipFx = { px: null, vx: 0, thrust: 0, trail: [] }
        const buildBackdrop = (w, h, dpr) => {
            const cv = document.createElement('canvas')
            cv.width = Math.max(1, Math.round(w * dpr))
            cv.height = Math.max(1, Math.round(h * dpr))
            const g = cv.getContext('2d')
            g.setTransform(dpr, 0, 0, dpr, 0, 0)
            const grad = g.createLinearGradient(0, 0, 0, h)
            grad.addColorStop(0, '#000000')
            grad.addColorStop(0.6, '#03060a')
            grad.addColorStop(1, '#08110d')
            g.fillStyle = grad
            g.fillRect(0, 0, w, h)
            let seed = 987654321
            const rnd = () => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed / 0x7fffffff }
            const groundH = Math.max(22, Math.round(h * 0.075))
            // art(#7637): the garden's air. #5928 gave the field a floor but its
            // mid-depth stayed pure black at play scale — spores at 1px/alpha
            // ≤0.13 and stalks at ≤0.28 are invisible at 720p, so the caps kept
            // reading as floating in a void. Now: a taller leaning stalk band and
            // stemless cap echoes reach into the play field, brighter motes drift
            // near the floor, and a soft soil-light glow lifts the horizon. All
            // seeded and offscreen like #5928, all below sprite luminance — the
            // real caps stay the only readable things on the field, and the sim,
            // hitboxes and pace never see any of it.
            // art(#10089): #7637 lifted the air but kept it in the bottom
            // third at play-scale-invisible alphas — the mid-field where the
            // caps live stayed void. The stalk band and cap echoes now reach
            // the upper field and the dither carries, still below sprite
            // luminance: silhouettes, never targets.
            for (let i = 0; i < Math.round(w / 12); i++) {
                const x = Math.floor(rnd() * w)
                const top = h - groundH - 6 - Math.floor(rnd() * h * 0.62)
                const lean = rnd() < 0.5 ? -1 : 1
                g.strokeStyle = `rgba(56, 122, 94, ${(0.16 + rnd() * 0.14).toFixed(3)})`
                g.lineWidth = 1
                g.beginPath()
                g.moveTo(x, h - groundH)
                g.quadraticCurveTo(x + lean * 3, (top + h - groundH) / 2, x + lean * 6, top)
                g.stroke()
            }
            // cap echoes: dome silhouettes at mid-depth, no stems — growth, not targets
            for (let i = 0; i < Math.round(w / 30); i++) {
                const x = Math.floor(rnd() * w)
                const y = h - groundH - 6 - Math.floor(rnd() * h * 0.55)
                const rw = 4 + Math.floor(rnd() * 6)
                g.fillStyle = `rgba(46, 108, 84, ${(0.14 + rnd() * 0.12).toFixed(3)})`
                g.beginPath()
                g.ellipse(x, y, rw, rw * 0.6, 0, Math.PI, 0)
                g.fill()
            }
            // static spore dither — sparse and dim, kept above the ground line
            const specks = Math.round((w * h) / 560)
            for (let i = 0; i < specks; i++) {
                const x = Math.floor(rnd() * w)
                const y = Math.floor(rnd() * (h - groundH - 6))
                g.fillStyle = `rgba(126, 216, 192, ${(0.09 + rnd() * 0.09).toFixed(3)})`
                g.fillRect(x, y, 1, 1)
            }
            // brighter motes hugging the floor line — the garden breathes
            for (let i = 0; i < Math.round(w / 30); i++) {
                const x = Math.floor(rnd() * w)
                const y = h - groundH - 6 - Math.floor(rnd() * h * 0.16)
                g.fillStyle = `rgba(126, 216, 192, ${(0.14 + rnd() * 0.1).toFixed(3)})`
                g.fillRect(x, y, 1, 1)
            }
            // soil light: a soft lift above the horizon so the strip reads as lit soil
            const glow = g.createLinearGradient(0, h - groundH - h * 0.1, 0, h - groundH)
            glow.addColorStop(0, 'rgba(23, 53, 30, 0)')
            glow.addColorStop(1, 'rgba(23, 53, 30, 0.65)')
            g.fillStyle = glow
            g.fillRect(0, h - groundH - h * 0.1, w, h * 0.1)
            // art(#10121): the floor strip was a whisper — a readable ground
            // plane now. art(#11147): one flat fill read as a painted slab at
            // play distance, so the earth gains strata — topsoil catching the
            // turf light, mid soil, a deepest band at the frame's foot — with
            // the seams dithered in 1px checks so the ground reads as geology
            // with depth. Clods keep their grain; furrows become worked-earth
            // lines in the mid band only. Every tone stays far below sprite
            // luminance: a floor, never a target.
            g.fillStyle = '#152a19'
            g.fillRect(0, h - groundH, w, groundH)
            const soilH = Math.max(4, Math.round(groundH * 0.34))
            const deepY = h - Math.max(5, Math.round(groundH * 0.3))
            g.fillStyle = '#1d3a23'
            g.fillRect(0, h - groundH, w, soilH)
            g.fillStyle = '#0d1c11'
            g.fillRect(0, deepY, w, h - deepY)
            // dithered seams: the band above bleeds one row of checks down
            g.fillStyle = '#1d3a23'
            for (let x = 0; x < w; x += 2) g.fillRect(x, h - groundH + soilH, 1, 1)
            g.fillStyle = '#152a19'
            for (let x = 1; x < w; x += 2) g.fillRect(x, deepY, 1, 1)
            // soil clods — grain, kept from #10121
            for (let i = 0; i < Math.round(w / 6); i++) {
                const x = Math.floor(rnd() * w)
                const y = h - groundH + 2 + Math.floor(rnd() * Math.max(1, groundH - 4))
                g.fillStyle = rnd() < 0.7 ? '#1d3a23' : '#0d1c11'
                g.fillRect(x, y, 1 + Math.floor(rnd() * 2), 1)
            }
            // furrows: worked earth, two lines in the mid soil only
            const midH = deepY - (h - groundH + soilH)
            g.fillStyle = '#0d1c11'
            for (let i = 0; i < 2; i++) {
                const y = h - groundH + soilH + 2 + i * Math.max(3, Math.floor(midH / 2))
                if (y < h - 2) {
                    for (let x = 0; x < w; x += 6) g.fillRect(x + (i % 2) * 3, y, 3, 1)
                }
            }
            // grass: the blade wall reads at 1x (#12222 gap 3). The #11147
            // fringe was 2..5px of near-soil green standing above the rim —
            // a comb whose body matched the topsoil value, so the strip read
            // as flat bands with dashed furrows and the tufts never formed.
            // Now the turf is tufted the way the look page promises: seeded
            // tufts 8..16px wide with 5..9px of bare soil between, each an
            // arch of 2px blades (edges 4px, crest 9px, whole-step heights)
            // standing on the horizon, every blade a light-from-above
            // ladder — dark base into the soil line, mid body a step above
            // the topsoil, one lit tip row — so the band's top edge is a
            // jagged crest line the eye lands on at any scale. Tones stay
            // below sprite luminance and below the doubled rim: turf, never
            // target. Render-only: the backdrop cache never sees the sim.
            let gx = 0
            while (gx < w) {
                const tw = 8 + Math.floor(rnd() * 9) // tuft width 8..16
                const n = Math.floor(tw / 2)
                for (let b = 0; b < n; b++) {
                    const x = gx + b * 2
                    if (x >= w) break
                    const t = n === 1 ? 1 : b / (n - 1) // 0..1 across the tuft
                    const arch = Math.sin(t * Math.PI) // 0 at the edges, 1 at the crest
                    const bh = 4 + Math.round(arch * 4 + rnd()) // 4..9, quantised
                    const by = h - groundH - bh
                    g.fillStyle = '#16301c'
                    g.fillRect(x, by + bh - 2, 2, 2) // dark base into the soil
                    g.fillStyle = '#245232'
                    g.fillRect(x, by + 1, 2, bh - 3) // mid body
                    g.fillStyle = '#3c7a4a'
                    g.fillRect(x, by, 2, 1) // lit tip row
                }
                gx += tw + 5 + Math.floor(rnd() * 5) // bare soil between tufts
            }
            g.fillStyle = 'rgba(96, 190, 156, 0.5)'
            g.fillRect(0, h - groundH - 1, w, 1)
            g.fillStyle = 'rgba(96, 190, 156, 0.2)'
            g.fillRect(0, h - groundH - 2, w, 1)
            return cv
        }

        const draw = () => {
            // Bg — #5928: the garden's ground, not a void (render-only)
            // #12222 gap 1: built at the logical frame (1x) — the presentation
            // blit carries the dpr, nearest-neighbor, so the cache never
            // resamples inside the frame either.
            const bgKey = `${state.width}x${state.height}`
            if (bgCache.key !== bgKey) {
                bgCache.key = bgKey
                bgCache.canvas = buildBackdrop(state.width, state.height, 1)
            }
            ctx.drawImage(bgCache.canvas, 0, 0, state.width, state.height)

            // Mushrooms — colourful toadstools (was flat white squares); red
            // caps are the scorpion's venom (#3604).
            state.mushrooms.forEach(drawMushroom)

            // #3633 — the streak's venom trail: fading red wisps left behind
            // it, oldest first, so its path reads at a glance. Render-only.
            scorpionTrail = scorpionTrail.filter((t) => tickN - t.born < 34)
            if (state.scorpion) {
                const s = state.scorpion
                const last = scorpionTrail[scorpionTrail.length - 1]
                if (!last || Math.abs(last.x - s.x) >= 1 || Math.abs(last.y - s.y) >= 1) {
                    scorpionTrail.push({ x: s.x, y: s.y, born: tickN })
                    if (scorpionTrail.length > 30) scorpionTrail.shift()
                }
            }
            scorpionTrail.forEach((t) => {
                const age = tickN - t.born
                const alpha = Math.max(0, 0.46 - age * 0.014)
                if (alpha <= 0.01) return
                ctx.fillStyle = `rgba(255, 66, 46, ${alpha})`
                ctx.fillRect(Math.round(t.x + 4), Math.round(t.y + 4), 5, 5)
            })

            // The menagerie (#3604): spider, scorpion, flea — over the garden,
            // under the shots.
            if (state.spider) drawSpider(state.spider)
            if (state.scorpion) drawScorpion(state.scorpion)
            if (state.flea) drawFlea(state.flea)

            // Centipede — a venom-racing segment wears the same red as the
            // caps (#3633), lightly shimmering, so the chain carrying the
            // venom reads at a glance. Render-only.
            const segShimmer = Math.floor(tickN / 6) % 2 === 0
            // #5527 — the chain reads as one creature: bodies span the full
            // 16px cell so linked segments touch (a 1px dark seam keeps the
            // segmentation visible), and the legs are gait pairs under the
            // body, phase-shifted per segment, so the stride wave travels along
            // the chain instead of hiding under the neighbour's body. Render
            // only: cells, hitboxes and pace untouched — everything stays
            // inside the 16px cell the collision code tests.
            const legStep = Math.floor(state.frame / 6) % 2
            state.centipedes.forEach((c, ci) => {
                // #13053 — each train wears its own skin from the ladder: the
                // machine's green for a wave's opening column, a stepped hue
                // for every train a split (dart or spider) sets loose. The
                // venom wave stays red whatever its train (#3633), so red
                // keeps meaning "poisoned".
                const skin = TRAIN_SKINS[(c.train ?? 0) % TRAIN_SKINS.length]
                const segColor = c.fast ? (segShimmer ? '#ff2d2d' : '#ff6b5e') : skin.seg
                // Shading ladder: a darker underside, the cap fill, a stepped
                // top, a single lit corner — chunky pixel language, same as
                // the mushroom caps, so the chain reads as one readable mass.
                const dark = c.fast ? '#c21807' : skin.dark
                const lite = c.fast ? '#ffd0c2' : skin.lite
                const capX = c.x
                const capY = c.y + 2
                // #11138 — the legs read as a gait, not stubs: each segment's
                // pair swaps planted/lifted on the gait clock, phase-offset per
                // segment, so the stride wave travels down the chain. The
                // planted leg reaches the cell floor with a flared foot; the
                // lifted one tucks short and inboard under the shadow.
                const phase = (ci + legStep) % 2
                const wig = phase
                ctx.fillStyle = segColor
                if (phase === 0) {
                    ctx.fillRect(c.x + 3, c.y + 11, 2, 5)
                    ctx.fillRect(c.x + 2, c.y + 15, 4, 1)
                    ctx.fillRect(c.x + 11, c.y + 11, 2, 3)
                } else {
                    ctx.fillRect(c.x + 4, c.y + 11, 2, 3)
                    ctx.fillRect(c.x + 11, c.y + 11, 2, 5)
                    ctx.fillRect(c.x + 10, c.y + 15, 4, 1)
                }
                // Capsule body — full-cell stepped dome, like the caps
                ctx.fillStyle = dark
                ctx.fillRect(capX, capY + 9, 16, 3)
                ctx.fillRect(capX, capY + 1, 16, 8)
                ctx.fillRect(capX + 2, capY, 12, 2)
                ctx.fillStyle = segColor
                ctx.fillRect(capX, capY + 1, 16, 8)
                ctx.fillRect(capX + 2, capY, 12, 2)
                // #11138 — light from above reads as a stepped ladder at 1x:
                // a lite crest on the dome and a full rim row under it, a
                // checker-dithered seam into the mid body (the halo's #11123
                // language), then the dark under-shadow band below. The old
                // 3x2 corner highlight vanished at play distance; the ladder
                // is what the player's eye lands on.
                ctx.fillStyle = lite
                ctx.fillRect(capX + 2, capY, 12, 1)
                ctx.fillRect(capX, capY + 1, 16, 1)
                for (let dx = 0; dx < 16; dx += 2) {
                    ctx.fillRect(capX + ((dx + ci) % 16), capY + 2, 1, 1)
                }
                ctx.fillStyle = dark
                ctx.fillRect(capX + 15, capY + 1, 1, 8) // seam: one body from the next
                // Head: eyes, jaw and a wiggling pair of antennae — the head
                // reads apart from the body, not just by position; the rim
                // carries the brow now.
                if (c.head) {
                    ctx.fillStyle = segColor
                    ctx.fillRect(c.x + 3 + wig, capY - 2, 1, 3)
                    ctx.fillRect(c.x + 12 - wig, capY - 2, 1, 3)
                    ctx.fillStyle = 'black'
                    ctx.fillRect(capX + 3, capY + 3, 2, 2)
                    ctx.fillRect(capX + 9, capY + 3, 2, 2)
                    ctx.fillStyle = '#202028'
                    ctx.fillRect(capX + 5, capY + 8, 4, 2)
                }
            })

            // Bullets — #11147 item #2: the dart carries the frame's
            // light-from-above ladder (lit tip over body over dark tail, the
            // ship's own #ffffff/#e8e8f2/#9d9db2) and leaves a dotted
            // spent-casing wake in the zapper trail's language. Render-only:
            // the sim sees no bytes change.
            dartTrail = dartTrail.filter((t) => tickN - t.born < 18)
            dartTrail.forEach((t) => {
                const age = (tickN - t.born) / 18
                ctx.fillStyle = `rgba(157, 157, 178, ${(0.55 * (1 - age)).toFixed(3)})`
                ctx.fillRect(t.x, t.y, 2, 1)
            })
            state.bullets.forEach(b => {
                ctx.fillStyle = '#ffffff'
                ctx.fillRect(b.x, b.y, 2, 2)      // lit tip — the muzzle glint's colour
                ctx.fillStyle = '#e8e8f2'
                ctx.fillRect(b.x, b.y + 2, 2, 4)  // body — the ship's own white
                ctx.fillStyle = '#9d9db2'
                ctx.fillRect(b.x, b.y + 6, 1, 2)  // dark tail — tapers into the wake
            })
            if (dartFlare && tickN - dartFlare.born < 4) {
                const f = 1 - (tickN - dartFlare.born) / 4
                ctx.fillStyle = `rgba(255, 255, 255, ${(0.8 * f).toFixed(3)})`
                ctx.fillRect(dartFlare.x - 1, dartFlare.y - 1, 4, 1)
                ctx.fillRect(dartFlare.x, dartFlare.y - 3, 2, 2)
            }

            // Player (Ship) — hidden dark, blinks through the invuln grace
            const blink = tickN < invulnUntil && Math.floor(tickN / 6) % 2 === 0
            if (playerAlive() && !blink) {
                // the glide's clock: velocity from the frame's own step; a
                // teleport (a run restart) never feeds the trail or the lean
                const p = state.player
                const vx = shipFx.px == null ? 0 : p.x - shipFx.px
                shipFx.px = p.x
                if (Math.abs(vx) <= 24) {
                    shipFx.vx = shipFx.vx * 0.5 + vx * 0.5
                    const moving = Math.abs(vx) > 0.2
                    shipFx.thrust = moving ? Math.min(6, shipFx.thrust + 2) : Math.max(0, shipFx.thrust - 1)
                    if (moving) {
                        shipFx.trail.push({ x: p.x, y: p.y, life: 8 })
                        if (shipFx.trail.length > 6) shipFx.trail.shift()
                    }
                    for (const t of shipFx.trail) t.life--
                    shipFx.trail = shipFx.trail.filter(t => t.life > 0)
                    // the spent sparks settle behind the glide, oldest faintest
                    for (const t of shipFx.trail) {
                        ctx.globalAlpha = 0.30 * (t.life / 8)
                        ctx.fillStyle = '#9d9db2'
                        ctx.fillRect(t.x + 2, t.y + 13, 12, 2)
                    }
                    ctx.globalAlpha = 1
                }
                drawShipGlyph(p.x, p.y, shipFx)
            }

            // #3620 kill-pop juice — debris shards and score digits riding
            // above the garden, below the HUD. Digits fade with their life.
            state.fx.forEach((f) => {
                if (f.flash) {
                    // #3733 — bite/sting tell: a cell-flash that pops bright,
                    // shrinks and fades on its own life. No dice — fixed sizes.
                    const t = f.life / f.max
                    ctx.globalAlpha = t > 0.7 ? 0.9 : (t / 0.7) * 0.9
                    ctx.fillStyle = f.color
                    const w = Math.round(16 * (0.45 + 0.55 * t))
                    ctx.fillRect(Math.round(f.x - w / 2), Math.round(f.y - w / 2), w, w)
                    ctx.globalAlpha = 1
                } else if (f.text) {
                    ctx.globalAlpha = f.life > 10 ? 1 : f.life / 10
                    ctx.fillStyle = '#ffffff'
                    ctx.font = '10px monospace'
                    ctx.textAlign = 'center'
                    ctx.fillText(f.text, f.x, f.y)
                    ctx.globalAlpha = 1
                } else if (f.ring) {
                    // #3736 — sprout ring: the receiving cell opens as the new
                    // cap takes root — a crisp stepped square (no AA on a pixel
                    // field), widening while it fades.
                    const k = 1 - f.life / f.max
                    const w = Math.round(4 + k * 12)
                    ctx.globalAlpha = f.life / f.max
                    ctx.strokeStyle = f.color
                    ctx.lineWidth = 1
                    ctx.strokeRect(Math.round(f.x - w / 2) + 0.5, Math.round(f.y - w / 2) + 0.5, w, w)
                    ctx.globalAlpha = 1
                } else if (f.sh) {
                    // #3749 authored debris glyph — the mask's lit pixels, 1px
                    // each, fading on the same clock as every other shard. The
                    // shed pincers snap shut on the parity of their life.
                    const sh = f.sh === 'pincerO' && f.life % 6 < 3 ? 'pincerS' : f.sh
                    const mask = SHAPES[sh]
                    ctx.globalAlpha = f.life > 8 ? 1 : f.life / 8
                    ctx.fillStyle = f.color
                    mask.forEach((row, ry) => {
                        for (let rx = 0; rx < row.length; rx++) {
                            if (row[rx] === '#') ctx.fillRect(Math.round(f.x - row.length / 2 + rx), Math.round(f.y - mask.length / 2 + ry), 1, 1)
                        }
                    })
                    ctx.globalAlpha = 1
                } else {
                    ctx.globalAlpha = f.life > 8 ? 1 : f.life / 8
                    ctx.fillStyle = f.color
                    const sz = f.life > 8 ? 3 : 2
                    ctx.fillRect(Math.round(f.x - sz / 2), Math.round(f.y - sz / 2), sz, sz)
                    ctx.globalAlpha = 1
                }
            })

            // Marquee — the solid strip the arcade owns at the top: solid
            // background, hairline divider, title left and score right on it.
            // Nothing else is drawn on the band, so the column never covers it.
            ctx.fillStyle = '#101017'
            ctx.fillRect(0, 0, state.width, MARQUEE_H)
            ctx.fillStyle = '#26262e'
            ctx.fillRect(0, MARQUEE_H - 1, state.width, 1)
            ctx.fillStyle = 'white'
            ctx.font = '14px monospace'
            ctx.textAlign = 'left'
            ctx.fillText("CENTIPEDE", 10, 21)
            if (!isAttractMode) {
                // #12945 — the cabinet's score block: SCORE live on top, HI
                // the machine's best below (house pattern `arcade.<slug>.top`
                // — it rides the player up only once the run passes it, and
                // it survives the run, banked at the terminal). Two stacked
                // 12px lines on the right: the 224px marquee cannot carry
                // title + HI + SCORE on one 14px line at long scores, and
                // the title keeps its weight as the block's anchor.
                // #12945 — in the duel the block becomes the two seatboards:
                // P1 amber, P2 cyan, only the HOT seat burns bright (the
                // waiting seat rests dim grey); each shows its banked total
                // plus the live seat's running score — until the terminal,
                // where the bank already holds the total and adding the live
                // score again would double-count the crowned seat.
                ctx.textAlign = 'right'
                ctx.font = '12px monospace'
                if (players === 2) {
                    ctx.fillStyle = seat === 1 ? '#ffe14d' : '#55555f'
                    ctx.fillText(`P1 ${scores[1] + (seat === 1 && !over ? state.score : 0)}`, state.width - 10, 14)
                    ctx.fillStyle = seat === 2 ? '#4fc3f7' : '#55555f'
                    ctx.fillText(`P2 ${scores[2] + (seat === 2 && !over ? state.score : 0)}`, state.width - 10, 28)
                } else {
                    ctx.fillStyle = 'white'
                    ctx.fillText(`SCORE ${state.score}`, state.width - 10, 14)
                    ctx.fillText(`HI ${Math.max(topScore, state.score, 0)}`, state.width - 10, 28)
                }
                ctx.font = '14px monospace'
                ctx.textAlign = 'left'
                for (let i = 0; i < Math.max(0, lives - 1); i++) {
                    drawShipGlyph(12 + i * 20, state.height - 18)
                }
            }

            // #12945 — the handoff banner: blinks at the 20-tick cadence while
            // the garden holds its breath, in the incoming seat's color.
            if (banner > 0 && !over) {
                if (Math.floor(banner / 20) % 2 === 0) {
                    ctx.fillStyle = seat === 2 ? '#4fc3f7' : '#ffe14d'
                    ctx.font = '16px monospace'
                    ctx.textAlign = 'center'
                    ctx.fillText(seat === 1 ? 'PLAYER 1 — YOUR TURN' : 'PLAYER 2 — YOUR TURN', state.width / 2, state.height / 2)
                    ctx.textAlign = 'start'
                }
            }

            if (over) {
                ctx.fillStyle = '#ffffff'
                ctx.textAlign = 'center'
                ctx.font = '22px monospace'
                ctx.fillText('GAME OVER', state.width / 2, state.height / 2 - 8)
                // #12945 — the duel verdict: both seats' banked totals side by
                // side in seat colors, the crown line below (a tie reads DRAW,
                // no color claims the win). Solo keeps its FINAL SCORE line.
                let promptY = state.height / 2 + 36
                if (players === 2) {
                    ctx.font = '14px monospace'
                    ctx.fillStyle = '#ffe14d'
                    ctx.fillText(`P1 ${scores[1]}`, state.width / 2 - 52, state.height / 2 + 14)
                    ctx.fillStyle = '#4fc3f7'
                    ctx.fillText(`P2 ${scores[2]}`, state.width / 2 + 52, state.height / 2 + 14)
                    ctx.font = '12px monospace'
                    ctx.fillStyle = winner === 1 ? '#ffe14d' : winner === 2 ? '#4fc3f7' : '#9a9aa8'
                    ctx.fillText(winner === 0 ? 'DRAW — NO CROWN' : `PLAYER ${winner} WINS`, state.width / 2, state.height / 2 + 34)
                    promptY = state.height / 2 + 54
                } else {
                    ctx.font = '14px monospace'
                    ctx.fillText(`FINAL SCORE ${state.score}`, state.width / 2, state.height / 2 + 14)
                }
                if (Math.floor(tickN / 30) % 2 === 0) {
                    ctx.font = '12px monospace'
                    ctx.fillStyle = '#ffffff'
                    ctx.fillText('PRESS ANY KEY TO PLAY AGAIN', state.width / 2, promptY)
                }
            }

            if (isAttractMode) {
                attractTick++
                ctx.fillStyle = DIM
                ctx.fillRect(0, 0, state.width, state.height)
                ctx.textAlign = 'center'
                for (const l of attractFrame(attractTick, state.width, state.height)) {
                    ctx.font = `${l.size}px monospace`
                    ctx.fillStyle = l.col
                    ctx.fillText(l.text, l.x, l.y)
                }
                ctx.textAlign = 'start'
            }

            // #12222 gap 1 — present: integer-scale the logical frame onto the
            // device canvas, centered, letterboxed in the arcade's black. The
            // only place device px exist; nearest-neighbor keeps the pixel
            // lattice at every dpr (the #11147 law, carried by the blit).
            outCtx.setTransform(1, 0, 0, 1, 0, 0)
            outCtx.imageSmoothingEnabled = false
            outCtx.fillStyle = '#000000'
            outCtx.fillRect(0, 0, canvas.width, canvas.height)
            const scale = Math.max(1, Math.floor(Math.min(canvas.width / LOGICAL_W, canvas.height / LOGICAL_H)))
            const ox = Math.floor((canvas.width - LOGICAL_W * scale) / 2)
            const oy = Math.floor((canvas.height - LOGICAL_H * scale) / 2)
            outCtx.drawImage(view, 0, 0, LOGICAL_W, LOGICAL_H, ox, oy, LOGICAL_W * scale, LOGICAL_H * scale)
        }

        let lastTime = 0
        let accumulator = 0
        const FIXED_DT = 1000 / 60
        const loop = (timestamp) => {
            if (!lastTime) lastTime = timestamp
            const frameTime = Math.min(timestamp - lastTime, 100)
            lastTime = timestamp
            if (!pausedRef.current) {
                accumulator += frameTime
                while (accumulator >= FIXED_DT) {
                    update()
                    accumulator -= FIXED_DT
                }
                draw()
            }
            animationFrameId = requestAnimationFrame(loop)
        }
        animationFrameId = requestAnimationFrame(loop)

        // QA contract (#377)
        exposeGame({
            id: 'centipede',
            buttons: ['left', 'right', 'up', 'down', 'a'],
            reset: (s, p = 1) => {
                seed = s >>> 0
                rand = seedRng(seed)
                state.score = 0
                lives = START_LIVES
                // #12945 — the contract's players argument arms the duel (the
                // shell's Digit2 path goes through startRun; this is the bot's
                // door). Banner arms like a human duel start: the freeze is
                // deterministic — tickN rides, the world holds.
                players = p === 2 ? 2 : 1
                seat = 1
                scores = { 1: 0, 2: 0 }
                winner = 0
                banner = players === 2 ? 120 : 0
                nextExtraAt = EXTRA_LIFE_EVERY // #9554 — the threshold law restarts with the run
                revivedTotal = 0 // #3664
                bitesTotal = 0 // #3726
                stingsTotal = 0 // #3726
                sideHeadsBorn = 0 // #9567
                over = false
                isAttractMode = false
                keys.ArrowLeft = keys.ArrowRight = keys.ArrowUp = keys.ArrowDown = keys.Space = false
                if (state.width > 0) init()
            },
            tick: (pad) => {
                if (over) { tickN += 1; return }
                keys.ArrowLeft = !!pad.left
                keys.ArrowRight = !!pad.right
                keys.ArrowUp = !!pad.up
                keys.ArrowDown = !!pad.down
                if (pad.a) fireBullet()
                update()
            },
            state: () => ({
                tick: tickN, score: state.score, done: over, seed: seed, lives,
                // #12945 — the duel readout for bots: mode, hot seat, both
                // banked totals, the crown (0 = solo/draw), banner ticks.
                players, player: seat, scores: [scores[1], scores[2]], winner, banner,
                segments: state.centipedes.length,
                heads: state.centipedes.filter(c => c.head).length,
                mushrooms: state.mushrooms.length,
                spider: state.spider ? 1 : 0,
                scorpion: state.scorpion ? 1 : 0,
                flea: state.flea ? 1 : 0,
                poisoned: state.mushrooms.filter(m => m.poison).length,
                damaged: state.mushrooms.filter(m => m.health < MUSHROOM_HEALTH).length, // #3664 revival watch
                revived: revivedTotal, // #3664 — healed since run start
                pops: state.fx.length, // #3620 — QA can catch a kill-pop mid-flight
                rings: state.fx.filter((f) => f.ring).length, // #3736 — sprout witness: the plant-pop speaks
                wave, // #3631 — speed ladder rung
                rearSpd: Math.round(100 * state.centipedes.reduce((m, c) => Math.max(m, c.spd || 1), 1)) / 100,
                bites: bitesTotal, // #3726 — spider devours this run
                stings: stingsTotal, // #3726 — scorpion stings this run
                sideHeads: state.centipedes.filter((c) => c.side).length, // #9567 — emerged heads alive
                sideBorn: sideHeadsBorn, // #9567 — heads emerged this run
                detached: state.centipedes.filter((c) => c.detached).length, // #9554 — wave-ladder fast heads alive
                fast: state.centipedes.filter((c) => c.fast).length, // #3726 — red segments live
                diving: state.centipedes.filter((c) => c.dive).length, // #9554 — venom dives live
                playerX: Math.round(state.player.x),
                playerY: Math.round(state.player.y),
            }),
            canvas: () => canvas,
            // #3586 — one sync repaint per step(): the contract runs the sim but
            // rAF cannot run mid-evaluate, so without this the canvas stays on
            // the last loop frame and no contract-driven capture can see the
            // art (#12222 gap-4 capture diagnosis, 2026-12-29; the GrindCity
            // pattern). Draw-only: no sim state touched.
            draw: () => { draw() },
            // snapshot/restore omitted: rand closure is not JSON-serializable (#391).
        })

        // production report carries the seed (#1473)
        exposeFeedbackState(() => ({
            tick: tickN, score: state.score, done: over, seed: seed, lives,
        }))

        // DEV-only drive hooks (#3664): a harness must be able to stage the
        // revival — sting, chip and kill on demand — not wait for luck.
        if (import.meta.env.DEV) {
            window.__cTest = {
                probe: () => ({
                    tick: tickN, score: state.score, done: over, lives,
                    poisoned: state.mushrooms.filter((m) => m.poison).length,
                    damaged: state.mushrooms.filter((m) => m.health < MUSHROOM_HEALTH).length,
                    mushrooms: state.mushrooms.length,
                    revived: revivedTotal,
                    bites: bitesTotal, // #3726 — devoured segments this run
                    stings: stingsTotal, // #3726 — stung segments this run
                    alive: playerAlive(),
                }),
                hurt: () => { if (!over && playerAlive()) killPlayer() },
                sting: () => {
                    const cap = state.mushrooms.find((x) => !x.poison && x.health === MUSHROOM_HEALTH)
                    return cap ? poisonMushroom(cap) : false
                },
                chip: () => {
                    const m = state.mushrooms.find((x) => !x.poison && x.health === MUSHROOM_HEALTH)
                    if (!m) return false
                    m.health = 1
                    return true
                },
                // #3726 — stage a bite/sting on demand: set the man down on a
                // column segment INSIDE its own roaming band (the next tick's
                // law does the rest — no sim bypass), so the harness proves the
                // live laws, not just the pure ones. Upper half of the band, so
                // the audit window never overlaps the zapper's strip.
                devour: () => {
                    const sTop = Math.round(state.height * 0.3)
                    // #12222 gap 1 — the audit window's floor is the garden's
                    // bottom (height-64); height-200 was a container-pixel
                    // figure that at 288 px left a 2 px window.
                    const seg = state.centipedes.find((c) => !c.head && c.y >= sTop && c.y <= state.height - 64)
                    if (!seg) return false
                    state.spider = { x: seg.x, y: seg.y, vx: 0, vy: 0, health: 3, seekAt: tickN + 100000 }
                    return true
                },
                stingSeg: () => {
                    // #12222 gap 1 — the garden band at the cabinet resolution.
                    const seg = state.centipedes.find((c) => !c.fast && c.y >= 60 && c.y <= state.height - 64)
                    if (!seg) return false
                    state.scorpion = { x: seg.x, y: seg.y, vx: 4, vy: 0, wobble: 0 }
                    return true
                },
                // #9567 — stage the bottom law on demand: pin the whole column
                // to the crawl floor and arm the emergence clock, so the harness
                // can watch side-heads arrive without waiting out the descent
                // (the next ticks' laws do the rest — no sim bypass).
                bottom: () => {
                    const floor = crawlFloor(state.height)
                    state.centipedes.forEach((c) => { c.y = floor; c.crawl = true })
                    sideHeadsArmed = true
                    sideHeadAt = tickN
                    return state.centipedes.length
                },
                // #13053 — stage the wave ladder on demand: clear the field and
                // rebuild it one rung up, so the harness can prove late-wave
                // readability without playing the ladder out (the next ticks'
                // laws do the rest — no sim bypass).
                wave: (n) => {
                    wave = n
                    spawnCentipede()
                    return state.centipedes.length
                },
                // #13053 — stage a dart cut on demand: walk the shooter under a
                // body segment mid-field and fire with the shipped gun law (one
                // dart in flight, straight up), so the harness can watch the
                // train step at a cut without playing the ladder out. The next
                // ticks' laws do the rest — no sim bypass.
                dart: () => {
                    // lowest segment in the band: the shortest flight, so the
                    // column drifts least while the dart is in the air
                    let seg = null
                    for (const c of state.centipedes) {
                        if (c.y >= 60 && c.y <= state.height - 96 && (!seg || c.y > seg.y)) seg = c
                    }
                    if (!seg) return false
                    if (respawnAt >= 0 || over || !playerAlive()) return false
                    state.player.x = seg.x - 8 // the gun sits 8 px right of the shooter
                    fireBullet()
                    return true
                },
            }
        }

        return () => {
            window.removeEventListener('keydown', handleKeyDown)
            window.removeEventListener('keyup', handleUp)
            window.removeEventListener('resize', resize)
            canvas.removeEventListener('pointerdown', handleCanvasTap)
            cancelAnimationFrame(animationFrameId)
            unexposeGame()
            unexposeFeedbackState()
        }
    }, [])

    return (
        <div className="fixed inset-0 bg-black flex items-center justify-center p-4">
            <div ref={containerRef} className="relative w-full max-w-[600px] max-h-full aspect-[3/4] border-2 border-neutral-800 rounded-lg overflow-hidden shadow-2xl shadow-neutral-900 bg-black">
                <canvas ref={canvasRef} className="block w-full h-full" />
                {paused && <PauseOverlay game={GAMES.find(g => g.label === 'CENTIPEDE')} onResume={handleResume} />}
            </div>
            <VirtualControls />
        </div>
    )
}

export default CentipedeGame
