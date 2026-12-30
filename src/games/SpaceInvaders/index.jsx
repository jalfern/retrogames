import React, { useEffect, useRef } from 'react'
import { audioController } from '../../utils/AudioController'
import PauseOverlay from '../../components/PauseOverlay'
import VirtualControls from '../../components/VirtualControls'
import { GAMES } from '../../config/games'
import { exposeGame, unexposeGame, exposeFeedbackState, unexposeFeedbackState, seedFromQuery, seedRng } from '../../utils/gameContract'
import { mountDbg, unmountDbg } from '../../utils/DebugKit'
import { attractFrame, DIM, INFO_MSGS, estWidth } from './attract.js'
import { drawPixelText, pixelTextWidth, GLYPH_H } from './font.js'
import { GW, GH, PLAYER_W, PLAYER_H, PLAYER_Y, INVADER_W, INVADER_H, BULLET_W, BULLET_H, UFO_Y, BUNKER_Y, BUNKER_ROWS, BUNKER_BRICKS, ROW_SCORE, COLS, waveRows, bunkerBricks, makeWorld, step, hash, done, activeCount, watchRoute, ufoBounty } from './sim.js'
import WatchButton, { WatchToast, AttractWatchButton } from '../../components/WatchButton'
import { isWatchKey, isTakeoverKey, playWatchStart, playWatchStop, watchSfxLog, WATCH_ATTRACT_HINT } from '../../utils/watch'

// SPACE INVADERS (Taito 1978) — world sim lives in sim.js (Node-provable).
// Pixel title: draws at the original's 224x256 world resolution, integer-scaled
// to the canvas, imageSmoothingEnabled off (AGENTS.md / docs/ART.md).

// Monochrome sprites as bit rows ('1' = lit pixel), original shapes.
const SPR = {
    squid: [
        ['00011000', '00111100', '01111110', '11011011', '11111111', '00100100', '01011010', '10100101'],
        ['00011000', '00111100', '01111110', '11011011', '11111111', '01100110', '10011001', '00100100'],
    ],
    crab: [
        ['00100000100', '00010001000', '00111111100', '01101110110', '11111111111', '10111111101', '10100000101', '00011011000'],
        ['00100000100', '10010001001', '10111111101', '11101110111', '11111111111', '01111111110', '00100000100', '01000000010'],
    ],
    octo: [
        ['000011110000', '011111111110', '111111111111', '111000000111', '111111111111', '001110011100', '011001100110', '110000000011'],
        ['000011110000', '011111111110', '111111111111', '111000000111', '111111111111', '001110011100', '110001100011', '011000000110'],
    ],
    player: ['0000001000000', '0000011100000', '0000011100000', '0111111111110', '1111111111111', '1111111111111', '1111111111111', '1111111111111'],
    ufo: ['0000011111100000', '0011111111111100', '0111111111111110', '1111111111111111', '0111111111111110', '0011100110011100', '0001000000001000'],
    // #3582 — the death boom: the cabinet flashed a scrambled glyph where an
    // invader fell. Original shape (our own starburst, two frames — ART.md die
    // law), drawn at the kill spot in the row's colour over the spark fan.
    boomA: ['10000000001', '01000000010', '00110001100', '00001110000', '00110001100', '01000000010', '10000000001'],
    boomB: ['00000000000', '00010001000', '00001010000', '00111111100', '00001010000', '00010001000', '00000000000'],
    // #5262 — the cabinet's enemy bombs were chunky animated squiggles, never
    // the player's clean line. Two phases of a 3x5 zigzag, wiggling as they
    // fall so a bomb can never be mistaken for a second player shot.
    squig: [
        ['010', '100', '010', '001', '010'],
        ['010', '001', '010', '100', '010'],
    ],
}
const ROW_SPRITE = ['squid', 'crab', 'crab', 'octo', 'octo'] // #3517 five bands: squid 30 / crab 20 / octopus 10
const ROW_COL = ['#ff3b30', '#ffffff', '#ffffff', '#9be7ff', '#9be7ff'] // squid red, crab white, octopus cyan (#3517 bands)
// #9406 — top-light two-tone: each band's darker tone, same hue family. The
// bottom band of a creature sprite takes it, so the fleet carries volume like
// the forts' #8167 mass instead of reading as flat stamps. Draw-only.
const ROW_SHADE = ['#a32420', '#b0b4ba', '#b0b4ba', '#5d9db8', '#5d9db8']

const drawSprite = (ctx, rows, x, y, col, dark) => {
    for (let r = 0; r < rows.length; r++) {
        ctx.fillStyle = dark && r >= rows.length - 3 ? dark : col
        for (let c = 0; c < rows[r].length; c++) {
            if (rows[r][c] === '1') ctx.fillRect(x + c, y + r, 1, 1)
        }
    }
}

// #5934 — the void gets depth. An original, code-generated starfield: sparse,
// dim, single-pixel stars in muted palette tones, each on its own twinkle phase
// so the backdrop breathes without ever competing with the fleet (drawn under
// every sprite). Seeded from a local PRNG so the audited gameplay rand stream in
// sim.js is never touched, and positions are fixed so nothing snaps between runs.
// #9469 — the floor was 0.12 and the breath never landed: measured at play
// exposure (1280x720 scale 1, wave 1) only ~10 of the 54 dots cleared lum 45
// and the rest sat under the perceptual threshold, so the declared "backdrop
// breathes" was code, not picture. The floor lifts to 0.2 (ceiling, count,
// family and twinkle untouched): at a glance the void still reads the cabinet's
// pure black, up close the dots breathe. Render-only — sim/seed stream untouched.
const makeStars = () => {
    let s = 0x5934a17
    const rnd = () => {
        s |= 0; s = (s + 0x6D2B79F5) | 0
        let t = Math.imul(s ^ (s >>> 15), 1 | s)
        t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296
    }
    const cols = ['#ffffff', '#ffffff', '#c9ccd1', '#c9ccd1', '#9be7ff', '#ff8a80']
    const out = []
    for (let i = 0; i < 54; i++) {
        out.push({
            x: Math.floor(rnd() * GW),
            y: 14 + Math.floor(rnd() * (GH - 22)),
            a: 0.2 + rnd() * 0.32,
            tw: 0.02 + rnd() * 0.05,
            ph: rnd() * Math.PI * 2,
            col: cols[Math.floor(rnd() * cols.length)],
        })
    }
    return out
}
const STARS = makeStars()


// #4139 — the attract prose earns its own well. Each line of the attract
// screen (title, info, press, the wave stamp, the losing beat) gets a soft
// oval scrim behind it: the live fleet stays visible at the edges, but the
// type reads at a glance instead of printing through the dimmed world. The
// soft fade keeps the diorama breathing — no hard HUD card. #4450: the
// prototype matte read at ~0.72 mid-radius on a fleet that sits right
// behind the text, so the type still fought the world — the center and the
// mid-band are now solid and the fade only starts past the glyph band.
const proseWell = (ctx, cx, cy, halfW, halfH, alpha = 0.88) => {
    ctx.save()
    ctx.translate(cx, cy)
    ctx.scale(Math.max(1, halfW), Math.max(1, halfH))
    const g = ctx.createRadialGradient(0, 0, 0.05, 0, 0, 1)
    g.addColorStop(0, `rgba(0, 0, 0, ${Math.min(0.97, alpha + 0.09)})`)
    g.addColorStop(0.55, `rgba(0, 0, 0, ${Math.min(0.97, alpha + 0.06)})`)
    g.addColorStop(0.8, `rgba(0, 0, 0, ${alpha * 0.42})`)
    g.addColorStop(1, 'rgba(0, 0, 0, 0)')
    ctx.fillStyle = g
    ctx.fillRect(-1, -1, 2, 2)
    ctx.restore()
}

const SpaceInvadersGame = () => {
    const canvasRef = useRef(null)
    const containerRef = useRef(null)
    const [paused, setPaused] = React.useState(false)
    const pausedRef = useRef(false)
    const [uiOver, setUiOver] = React.useState(false)
    const [attractUi, setAttractUi] = React.useState(true) // #1637: DOM mirror of the attract flag
    const [watching, setWatching] = React.useState(false) // #1637 WATCH: mirrors the seat flag for the chrome
    const watchingRef = useRef(false)
    // #4454: the attract WATCH band rides the STAGE, not the shell. The world is
    // integer-scaled and letterboxed inside the 7/8 shell (scale 2 at 1280×720,
    // scale 1 at 390px), so the old shell-relative bottom:'24%' landed the pill
    // 16 px onto the middle forts' tops at desktop and across all three on the
    // phone — the same root cause as SmashTV #4367. resize() places it: on the
    // black letterbox under the stage when that strip has room (87 px desktop,
    // 76 px phone), else anchored above the bunker rim in stage units.
    const [bandBottom, setBandBottom] = React.useState(0)

    const handleResume = () => {
        setPaused(false)
        pausedRef.current = false
        canvasRef.current?.focus()
    }

    useEffect(() => {
        const canvas = canvasRef.current
        const ctx = canvas.getContext('2d')
        let animationFrameId

        // ---------- world + seed (#1473 seed-param) ----------
        // All gameplay entropy draws from a seeded mulberry32 stream; the
        // attract demo runs the SAME sim, so the seed regenerates at every
        // human start and ?seed=N replays the exact world.
        let seed = Math.floor(Math.random() * 1000000)
        let rand = seedRng(seed)
        let world = makeWorld(rand)
        const newRun = () => {
            seed = seedFromQuery(window.location.search) ?? Math.floor(Math.random() * 1000000)
            rand = seedRng(seed)
            world = makeWorld(rand)
            clearDecor()
        }

        let viewW = 0
        let viewH = 0
        let viewScale = 1
        let viewOX = 0
        let viewOY = 0
        let initialized = false
        const resize = () => {
            if (!containerRef.current || !canvas) return
            // #4454: measure the content box (client*), not getBoundingClientRect —
            // the container's border-2 made every view calc 4 px too tall, clipping
            // the canvas bottom and desynchronising the letterbox the DOM attract
            // band rides in (the fort overlap's root cause).
            const width = containerRef.current.clientWidth
            const height = containerRef.current.clientHeight
            if (width === 0 || height === 0) return
            const dpr = window.devicePixelRatio || 1
            canvas.width = width * dpr
            canvas.height = height * dpr
            canvas.style.width = `${width}px`
            canvas.style.height = `${height}px`
            ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
            ctx.imageSmoothingEnabled = false
            viewW = width
            viewH = height
            viewScale = Math.max(1, Math.floor(Math.min(width / GW, height / GH)))
            viewOX = Math.floor((width - GW * viewScale) / 2)
            viewOY = Math.floor((height - GH * viewScale) / 2)
            // #4454: keep the attract WATCH band off the forts (see bandBottom).
            // ATTRACT_BAND_H = measured band height (hint 16.5 + gap-2 8 + pill 44 ≈ 69,
            // rounded up). The strip path needs belowStage to hold the band plus a
            // pixel of air (phone's letterbox is 75 px); otherwise anchor above the
            // bunker rim in stage units — near-7/8 viewports where no strip exists.
            const ATTRACT_BAND_H = 69
            const belowStage = height - GH * viewScale - viewOY
            setBandBottom(belowStage >= ATTRACT_BAND_H + 2
                ? belowStage - ATTRACT_BAND_H
                : belowStage + (GH - BUNKER_Y) * viewScale + 6) // rim + 6, in container px
            if (!initialized) {
                initialized = true
            }
        }

        // ---------- input ----------
        let isAttractMode = true
        let attractTick = 0
        const keys = { ArrowLeft: false, ArrowRight: false, Space: false }

        // #12594 — HIGH SCORE: the cabinet keeps the machine's best across
        // runs; ours mirrored the live score, so the header's HI column carried
        // no information at all. House pattern `arcade.<slug>.top` (Asteroids
        // #9496, ArmorOptional, …): load once at mount, draw-side only — never
        // a sim field, never the dice stream. Attract never writes.
        let topScore = 0
        try { topScore = Number(localStorage.getItem('arcade.spaceinvaders.top') || 0) || 0 } catch { /* private mode */ }

        const startFromAttract = () => {
            if (!isAttractMode) return
            isAttractMode = false
            setAttractUi(false)
            newRun()
        }
        const restartToAttract = () => {
            isAttractMode = true
            attractTick = 0
            setUiOver(false)
            setAttractUi(true)
            newRun()
        }

        const handleKeyDown = (e) => {
            if (e.key === '?' || (e.shiftKey && e.key === '/')) {
                const next = !pausedRef.current
                pausedRef.current = next
                setPaused(next)
                return
            }
            if (pausedRef.current) return
            if (done(world)) { restartToAttract(); return }
            startFromAttract()
            // #1637 WATCH: Y seats the proven flight (watchRoute drives the real
            // sim); any driving key hands the wheel back and the player
            // continues from exactly where the prover left it.
            if (isWatchKey(e)) { watchingRef.current = !watchingRef.current; setWatching(watchingRef.current); if (watchingRef.current) playWatchStart(); else playWatchStop(); return }
            if (watchingRef.current && isTakeoverKey(e)) { watchingRef.current = false; setWatching(false); playWatchStop() }
            if (keys[e.code] !== undefined) keys[e.code] = true
        }
        const handleKeyUp = (e) => {
            if (keys[e.code] !== undefined) keys[e.code] = false
        }

        const handlePointerDown = () => {
            if (pausedRef.current) return
            if (watchingRef.current && !isAttractMode && !done(world)) { watchingRef.current = false; setWatching(false); playWatchStop() } // #1637 a tap takes the cannon back
            if (done(world)) restartToAttract()
            else startFromAttract()
        }

        window.addEventListener('resize', resize)
        window.addEventListener('keydown', handleKeyDown)
        window.addEventListener('keyup', handleKeyUp)
        window.addEventListener('pointerdown', handlePointerDown)
        resize()

        // ---------- sim driving ----------
        let uiOverMirror = false

        // Decor juice (index.jsx only; sim stays pure). Kill bursts are
        // deterministic from tick — no entropy outside the audited default-seed draw.
        const parts = []
        // #3582 — death booms: a two-frame glyph blinks at the kill spot (the
        // cabinet's scrambled explosion flash). Render decor, deterministic from
        // the death event itself — the sim and its seed anchors stay untouched.
        const booms = []
        const boom = (x, y, col) => booms.push({ x: Math.round(x), y: Math.round(y), life: 12, col })
        // Per-row kill bursts (render only, sim stays pure): the squid (row 0)
        // is a tight red spark fan, crabs (1-2) spray white sideways, octopus
        // (3-4) drops cyan droplets. Deterministic pseudo-angles — no RNG.
        const burst = (x, y, row = 0) => {
            if (row <= 0) {
                for (let k = 0; k < 6; k++) {
                    const a = ((x + y + k * 37) % 62) / 62 * Math.PI * 2 // pseudo-angle from state, no RNG
                    parts.push({ x, y, vx: Math.cos(a) * 1.6, vy: Math.sin(a) * 1.6, life: 18, col: '#ff3b30', h: 1, grav: 0 })
                }
            } else if (row <= 2) {
                for (let k = 0; k < 7; k++) {
                    const a = ((x + y + k * 29) % 55) / 55 // pseudo-spread from state, no RNG
                    parts.push({ x, y, vx: (a - 0.5) * 2.4, vy: -0.6 - a * 0.6, life: 16, col: '#ffffff', h: 2, grav: 0.05 })
                }
            } else {
                for (let k = 0; k < 5; k++) {
                    const a = ((x + y + k * 23) % 41) / 41
                    parts.push({ x, y, vx: (a - 0.5) * 0.9, vy: 0.9, life: 20, col: '#9be7ff', h: 1, grav: 0.06 })
                }
            }
        }
        // Saucer boom: the payout pays out in bigger chunks — 50: a spark,
        // 100: a spray, 150: a wash, 300: a firework. Tier colour, deterministic.
        const UFO_TIER = { 50: ['#ff3b30', 6], 100: ['#ffaa00', 10], 150: ['#ffe066', 14], 300: ['#ffffff', 20] }
        const ufoBurst = (x, y, bounty) => {
            const tier = UFO_TIER[bounty] || UFO_TIER[50]
            const [col, n] = tier
            for (let k = 0; k < n; k++) {
                const a = ((x + y + k * 31) % 57) / 57 * Math.PI * 2 // pseudo-angle, no RNG
                parts.push({ x, y, vx: Math.cos(a) * 1.9, vy: Math.sin(a) * 1.9, life: 20, col, h: 1, grav: 0.04 })
            }
        }
        // #7218 — the cannon's own death gets the cabinet's answer too: a white
        // spark fan (two-tone white, the starfield's grey family) off the hull.
        // Deterministic pseudo-angles from position, no RNG — the sim stream
        // stays audited. Render decor only, like every burst above.
        const cannonBurst = (x, y) => {
            for (let k = 0; k < 8; k++) {
                const a = ((x + y + k * 41) % 67) / 67 * Math.PI * 2
                parts.push({ x, y, vx: Math.cos(a) * 1.7, vy: Math.sin(a) * 1.7 - 0.5, life: 16, col: k % 2 ? '#ffffff' : '#c9ccd1', h: 1, grav: 0.05 })
            }
        }
        // #10677 — ART.md bar 5 juice: a real impact kicks the frame. Integer
        // GAME-pixel offsets cycled from world.tick (the QBert/Toybox house
        // grammar: replays and lite captures shake identically, no entropy),
        // render only — the sim and its seed anchors stay untouched. Half the
        // window kicks at full amp, the tail at half (one pixel minimum).
        const SHAKE_TAB = [[0, 0], [1, 0], [0, 1], [-1, 0], [0, -1], [1, 1], [-1, -1], [1, -1], [-1, 1]]
        let shakeUntil = -1
        let shakeAmp = 0
        let shakeLen = 0
        const kick = (tick, len, amp) => {
            if (tick + len > shakeUntil) { shakeUntil = tick + len; shakeAmp = amp; shakeLen = len }
        }
        const shakeXY = () => {
            if (world.tick >= shakeUntil) return [0, 0]
            const a = (shakeUntil - world.tick) * 2 > shakeLen ? shakeAmp : Math.max(1, shakeAmp >> 1)
            const o = SHAKE_TAB[world.tick % SHAKE_TAB.length]
            return [o[0] * a, o[1] * a]
        }
        const MARCH_TONES = [110, 98, 87, 78] // the original's descending four
        let marchStep = 0
        let marchAt = 0
        let prevMarchEvents = 0 // #3573 — the notes land ON the sim's march steps
        let warbleAt = 0
        let prevShot = false
        let lastKillTick = 0
        let attractOver = 0 // #1906 — the attract loop's losing moment, held visible
        let waveBannerAt = -999 // #1906 attract — wave-advance stamp
        // #1906 — the original flashes the killed invader's value where it died
        // (10/20/30, and the saucer's bounty). Blinking text decor, deterministic.
        const popups = []
        const popup = (x, y, val) => popups.push({ x, y, val, life: 45 })
        // #4749 — a fresh run starts clean: no ghosts from the previous world.
        // The attract demo runs the same sim and its kill flashes, booms and
        // spark fans used to carry over into the player's first frame.
        const clearDecor = () => {
            parts.length = 0
            booms.length = 0
            popups.length = 0
            waveBannerAt = -999
            attractTick = 0
            attractOver = 0
            lastKillTick = -1000 // a fresh run has no recent kill to sell
            prevShot = false
            marchStep = 0
            marchAt = 0
            warbleAt = 0
            prevMarchEvents = 0
            shakeUntil = -1
            shakeAmp = 0
            shakeLen = 0
        }

        const doSim = (input) => {
            const was = world.phase
            const before = world.invaders.map((i) => i.alive)
            const prevCount = activeCount(world)
            const prevScore = world.score
            const prevLives = world.lives
            const prevWave = world.wave
            const prevUfo = world.ufo
            world = step(world, input, rand)
            if (world.score > prevScore) audioController.playNoise(0.08, 0.12)
            else if (prevScore === world.score && was === 'play' && world.phase === 'dying') {
                audioController.playNoise(0.4, 0.25)
                // #7218 — the cannon's death gets the cabinet's answer: a white
                // spark fan + boom glyph at the kill spot, same grammar as an
                // invader's death (#3582). Render decor only — sim untouched.
                const cx = world.playerX + PLAYER_W / 2
                cannonBurst(cx, PLAYER_Y + PLAYER_H / 2)
                boom(cx - 5, PLAYER_Y, '#ffffff')
                // #10677 — the cannon dying is the frame's hardest impact
                kick(world.tick, 14, 2)
            }
            if (was === 'play' && world.phase === 'over') {
                audioController.playSweep(400, 80, 0.5)
                // #10677 — the run ending lands the last kick of the family
                kick(world.tick, 10, 2)
                // #12594 — the terminal banks the high score (house pattern).
                // The compare is the guard: once banked, score > topScore is
                // false. Attract never writes — the demo's score is not the
                // player's best.
                if (!isAttractMode && world.score > topScore) {
                    topScore = world.score
                    try { localStorage.setItem('arcade.spaceinvaders.top', String(topScore)) } catch { /* private mode */ }
                }
                // #1637 WATCH: the end of the run is the end of the route —
                // the seat releases silently, like the racer's finish flag.
                if (watchingRef.current) { watchingRef.current = false; setWatching(false) }
            }
            if (prevCount > 0 && activeCount(world) === 0) audioController.playSweep(200, 600, 0.3)
            // kill detection by index identity -> burst + value popup at the death spot
            let invaderPts = 0
            for (let k = 0; k < before.length; k++) {
                if (before[k] && !world.invaders[k].alive) {
                    burst(world.invaders[k].x + 6, world.invaders[k].y + 4, world.invaders[k].row)
                    // #3582 — the boom centres the 11px glyph on the 12px cell
                    boom(world.invaders[k].x + (INVADER_W - 11) / 2, world.invaders[k].y, ROW_COL[world.invaders[k].row])
                    invaderPts += ROW_SCORE[world.invaders[k].row]
                    popup(world.invaders[k].x + 6, world.invaders[k].y, ROW_SCORE[world.invaders[k].row])
                    lastKillTick = world.tick
                }
            }
            // #1906 — the saucer's payout pops where it fell too (the score delta
            // not owned by invader rows is the table bounty, whatever it was)
            const ufoPts = world.score - prevScore - invaderPts
            if (prevUfo && !world.ufo && ufoPts > 0) {
                popup(prevUfo.x + 8, UFO_Y, ufoPts)
                ufoBurst(prevUfo.x + 8, UFO_Y + 4, ufoPts)
                // #10677 — a saucer down is a lighter kick: one pixel, short
                kick(world.tick, 8, 1)
            }
            // #1906 attract law — an advance beat when the demo crosses a wave.
            if (isAttractMode && world.wave !== prevWave && world.phase === 'play') waveBannerAt = world.tick
            // #1906 bonus spare cannon: jingles + stamps when a 100-pt crossing pays.
            if (world.lives > prevLives) {
                audioController.playTone(523, 0.09, 'square', 0.05)
                audioController.playTone(784, 0.10, 'square', 0.05, 0.08)
                audioController.playTone(1046, 0.13, 'square', 0.05, 0.17)
                popup(world.playerX + 6, PLAYER_Y - 14, 'BONUS')
            }
            // fire tone: the shot appearing is the event
            const shotNow = !!world.playerBullet
            if (shotNow && !prevShot) audioController.playTone(980, 0.04, 'square', 0.08)
            prevShot = shotNow
            prevMarchEvents = world.marchEvents // #3573 — step-edge detection refreshes every tick
            // the descending four — #1906: the rate tracks the REMAINING fleet
            // (original march), so the last pair flutters at 3-tick steps; and a
            // saucer overhead replaces the march with its warble, like the arcade.
            if (world.phase === 'play' && prevCount > 0) {
                const n = activeCount(world)
                if (world.ufo) {
                    if (world.tick - warbleAt >= 4) {
                        warbleAt = world.tick
                        audioController.playSweep(240, 350, 0.13, 'sawtooth', 0.05)
                        marchStep++
                    }
                } else {
                    const interval = Math.max(3, Math.round(2 + n * 0.95))
                    // #3573 — one shared clock: the ∝n rate law still decides
                    // WHEN, but a note only fires on a tick where the sim's
                    // march actually stepped (the machine's sound and march
                    // were the same loop — never a parallel metronome).
                    const stepped = world.marchEvents > prevMarchEvents
                    if (stepped && world.tick - marchAt >= interval) {
                        marchAt = world.tick
                        audioController.playTone(MARCH_TONES[marchStep % 4] * 0.5, 0.09, 'sawtooth', 0.04)
                        audioController.playTone(MARCH_TONES[marchStep % 4], 0.08, 'square', 0.05)
                        marchStep++
                    }
                }
            }
            updateParts()
            if (world.phase === 'over' && !isAttractMode && !uiOverMirror) { uiOverMirror = true; setUiOver(true) }
        }
        const updateParts = () => {
            for (const p of parts) { p.x += p.vx; p.y += p.vy; p.vy += p.grav || 0; p.life-- }
            for (let k = parts.length - 1; k >= 0; k--) if (parts[k].life <= 0) parts.splice(k, 1)
            for (const p of popups) p.life--
            for (let k = popups.length - 1; k >= 0; k--) if (popups[k].life <= 0) popups.splice(k, 1)
            for (const b of booms) b.life--
            for (let k = booms.length - 1; k >= 0; k--) if (booms[k].life <= 0) booms.splice(k, 1)
        }

        const update = () => {
            if (isAttractMode) {
                attractTick++
                doSim(watchRoute(world))
                // #1906 — ART.md attract law: show a losing moment too. The route
                // dies on waves 3-9 across the WITNESS seeds; hold that GAME OVER
                // beat ~2.5 s before the next demo run starts.
                if (done(world)) { attractOver++; if (attractOver > 150) { newRun(); uiOverMirror = false; attractTick = 0; attractOver = 0 } }
                else attractOver = 0
                return
            }
            // #1637 WATCH: the seat drives the SAME sim with the SAME brain the
            // attract screen flies and invaderscheck's WITNESS section proves —
            // reactive per tick, honest from any position.
            if (watchingRef.current) { doSim(watchRoute(world)); return }
            doSim({ left: keys.ArrowLeft, right: keys.ArrowRight, fire: keys.Space })
        }

        // ---------- render ----------
        const drawWorld = () => {
            ctx.save()
            ctx.translate(viewOX, viewOY)
            ctx.scale(viewScale, viewScale)
            // #10677 — the impact kick: whole frame (playfield + HUD band) in
            // integer game pixels; draw() already cleared the view black, so the
            // shifted edge shows nothing but the void. Cosmetic only.
            const [shx, shy] = shakeXY()
            if (shx || shy) ctx.translate(shx, shy)
            ctx.fillStyle = '#000000'
            ctx.fillRect(0, 0, GW, GH)

            // #5934 — the starfield: dim 1px stars under the whole fleet, each
            // on its own twinkle phase driven by the sim clock, so the void
            // breathes and freezes honestly on pause (world.tick only moves
            // while the sim runs). Drawn before every sprite, never over them.
            for (const st of STARS) {
                const tw = 0.6 + 0.4 * Math.sin(world.tick * st.tw + st.ph)
                ctx.globalAlpha = st.a * tw
                ctx.fillStyle = st.col
                ctx.fillRect(st.x, st.y, 1, 1)
            }
            ctx.globalAlpha = 1

            // original-style score header (red zone of the overlay). On the
            // attract screen the title lives in this band — the demo's live
            // SCORE/HI row ghosted red digits between the big glyphs through
            // the dim (text under text, ART.md rule 6) — so attract keeps the
            // band clean: its own GAME OVER beat reports SCORE & WAVE anyway.
            if (!isAttractMode) {
                // #6549 — the header stamps from the 5x7 glyph ROM: the HUD and
                // the fleet speak one pixel language (old: 8px monospace).
                drawPixelText(ctx, `SCORE ${String(world.score).padStart(4, '0')}`, 40, 10, '#ff3b30')
                // #12594 — HI is the machine's best, not a mirror of the live
                // score: it rides the player up only once the run passes it,
                // and it survives the run (banked at the over card, house
                // pattern `arcade.<slug>.top`).
                drawPixelText(ctx, `HI ${String(Math.max(topScore, world.score, 0)).padStart(4, '0')}`, 160, 10, '#ff3b30')
            }

            // invaders, marching 2-frame animation; overlay zone colors.
            // The pose toggles per march STEP — `marchEvents` parity, the same
            // clock the four-tone march rides (#1906/#3573): on the machine the
            // flap is part of the move, one waddle per step at any march speed.
            // The old tick/16 wall clock desynced from the step cadence: ~2.5
            // steps between flips at the wave-1 crawl (0.315 px/t, a 2px step
            // every ~6 ticks), and ~5-16 steps between flips in the death spiral
            // (the machine toggles on every one).
            const frame = world.marchEvents % 2
            // the row band colours live at module scope (ROW_COL) so the kill
            // path can paint the #3582 boom in the fallen invader's own colour
            for (const i of world.invaders) {
                if (!i.alive) continue
                const sp = SPR[ROW_SPRITE[i.row]][frame]
                drawSprite(ctx, sp, i.x + (INVADER_W - sp[0].length) / 2, i.y, ROW_COL[i.row], ROW_SHADE[i.row])
            }

            // the four destructible forts (original overlay green), 2x2 bricks.
            // #8167 — the interior is ONE solid mass like the cabinet's: the #5932
            // per-brick lip+corner striped every row into corduroy at a glance and
            // muddied the silhouette. Shade only the silhouette instead — lit cap
            // where a brick's top is exposed, shadow under the bottom and on bare
            // flanks — so the mass reads solid and damage carves chunky lit-edged
            // holes out of it, the original's read. Cells (the damage model) untouched.
            for (const b of world.bunkers) {
                for (let r = 0; r < BUNKER_ROWS; r++) {
                    const m = b.cells[r]
                    const up = r > 0 ? b.cells[r - 1] : 0
                    const down = r < BUNKER_ROWS - 1 ? b.cells[r + 1] : 0
                    for (let c = 0; c < 11; c++) if ((m >> c) & 1) {
                        const x = b.x + c * 2, y = b.y + r * 2
                        ctx.fillStyle = '#00ff00'
                        ctx.fillRect(x, y, 2, 2)
                        if (!(up >> c & 1)) {
                            ctx.fillStyle = '#5aff5a'
                            ctx.fillRect(x, y, 2, 1)
                        }
                        if (!(down >> c & 1)) {
                            ctx.fillStyle = '#005c00'
                            ctx.fillRect(x, y + 1, 2, 1)
                        }
                        if (c === 0 || !((m >> (c - 1)) & 1)) {
                            ctx.fillStyle = '#005c00'
                            ctx.fillRect(x, y, 1, 2)
                        }
                        if (c === 10 || !((m >> (c + 1)) & 1)) {
                            ctx.fillStyle = '#005c00'
                            ctx.fillRect(x + 1, y, 1, 2)
                        }
                    }
                }
            }

            // the saucer's tier colour tracks its shot count — 50 red, 100 amber,
            // 150 gold, 300 white. The draw reads the same table the sim pays out.
            const UFO_TIER_COL = { 50: '#ff3b30', 100: '#ffaa00', 150: '#ffe066', 300: '#ffffff' }
            const UFO_TIER_SHADE = { 50: '#a32420', 100: '#a86f00', 150: '#a8913f', 300: '#b0b4ba' }
            if (world.ufo) {
                const bounty = ufoBounty(world.ufo.shots)
                drawSprite(ctx, SPR.ufo, world.ufo.x, UFO_Y, UFO_TIER_COL[bounty], UFO_TIER_SHADE[bounty])
            }

            // shots
            ctx.fillStyle = '#ffffff'
            if (world.playerBullet) {
                // 1x5 with a cyan tip: the sim bullet is 1x4 (hash and WATCH
                // route ride the sim box — keep it untouched); the missile's
                // tip is pure render, one pixel above the sim box.
                ctx.fillStyle = '#e8e8e8'
                ctx.fillRect(world.playerBullet.x, world.playerBullet.y, BULLET_W, BULLET_H)
                ctx.fillStyle = '#00e5ff'
                ctx.fillRect(world.playerBullet.x, world.playerBullet.y - 1, BULLET_W, 1)
            }
            // #5262 — enemy bombs wiggle as animated squiggles around their
            // untouched 1x4 sim box (render-only, the #4450 tip law); the old
            // 1x4 tick read as a second player shot.
            const bombFrame = Math.floor(world.tick / 4) % 2
            for (const b of world.enemyBullets) drawSprite(ctx, SPR.squig[bombFrame], b.x - 1, b.y - 1, '#ffffff')

            // kill decor — view-only paint, never sim state. Hidden on the
            // attract screen: the demo runs the same sim, and the value flashes
            // and spark fans blinked through the one-message marquee (text under
            // text, ART.md rule 6). The arrays are untouched — nothing leaks
            // into the player's first frame either (clearDecor resets them).
            if (!isAttractMode) {
                // kill bursts (deterministic decor)
                for (const p of parts) {
                    ctx.fillStyle = p.col
                    ctx.fillRect(Math.round(p.x), Math.round(p.y), 1, p.h || 1)
                }

                // #3582 — the death boom blinks its two frames at the kill spot in
                // the fallen invader's row colour; the spark fan shows through the
                // glyph's gaps, so the burst reads as one event, not two layers.
                for (const b of booms) {
                    drawSprite(ctx, Math.floor(b.life / 2) % 2 === 0 ? SPR.boomA : SPR.boomB, b.x, b.y, b.col)
                }

                // #1906 — value flash where an invader (or the saucer) fell: the
                // original blinks 10/20/30 at the kill spot for a beat, stamped
                // in the glyph ROM (#6549).
                for (const p of popups) {
                    if (Math.floor(p.life / 5) % 2 === 0) {
                        drawPixelText(ctx, String(p.val), Math.round(p.x), Math.round(p.y), '#ffffff')
                    }
                }
            }

            // player cannon — blinks during respawn
            const blink = world.phase === 'dying' && Math.floor(world.tick / 6) % 2 === 0
            if (!blink) drawSprite(ctx, SPR.player, Math.round(world.playerX), PLAYER_Y, '#ffffff', '#b0b4ba')

            // green ground line
            ctx.fillStyle = '#00ff00'
            ctx.fillRect(0, PLAYER_Y + PLAYER_H + 2, GW, 1)

            // remaining lives (original shows n-1 spare cannons bottom-left)
            for (let l = 0; l < world.lives - 1 && world.phase !== 'over'; l++) {
                drawSprite(ctx, SPR.player, 4 + l * 16, GH - 8, '#00e5ff', '#0090a6')
            }
            drawPixelText(ctx, `WAVE ${world.wave}`, GW - 4, GH - 1, '#ffffff', 1, 'right')

            // #1906 — WATCH pause tell: when the seat holds position between kills
            // it is re-aiming through the shot pattern, not stalling — a blinking
            // target tick over the cannon sells the pause as intent.
            const watchTell = watchingRef.current && !isAttractMode && world.phase === 'play' &&
                world.tick - lastKillTick >= 15 && world.tick - lastKillTick < 240 && // covers b20's measured 172-tick worst gap (pin 220)
                Math.floor(world.tick / 4) % 2 === 0
            if (watchTell) {
                const cx = Math.round(world.playerX + PLAYER_W / 2)
                ctx.fillStyle = '#00e5ff'
                ctx.fillRect(cx, PLAYER_Y - 12, 1, 4)
                ctx.fillRect(cx - 2, PLAYER_Y - 12, 5, 1)
            }

            ctx.restore()
        }

        const draw = () => {
            ctx.fillStyle = '#000000'
            ctx.fillRect(0, 0, viewW, viewH)
            drawWorld()

            if (isAttractMode) {
                // #12665 — veil lifted 0.55 → 0.35 (see attract.js): the demo
                // fleet now reads at near-arcade luminance instead of being
                // washed into mud on the storefront screen. Text separation is
                // carried by the per-line prose wells below, not by the wash.
                ctx.fillStyle = DIM
                ctx.fillRect(viewOX, viewOY, GW * viewScale, GH * viewScale)
                if (done(world)) {
                    // #1906 — the attract losing moment (ART.md attract law): the
                    // demo's own GAME OVER beat, held ~2.5 s by attractOver.
                    // Both lines of the beat live in their own well (#4139).
                    // #6549 — sizes are whole glyph-row multiples, so the wells
                    // fit the stamped 5x7 type exactly instead of smooth metrics.
                    const scale = Math.max(2, Math.round(Math.max(12, viewW / 18) / GLYPH_H))
                    const size = scale * GLYPH_H
                    const labelY = viewH / 2 - 6
                    proseWell(ctx, viewW / 2, labelY - size * 0.3, pixelTextWidth('GAME OVER', scale) / 2 + 44, size * 1.25, 0.88)
                    drawPixelText(ctx, 'GAME OVER', viewW / 2, labelY, '#ff3b30', scale, 'center')
                    const lineScale = Math.max(1, Math.round(Math.max(9, viewW / 32) / GLYPH_H))
                    const lineSize = lineScale * GLYPH_H
                    const scoreText = `SCORE ${world.score}  WAVE ${world.wave}`
                    const scoreY = viewH / 2 + 12
                    proseWell(ctx, viewW / 2, scoreY - lineSize * 0.3, pixelTextWidth(scoreText, lineScale) / 2 + 44, Math.max(lineSize * 1.3, 26), 0.88)
                    drawPixelText(ctx, scoreText, viewW / 2, scoreY, '#ffffff', lineScale, 'center')
                } else {
                    // #4139 — the wave-advance stamp takes the info line's own
                    // slot for its beat (one message on the info line at a time),
                    // instead of riding the press prompt below it.
                    const banner = world.tick - waveBannerAt >= 0 && world.tick - waveBannerAt < 55
                    const lines = attractFrame(attractTick, viewW, viewH)
                        .filter((l) => !banner || !INFO_MSGS.includes(l.text))
                    for (const l of lines) proseWell(ctx, l.x, l.y - l.size * 0.3, estWidth(l) / 2 + 44, Math.max(l.size * 1.35, 30))
                    if (banner) {
                        const bScale = Math.max(2, Math.round(Math.max(16, viewW / 14) / GLYPH_H))
                        const bsize = bScale * GLYPH_H
                        const bText = `WAVE ${world.wave}`
                        const bY = viewH * 0.50
                        proseWell(ctx, viewW / 2, bY - bsize * 0.3, pixelTextWidth(bText, bScale) / 2 + 44, Math.max(bsize * 1.35, 34), 0.88)
                        drawPixelText(ctx, bText, viewW / 2, bY, '#00e5ff', bScale, 'center')
                    }
                    for (const l of lines) {
                        drawPixelText(ctx, l.text, l.x, l.y, l.col, Math.max(1, Math.round(l.size / GLYPH_H)), 'center')
                    }
                    // #11830 — SCORE ADVANCE TABLE: the original's splash legend
                    // (si78c.c DrawAdvTable — squid 30 / crab 20 / octopus 10 /
                    // saucer MYSTERY, ROM message names MSG__30/20/10_POINTS and
                    // MSG____MYSTERY), drawn on the title screen only, never in
                    // game. Static furniture under the cycling line — not an info
                    // message — in the declared palette: band-coloured sprites,
                    // white values, red saucer row. Original shapes via SPR.
                    const tScale = Math.max(1, Math.round(Math.max(9, viewW / 44) / GLYPH_H))
                    const tSize = tScale * GLYPH_H
                    const TABLE = [
                        { spr: SPR.squid[0], col: '#ff3b30', dark: '#a32420', text: '30 POINTS', tcol: '#ffffff' },
                        { spr: SPR.crab[0], col: '#ffffff', dark: '#b0b4ba', text: '20 POINTS', tcol: '#ffffff' },
                        { spr: SPR.octo[0], col: '#9be7ff', dark: '#5d9db8', text: '10 POINTS', tcol: '#ffffff' },
                        { spr: SPR.ufo, col: '#ff3b30', dark: '#a32420', text: 'MYSTERY', tcol: '#ff3b30' },
                    ]
                    const tGap = Math.round(tSize * 0.8)
                    const tRowH = Math.max(tSize, 8 * tScale) + Math.round(tSize * 0.75)
                    let tBlockW = pixelTextWidth('SCORE ADVANCE TABLE', tScale)
                    for (const r of TABLE) tBlockW = Math.max(tBlockW, r.spr[0].length * tScale + tGap + pixelTextWidth(r.text, tScale))
                    const tLeft = Math.round(viewW / 2 - tBlockW / 2)
                    // Full-width black band: the original's table sat on clean
                    // splash black (si78c.c DrawAdvTable); this also hides the
                    // dimmed world HUD (forts, ground line) the letterboxed demo
                    // leaves in the band, so the legend reads on pure black.
                    const tHeadY = Math.round(viewH * 0.64)
                    // #12048 — the band runs to the view bottom, not just past
                    // the last row: stopping at the table left the demo's ground
                    // line, cannon, life icons and WAVE stamp crammed under the
                    // MYSTERY row (and under the shell's pad pill), five layers
                    // in one strip. Pure black to the edge is the splash look.
                    const tBandY = tHeadY - tSize - 6
                    ctx.fillStyle = '#000000'
                    ctx.fillRect(0, tBandY, viewW, viewH - tBandY)
                    let tY = tHeadY
                    drawPixelText(ctx, 'SCORE ADVANCE TABLE', viewW / 2, tY, '#e8e8e8', tScale, 'center')
                    tY += Math.round(tSize * 0.9)
                    for (const r of TABLE) {
                        const sprW = r.spr[0].length * tScale
                        const sprH = r.spr.length * tScale
                        const blockH = Math.max(tSize, sprH)
                        ctx.save()
                        ctx.translate(tLeft, Math.round(tY + (blockH - sprH) / 2))
                        ctx.scale(tScale, tScale)
                        drawSprite(ctx, r.spr, 0, 0, r.col, r.dark)
                        ctx.restore()
                        drawPixelText(ctx, r.text, tLeft + sprW + tGap, tY + blockH, r.tcol, tScale)
                        tY += tRowH
                    }
                }
            } else if (done(world)) {
                ctx.fillStyle = 'rgba(0,0,0,0.72)'
                ctx.fillRect(viewOX, viewOY, GW * viewScale, GH * viewScale)
                // #6549 — the overlay is one stacked pixel block: three glyph
                // rows with 8px gaps, centred on the frame (the old smooth-font
                // baselines would collide at glyph-row heights).
                const goScale = Math.max(2, Math.round(Math.max(16, viewW / 14) / GLYPH_H))
                const subScale = Math.max(1, Math.round(Math.max(10, viewW / 28) / GLYPH_H))
                const goH = goScale * GLYPH_H
                const subH = subScale * GLYPH_H
                const top = viewH / 2 - (goH + subH * 2 + 16) / 2
                drawPixelText(ctx, 'GAME OVER', viewW / 2, top + goH, '#ffffff', goScale, 'center')
                drawPixelText(ctx, `SCORE ${world.score}  WAVE ${world.wave}`, viewW / 2, top + goH + 8 + subH, '#ffffff', subScale, 'center')
                drawPixelText(ctx, 'PRESS ANY KEY', viewW / 2, top + goH + 16 + subH * 2, '#ffffff', subScale, 'center')
            }
        }

        // ---------- harness contract ----------
        exposeGame({
            id: 'invaders',
            buttons: ['left', 'right', 'a'],
            reset: (s) => {
                seed = s >>> 0
                rand = seedRng(seed)
                world = makeWorld(rand)
                clearDecor()
                uiOverMirror = false
                setUiOver(false)
                isAttractMode = false
                setAttractUi(false)
                watchingRef.current = false // #1637 a reset hands you the stick
                setWatching(false)
                keys.ArrowLeft = keys.ArrowRight = keys.Space = false
            },
            tick: (pad) => {
                if (done(world)) { world.tick += 1; return }
                doSim({ left: !!pad.left, right: !!pad.right, fire: !!pad.a })
            },
            state: () => ({
                tick: world.tick, score: world.score, done: done(world),
                seed: seed, wave: world.wave, lives: world.lives,
                invadersLeft: activeCount(world), playerX: Math.round(world.playerX),
                bunkerBricks: bunkerBricks(world),
                phase: world.phase, hash: hash(world),
            }),
            canvas: () => canvas,
            // snapshot/restore omitted: state lives in sim.js and JSON-copies
            // cleanly, but the seed stream (rand closure) cannot round-trip —
            // optional part of the contract skipped per #391.
        })

        // production report carries the seed (#1473)
        exposeFeedbackState(() => ({
            tick: world.tick, score: world.score, done: done(world), seed: seed, lives: world.lives, wave: world.wave,
        }))

        if (import.meta.env.DEV) {
            // #1637 watchcheck probes: is the prover flying, did it blip, and
            // a serializable slice of the world for the advance predicates.
            window.__invadersTest = {
                watching: () => watchingRef.current && !isAttractMode && !done(world),
                watchSfx: watchSfxLog,
                probe: () => ({
                    screen: isAttractMode ? 'attract' : done(world) ? 'over' : 'play',
                    tick: world.tick, score: world.score, lives: world.lives,
                    wave: world.wave, fleet: activeCount(world), phase: world.phase,
                    playerX: Math.round(world.playerX),
                }),
            }
        }

        mountDbg({
            title: 'SPACE INVADERS',
            getState: () => [
                `wave ${world.wave}  score ${world.score}  lives ${world.lives}  phase ${world.phase}`,
                `player ${Math.round(world.playerX)}  fleet ${activeCount(world)}/${waveRows(world.wave) * COLS}  fort bricks ${bunkerBricks(world)}/${BUNKER_BRICKS}`,
                `seed ${seed}  tick ${world.tick}  hash ${hash(world)}`,
            ],
            actions: [
                { label: 'Clear wave', run: () => { world.invaders.forEach((i) => { i.alive = false }) } },
                { label: 'Spawn UFO', run: () => { world.ufo = { x: 20, shots: 0 } } },
                { label: 'Wipe forts', run: () => { world.bunkers.forEach((b) => { b.cells = b.cells.map(() => 0) }) } },
                { label: 'Force game over', run: () => { world.lives = 0; world.phase = 'over' } },
            ],
        })

        // ---------- loop ----------
        let lastTime = 0
        let accumulator = 0
        const FIXED_DT = 1000 / 60
        const loop = (timestamp) => {
            if (!lastTime) lastTime = timestamp
            const frameTime = Math.min(timestamp - lastTime, 100)
            lastTime = timestamp
            if (!initialized) resize()
            if (!pausedRef.current && initialized) {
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

        return () => {
            window.removeEventListener('keydown', handleKeyDown)
            window.removeEventListener('keyup', handleKeyUp)
            window.removeEventListener('resize', resize)
            window.removeEventListener('pointerdown', handlePointerDown)
            cancelAnimationFrame(animationFrameId)
            if (import.meta.env.DEV && window.__invadersTest) delete window.__invadersTest
            unexposeGame()
            unexposeFeedbackState()
            unmountDbg()
        }
    }, [])

    return (
        <div className="fixed inset-0 bg-black flex items-center justify-center p-4">
            <div ref={containerRef} className="relative border-2 border-neutral-800 rounded-lg overflow-hidden shadow-2xl shadow-neutral-900 bg-black"
                /* #5010: the 7/8 stage must fit the viewport's HEIGHT too, not just
                   its width. At phone-landscape (844x390) the old w-full/max-w-600
                   stage was 600x686 — it overflowed the shell top AND bottom, and
                   the letterbox-riding WATCH band (#4454) landed at y 451..468,
                   entirely below the fold. Pong's law: min(100%, 600px, height-fit);
                   the integer viewScale in resize() then letterboxes inside the
                   fitted box like every other viewport. */
                style={{ width: 'min(100%, 600px, calc((100dvh - 2rem) * 0.875))', aspectRatio: '7 / 8' }}>
                <canvas ref={canvasRef} className="block w-full h-full" style={{ background: 'black' }} />
                {paused && <PauseOverlay game={GAMES.find(g => g.label === 'SPACE INVADERS')} onResume={handleResume} />}
                {/* #1654: the discoverable WATCH line, before the first Y press.
                    #4454: bottom rides the stage letterbox computed in resize(). */}
                {attractUi && !paused && (
                    <div className="absolute inset-x-0 z-[70] flex flex-col items-center gap-2 pointer-events-none" style={{ bottom: bandBottom }}>
                        <div className="text-emerald-200/70 font-mono text-[11px] tracking-widest">{WATCH_ATTRACT_HINT}</div>
                        <AttractWatchButton />
                    </div>
                )}
                {/* #1637 WATCH — the proven flight marches; any key, pad push or tap takes over. */}
                {!attractUi && watching && <WatchToast className="fixed z-50" />}
                {!attractUi && !paused && (
                    <div className="fixed z-50 pointer-events-auto" style={{ top: 'calc(4.75rem + var(--sat, 0px))', right: 'calc(0.75rem + var(--sar, 0px) + var(--rail-w, 0px))' }}>
                        <WatchButton on={watching} />
                    </div>
                )}
            </div>
            <VirtualControls visible={!uiOver && !paused} />
        </div>
    )
}

export default SpaceInvadersGame
