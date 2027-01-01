import React, { useEffect, useRef } from 'react'
import { audioController } from '../../utils/AudioController'
import PauseOverlay from '../../components/PauseOverlay'
import VirtualControls from '../../components/VirtualControls'
import WatchButton, { WatchToast, AttractWatchButton } from '../../components/WatchButton'
import { GAMES } from '../../config/games'
import { attractFrame, DIM } from './attract.js'
import { exposeGame, unexposeGame, exposeFeedbackState, unexposeFeedbackState, seedFromQuery, seedRng } from '../../utils/gameContract'
import { serveBall, tickPong, watchStep, BASE_SPEED, PADDLE_HEIGHT, BALL_SIZE, DIFFS, RANGES } from './sim.js'
import { rallyVoice, serveEcho, wallVoice, scoreThud, detentVoice } from './voice.js'
import { blockLineFit, drawBlockLine, drawBlockScore, drawBlockTitle, scorePairCx, titleFit } from './numerals.js'
import { pushTrail } from './trail.js'
import { isWatchKey, isTakeoverKey, playWatchStart, playWatchStop, watchSfxLog, WATCH_ATTRACT_HINT } from '../../utils/watch'

// PONG (#1473 batch 16) — the Feb port had no terminal, no restart and dice
// off Math.random. Restored: one seeded stream per run (serve dir/angle,
// paddle starts, paddle-hit spin), play-to-quit terminal (`q`/Escape, per the
// 1972 machine having no enforced cap), fresh-score starts from any key,
// click or tap, report {tick,score,done,seed,opp} and the QA contract.
// #1637 batch 24 — the per-tick rules lifted into sim.js (tickPong) so the
// harness proves the SHIPPED physics, and the seat: Y hands the left paddle
// to watchStep, the predictive intercept driver pongcheck sweeps 5-0 across
// seeds. Reactive (Rogue law): seats anywhere, steer takes over, re-seat
// re-plans from the live state, quit releases with the match.
const PongGame = () => {
    const canvasRef = useRef(null)
    const containerRef = useRef(null)
    const [paused, setPaused] = React.useState(false)
    const pausedRef = useRef(false)
    const [watching, setWatching] = React.useState(false)
    const [screen, setScreen] = React.useState('attract')
    const cyclePickRef = React.useRef(() => {})
    const cycleRangeRef = React.useRef(() => {})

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

        // Game state — the shape IS sim.js's gs (tickPong mutates it in
        // place; the rand stream rides along so a scored point's re-serve
        // draws from the same seeded dice).
        const state = {
            ball: { x: 0, y: 0, dx: BASE_SPEED, dy: BASE_SPEED },
            left: { y: 0, score: 0 },
            right: { y: 0, score: 0 },
            width: 0,
            height: 0,
            over: false,
            watching: false,
            rand: null,
            servePending: true, // #3536: observation for the serve voice/flash
            range: null, // #3565: null = FREE (the b16 uncapped default)
        }

        // #1473: one seeded stream per run. seed is regenerated at every
        // human start; ?seed=N pins it (the reported seed replays the match).
        let seed = Math.floor(Math.random() * 1000000)
        state.rand = seedRng(seed)
        // #3502 — the cabinet switches on the attract screen: LEFT/RIGHT
        // cycles EASY · NORMAL · HARD · 2P; ?diff=N pins the pick for QA.
        // NORMAL (index 1) is the shipped physics — default untouched.
        let diff = 1
        const readDiffPin = () => {
            const d = Number(new URLSearchParams(window.location.search).get('diff'))
            if (Number.isInteger(d) && d >= 1 && d <= DIFFS.length) diff = d - 1
        }
        readDiffPin()
        state.diff = DIFFS[diff]
        // #3506 — the pick dial: LEFT/RIGHT and a tap on the label both drive
        // the same dial. Any other key or tap starts with the pick standing.
        const cyclePick = (dir) => {
            diff = (diff + dir + DIFFS.length) % DIFFS.length
            state.diff = DIFFS[diff]
        }
        // the tap band (attract) lives in JSX, so the dial rides a ref
        cyclePickRef.current = cyclePick
        // #3565 — the second dial on the switch bank: RANGE, the score target.
        // ↑/↓ cycle FREE · 1 · 3 · 5 · 7 · 9 on attract (silent, like the
        // coin-door switches); ?range=FREE|1|3|5|7|9 pins it for QA. FREE is
        // the b16 default — uncapped, quit stays the terminal — so every
        // existing pin replays untouched; a number binds in sim.js (tickPong).
        let rangeIdx = 0
        const rangeVal = () => (typeof RANGES[rangeIdx] === 'number' ? RANGES[rangeIdx] : null)
        const readRangePin = () => {
            const r = (new URLSearchParams(window.location.search).get('range') || '').toUpperCase()
            const i = RANGES.findIndex((v) => String(v) === r)
            if (i >= 0) rangeIdx = i
        }
        readRangePin()
        state.range = rangeVal()
        const cycleRange = (dir) => {
            rangeIdx = (rangeIdx + dir + RANGES.length) % RANGES.length
            state.range = rangeVal()
            sfx('detent', detentVoice()) // #3576 — the knob answers its turn, quietly
        }
        cycleRangeRef.current = cycleRange
        let tickN = 0
        let hitN = 0
        let serveFlash = 0 // #3536 — net-dash ring ticks left on the served ball
        // #5157-art — the ball's fading motion trail: the speck the eye follows
        // on the fast table. Pure dressing — never physics, never gameplay.
        let ballTrail = []
        // #5471-art — the strike answer: every paddle contact lights the face
        // that took it and throws a few sparks off the contact edge, so the
        // rally has an impact the eye can see. Pure dressing — geometry,
        // physics and the strike law are untouched. The sparks roll off a
        // tick-seeded hash, never off Math.random: the only dice in the game
        // stay the two serve rolls in sim.js (#1473 batch 16 law).
        let strikeL = 0
        let strikeR = 0
        let sparks = []
        const hashRnd = (n) => {
            const v = Math.sin((tickN + 1) * 12.9898 + n * 78.233) * 43758.5453
            return v - Math.floor(v)
        }
        const spawnSparks = (x, y, dir) => {
            for (let i = 0; i < 6; i++) {
                sparks.push({
                    x, y,
                    vx: dir * (0.6 + hashRnd(i) * 1.8),
                    vy: (hashRnd(i + 6) - 0.5) * 2.6,
                    life: 0.7 + hashRnd(i + 12) * 0.3,
                })
            }
            if (sparks.length > 48) sparks = sparks.slice(-48)
        }
        // #3576 — the cap beat: on a winning point the table holds the dead ball
        // one blink on the conceded edge (net-dash motif) BEFORE the card comes
        // up. flashSide = the edge the match conceded (winner 1 → right, 2 → left).
        let flashTicks = 0
        let flashSide = null
        let isAttractMode = true
        const resetBall = () => {
            state.ball = serveBall(state.rand, state.width, state.height)
            state.servePending = true // fresh ball in play — its first return is the serve
            serveFlash = 36
            ballTrail = [] // #12378 — the re-place is a teleport: the comet restarts clean
            // #3532 — cabinet power-on: paddles center at match start, and a
            // score never moves them (the port's scatter dice are gone).
            state.left.y = (state.height - PADDLE_HEIGHT) / 2
            state.right.y = (state.height - PADDLE_HEIGHT) / 2
        }

        // Fresh match: score zero, stream regenerated honoring ?seed=N.
        const startRun = () => {
            seed = seedFromQuery(window.location.search) ?? Math.floor(Math.random() * 1000000)
            state.rand = seedRng(seed)
            readDiffPin() // #3502: the pin wins over any attract cycling
            state.diff = DIFFS[diff]
            readRangePin() // #3565: and so does the RANGE pin
            state.range = rangeVal()
            state.left.score = 0
            state.right.score = 0
            state.over = false
            hitN = 0
            release(false) // a fresh match starts under your own feet
            isAttractMode = false
            setScreen('play')
            flashTicks = 0
            flashSide = null
            strikeL = 0
            strikeR = 0
            sparks = []
            resetBall()
        }

        const resize = () => {
            if (containerRef.current && canvas) {
                const { width, height } = containerRef.current.getBoundingClientRect()
                const dpr = window.devicePixelRatio || 1
                canvas.width = width * dpr
                canvas.height = height * dpr
                canvas.style.width = `${width}px`
                canvas.style.height = `${height}px`
                ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
                // #12378 — the table re-stages with the window. Before, a
                // resize left the ball and paddles in OLD-table coordinates,
                // so a shrink could score a point on a ball that never crossed
                // the old edge (measured on the live table: ball at x=282 of a
                // 516-wide table, window narrowed to 276 -> the score moved
                // before the ball moved; the ball could also strand outside the
                // new floor). Re-place proportionally — relative position is
                // the match's own, the sim law is untouched — clamp the paddles
                // and drop the comet (its points live in old coordinates).
                const oldW = state.width
                const oldH = state.height
                state.width = width
                state.height = height
                if (oldW > 0 && oldH > 0 && (width !== oldW || height !== oldH)) {
                    const fx = width / oldW
                    const fy = height / oldH
                    state.ball.x *= fx
                    state.ball.y *= fy
                    state.left.y = Math.max(0, Math.min(height - PADDLE_HEIGHT, state.left.y * fy))
                    state.right.y = Math.max(0, Math.min(height - PADDLE_HEIGHT, state.right.y * fy))
                    ballTrail = []
                }

                // Only reset ball if it's off screen or initialized at 0,0
                if (state.ball.x === 0 && state.ball.y === 0) {
                    resetBall()
                }
            }
        }

        // INPUT
        let attractTick = 0
        const keys = { ArrowUp: false, ArrowDown: false, KeyW: false, KeyS: false }

        // #1637 b24 — the seat. watchStep is reactive against live state
        // (Rogue law), so the seat is honest from any rally state: seat
        // anywhere, steer to take over, re-seat re-plans from here.
        const seat = () => {
            state.watching = true
            setWatching(true)
            playWatchStart()
        }
        const release = (blip = true) => {
            state.watching = false
            setWatching(false)
            if (blip) playWatchStop()
        }

        const handleKeyDown = (e) => {
            if (e.key === '?' || (e.shiftKey && e.key === '/')) {
                const newState = !pausedRef.current
                pausedRef.current = newState
                setPaused(newState)
                return
            }
            if (pausedRef.current) return

            // WATCH (b24): Y toggles the proven driver. On attract/quit it
            // starts a fresh match AND seats — the route exists from tick 0.
            if (isWatchKey(e)) {
                if (isAttractMode || state.over) { startRun(); seat(); return }
                if (state.watching) release(); else seat()
                return
            }
            if (state.over) { startRun(); return }
            if (isAttractMode) {
                // #3502 — the cabinet selector: LEFT/RIGHT cycles the pick on
                // attract (silent, like the coin-door switches); any other key
                // starts the match with the pick standing. #3565 adds the
                // second dial: UP/DOWN turns RANGE, the score target.
                if (e.code === 'ArrowLeft' || e.code === 'ArrowRight') {
                    cyclePick(e.code === 'ArrowRight' ? 1 : -1)
                    return
                }
                if (e.code === 'ArrowUp' || e.code === 'ArrowDown') {
                    cycleRange(e.code === 'ArrowUp' ? 1 : -1)
                    return
                }
                startRun(); return
            }
            // play-to-quit terminal (#1473): the machine had no cap, so a quit
            // press ends the match honestly and the score stays visible.
            if (e.code === 'KeyQ' || e.code === 'Escape') {
                state.over = true
                release(false) // the match ended — the guide ends with it, silent
                setScreen('over')
                audioController.playTone(160, 0.25, 'sawtooth')
                return
            }
            if (state.watching && isTakeoverKey(e)) release()
            if (keys[e.code] !== undefined) keys[e.code] = true
        }

        const handleKeyUp = (e) => {
            if (keys[e.code] !== undefined) keys[e.code] = false
        }

        // Phones: any tap starts a fresh match (tap-to-start) or restarts after quit.
        // A tap DURING a watched rally is a takeover (the watch contract).
        const handleCanvasTap = () => {
            if (pausedRef.current) return
            if (state.over || isAttractMode) startRun()
            else if (state.watching) release()
        }

        window.addEventListener('resize', resize)
        window.addEventListener('keydown', handleKeyDown)
        window.addEventListener('keyup', handleKeyUp)
        canvas.addEventListener('pointerdown', handleCanvasTap)
        resize() // Initial sizing

        // #3536 — the widened cabinet vocabulary (voice.js): serve / rally /
        // wall / thud, rally pitch riding the strike law. The DEV log lets
        // pongdrive assert the sequence from real Chrome.
        const sfxLog = []
        const sfx = (kind, v) => {
            audioController.playTone(v.freq, v.dur, v.type, v.vol, v.delay || 0)
            if (import.meta.env.DEV) sfxLog.push({ kind, freq: Math.round(v.freq), dur: v.dur, vol: v.vol })
        }

        const update = () => {
            tickN++
            // #5471-art — the strike answer decays on its own clock, even while
            // the match-end blink holds the table (the last sparks may finish).
            if (strikeL > 0) strikeL--
            if (strikeR > 0) strikeR--
            if (sparks.length) {
                for (const s of sparks) { s.x += s.vx; s.y += s.vy; s.vy += 0.06; s.life -= 0.05 }
                sparks = sparks.filter((s) => s.life > 0)
            }
            if (state.over && flashTicks <= 0) return
            if (serveFlash > 0) serveFlash--
            if (flashTicks > 0) {
                flashTicks--
                if (flashTicks === 0) setScreen('over') // the card lands with the last blink
                return
            }
            // #9031-art — attract is a self-playing table behind the word-mark:
            // both seats ride the proven intercept route (watchStep, #1637 b24)
            // and the score never accumulates — the demo is a rally, not a
            // match, so the title card never fades onto a frozen table. The
            // driver's decisions ride the tick's OWN input channel (never
            // `keys`), so no stale demo input leaks into a fresh match.
            const demo = isAttractMode ? watchStep(state) : null
            const ev = tickPong(state, isAttractMode
                ? { up: !!(demo && demo.up), down: !!(demo && demo.down), up2: false, down2: false }
                : { up: keys.ArrowUp, down: keys.ArrowDown, up2: keys.KeyW, down2: keys.KeyS })
            if (ev.wall) sfx('wall', wallVoice())
            if (ev.hitL || ev.hitR) {
                const v = rallyVoice(state.ball.dy, state.ball.dx, state.diff)
                if (ev.serve) { sfx('serve', v); sfx('serve', serveEcho(v)) }
                else sfx('rally', v)
                // #5471-art — the face that took the ball lights for ~10 ticks
                // and throws sparks off its field-side edge. Contact point =
                // the ball's own position at the strike, so the burst sits
                // exactly where the eye saw the collision.
                if (ev.hitL) { strikeL = 10; spawnSparks(state.ball.x + 8, state.ball.y + 4, 1) }
                if (ev.hitR) { strikeR = 10; spawnSparks(state.ball.x, state.ball.y + 4, -1) }
            }
            if (ev.scored) {
                const th = scoreThud()
                sfx('thud', th)
                audioController.playNoise(th.noise.dur, th.noise.vol)
                if (!ev.winner) {
                    serveFlash = 36 // the new ball answers with the ring too
                    ballTrail = [] // #12378 — the sim re-served: the comet restarts clean
                }
            }
            // #3565 — the RANGE target landed: the honest terminal at play
            // time. The seat releases with the match (watch contract), the
            // card takes the table, and the win rings ASCENDING — reaching a
            // target you chose is not the falling saw of a quit (#1473).
            if (ev.winner) {
                release(false)
                flashTicks = 36 // one beat, ~0.6 s at 60 fps — the card waits for it
                flashSide = ev.winner === 1 ? 'right' : 'left' // the edge the match conceded
                sfx('win', { freq: 660, dur: 0.11, type: 'square', vol: 0.12 })
                sfx('win', { freq: 880, dur: 0.16, type: 'square', vol: 0.12, delay: 0.12 })
            }
            if (ev.hitL) hitN++ // proof of interception for the pilot (b24)
            if (demo && ev.scored) { state.left.score = 0; state.right.score = 0 }
        }

        const draw = () => {
            // #4153-art — the cabinet field: a soft charcoal-to-black wash and
            // a quiet radial vignette, so the table reads as a lit machine, not
            // a dead void. Pure canvas dressing — no geometry, size or colour of
            // the table itself changes.
            const fieldGrad = ctx.createLinearGradient(0, 0, 0, state.height)
            fieldGrad.addColorStop(0, '#0d0f15')
            fieldGrad.addColorStop(1, '#04050a')
            ctx.fillStyle = fieldGrad
            ctx.fillRect(0, 0, state.width, state.height)
            const vignette = ctx.createRadialGradient(
                state.width / 2, state.height / 2, Math.min(state.width, state.height) * 0.4,
                state.width / 2, state.height / 2, Math.max(state.width, state.height) * 0.85
            )
            vignette.addColorStop(0, 'rgba(0,0,0,0)')
            vignette.addColorStop(1, 'rgba(0,0,0,0.42)')
            ctx.fillStyle = vignette
            ctx.fillRect(0, 0, state.width, state.height)

            ctx.fillStyle = '#ffffff'

            // Draw Paddles — #5471-art: the face that meets the ball carries
            // the light. A horizontal bevel across the 10 px column (bright
            // field-side edge to a neutral dark back) gives the bar mass
            // without moving a pixel of geometry; on a strike the whole face
            // goes white-hot with a halo for the strike window. #7330: the
            // ramp is pure luminance (white → light grey → mid grey, same
            // stops as the steel-blue ramp measured out) — the 1972 tube had
            // one color, so no stop may carry a hue the phosphor field never
            // shows; the mass reads, the tint is gone.
            const drawPaddle = (x, y, strike, faceRight) => {
                // #9440-art — phosphor bloom: the tube's light bleeds. A faint
                // luminance-only halo rides behind the bar — the ball's glow
                // language (#5471) extended to the paddle, so the bar reads as
                // emitting light like the rest of the cabinet. Same white ramp,
                // no hue, no geometry moved.
                const bloom = ctx.createRadialGradient(
                    x + 5, y + PADDLE_HEIGHT / 2, 4,
                    x + 5, y + PADDLE_HEIGHT / 2, 36
                )
                bloom.addColorStop(0, 'rgba(255, 255, 255, 0.10)')
                bloom.addColorStop(1, 'rgba(255, 255, 255, 0)')
                ctx.fillStyle = bloom
                ctx.fillRect(x + 5 - 36, y + PADDLE_HEIGHT / 2 - 36, 72, PADDLE_HEIGHT + 72)
                const g = ctx.createLinearGradient(x, 0, x + 10, 0)
                if (faceRight) {
                    g.addColorStop(0, '#ffffff')
                    g.addColorStop(0.55, '#dddddd')
                    g.addColorStop(1, '#8f8f8f')
                } else {
                    g.addColorStop(0, '#8f8f8f')
                    g.addColorStop(0.45, '#dddddd')
                    g.addColorStop(1, '#ffffff')
                }
                ctx.fillStyle = g
                ctx.fillRect(x, y, 10, PADDLE_HEIGHT)
                if (strike > 0) {
                    const a = strike / 10
                    ctx.save()
                    ctx.globalAlpha = a * 0.85
                    ctx.fillStyle = '#ffffff'
                    ctx.fillRect(x - 1, y - 1, 12, PADDLE_HEIGHT + 2)
                    const halo = ctx.createRadialGradient(
                        x + 5, y + PADDLE_HEIGHT / 2, 2,
                        x + 5, y + PADDLE_HEIGHT / 2, 26
                    )
                    halo.addColorStop(0, `rgba(255, 255, 255, ${(a * 0.45).toFixed(3)})`)
                    halo.addColorStop(1, 'rgba(255, 255, 255, 0)')
                    ctx.fillStyle = halo
                    ctx.fillRect(x - 21, y + PADDLE_HEIGHT / 2 - 26, 52, PADDLE_HEIGHT + 52)
                    ctx.restore()
                }
            }
            drawPaddle(20, state.left.y, strikeL, true)
            drawPaddle(state.width - 30, state.right.y, strikeR, false)

            // #5471-art — the strike sparks: two-pixel specks thrown off the
            // contact edge, gravity a whisper, gone in ~15 ticks.
            for (const s of sparks) {
                ctx.fillStyle = `rgba(255, 255, 255, ${(Math.max(0, s.life) * 0.8).toFixed(3)})`
                ctx.fillRect(s.x - 1, s.y - 1, 2, 2)
            }

            // #4744-art → rule 6 — the ball draws in attract too, under the
            // glass: it rides the layer BEFORE the DIM veil (the same layer
            // the paddles and sparks ride), so the veil dims it and the
            // attract chrome drawn after the veil occludes it — #4744's
            // stray-block-on-text stays covered, while the demo rally the
            // paddles already track finally reads as a game (ART.md rule 6).
            // Pure draw order: no sim, geometry, control or seed change.
            {
                const bx = state.ball.x + 4
                const by = state.ball.y + 4
                // #12378 — the comet law lives in trail.js: a fast step is
                // WALKED in <=30 px substeps instead of dropping the trail, so
                // the comet survives the uncapped acceleration's fastest phase
                // (measured: HARD |dx| to 41.6, TWO 39.6). Teleports (serve,
                // reset) and a held ball (#11622: the persistence cone would
                // fuse) still drop it — the law, not a threshold, owns this.
                pushTrail(ballTrail, bx, by)
                // #11622-art — phosphor persistence: the tube's afterglow cone.
                // Each past position decays in size AND luminance toward the
                // tail (small dim speck at the end of the rally, near-ball-wide
                // and bright at the head), so a rally leaves a fading comet of
                // light instead of a scratch of equal specks — the ball becomes
                // the brightest moving mark on the table, the way the 1972 tube's
                // did. Luminance-only white: same ramp as the rest of the
                // cabinet, no hue, no geometry or sim moved.
                for (let i = 0; i < ballTrail.length - 1; i++) {
                    const p = ballTrail[i]
                    const t = (i + 1) / ballTrail.length
                    const s = 2 + t * 5
                    ctx.fillStyle = `rgba(255, 255, 255, ${(0.05 + 0.4 * t * t).toFixed(3)})`
                    ctx.fillRect(p.x - s / 2, p.y - s / 2, s, s)
                }
                // #11622-art — a tight inner bloom at full phosphor punch over
                // the wider soft halo: the score band's and paddles' blooms own
                // the frame's edges, so the ball's core needs a brighter center
                // to win the hierarchy at a glance. Still one color, still
                // luminance-only.
                const inner = ctx.createRadialGradient(bx, by, 1, bx, by, 9)
                inner.addColorStop(0, 'rgba(255, 255, 255, 0.55)')
                inner.addColorStop(1, 'rgba(255, 255, 255, 0)')
                ctx.fillStyle = inner
                ctx.fillRect(bx - 9, by - 9, 18, 18)
                // A soft halo behind the speck — the ball reads alive, not a dot.
                const glow = ctx.createRadialGradient(bx, by, 1, bx, by, 16)
                glow.addColorStop(0, 'rgba(255, 255, 255, 0.32)')
                glow.addColorStop(1, 'rgba(255, 255, 255, 0)')
                ctx.fillStyle = glow
                ctx.fillRect(bx - 16, by - 16, 32, 32)
                ctx.fillStyle = '#ffffff'
                ctx.fillRect(state.ball.x, state.ball.y, 8, 8)
            }

            // Draw Net (Optional dashed line) — brighter than the old #333 so
            // the mid-table read survive the vignette.
            ctx.save()
            ctx.beginPath()
            ctx.setLineDash([10, 15])
            ctx.lineWidth = 2
            ctx.moveTo(state.width / 2, 0)
            ctx.lineTo(state.width / 2, state.height)
            ctx.strokeStyle = 'rgba(255, 255, 255, 0.42)'
            ctx.stroke()
            ctx.restore()

            // Score numerals — the original's big faint digits, kept on screen
            // through the quit screen like the table kept showing them.
            if (isAttractMode) {
                attractTick++
                ctx.fillStyle = DIM
                ctx.fillRect(0, 0, state.width, state.height)
                for (const l of attractFrame(attractTick, state.width, state.height)) {
                    if (l.text === 'PONG') continue // the word-mark below (#3536)
                    // #5913-art — one voice on the tube: white machine text on
                    // a dark plate (the cycling line collided with the live
                    // paddles/ball behind it); the blinking PRESS keeps amber.
                    // #8447-art — plate and line share ONE type: the machine's
                    // 5×7 blocks (the word-mark's face), measured with the same
                    // arithmetic the plate is filled from, never the browser's.
                    const m = blockLineFit(l.text, l.size, state.width * 0.92)
                    ctx.fillStyle = 'rgba(4, 5, 10, 0.78)'
                    ctx.fillRect(Math.round(l.x - m.w / 2) - 8, Math.round(l.y - m.h) - 5, Math.round(m.w) + 16, Math.round(m.h) + 10)
                    ctx.fillStyle = l.blink ? l.col : 'rgba(255, 255, 255, 0.78)'
                    drawBlockLine(ctx, l.x, l.y - m.h, l.text, m.h, ctx.fillStyle, state.width * 0.92)
                }
                // #3536 — the video word-mark: block P·O·N·G, the machine's
                // type instead of the browser's, sized to fit the cabinet.
                drawBlockTitle(ctx, state.width / 2, state.height * 0.26, 'PONG', titleFit(state.width, state.height), '#ffffff')
                // #1656 discoverability, drawn here (not in attract.js) the way
                // GravelYard does it — the rule-6 audit owns the cycling lines.
                // #3536 — 0.66→0.62: at phone height the big WATCH pill covers
                // the hint at 0.66 (measured 667×375); above it both read.
                // #8447-art — the hint joins the machine's type (top-anchored:
                // the old baseline sat at 0.62, the block line's top does too).
                drawBlockLine(ctx, state.width / 2, state.height * 0.62 - 11, WATCH_ATTRACT_HINT, 11, 'rgba(255, 255, 255, 0.7)', state.width * 0.92)
                // #3502 — the AUTO/RANGE selector, drawn here for the same
                // reason: the rule-6 audit owns attract.js, this is chrome.
                // #3565 — the bank is two dials side by side: GAME (←/→) and
                // RANGE (↑/↓), each on its own net-dash rail. Two columns fit
                // the phone cabinet; the PRESS prompt keeps its line below.
                // #4744-art — the bank holds clear air around the PRESS prompt
                // (the rail ran 12 px above it and grazed the glyph tops at phone
                // height): labels/values/rails moved up as one block, the PRESS
                // line (attract.js, rule-6 audited) stays put.
                // #8447-art — the bank's labels and dials are set in the
                // machine's type too; each column gets its own half of the
                // tube as fit budget so neither dial clips the other.
                drawBlockLine(ctx, state.width * 0.28, state.height * 0.452 - 11, 'SELECT GAME', 11, 'rgba(255, 255, 255, 0.6)', state.width * 0.44)
                drawBlockLine(ctx, state.width * 0.72, state.height * 0.452 - 11, 'SELECT RANGE', 11, 'rgba(255, 255, 255, 0.6)', state.width * 0.44)
                drawBlockLine(ctx, state.width * 0.28, state.height * 0.49 - 14, `< ${DIFFS[diff]} >`, 14, '#ffd23f', state.width * 0.44)
                drawBlockLine(ctx, state.width * 0.72, state.height * 0.49 - 14, `< ${RANGES[rangeIdx]} >`, 14, '#ffd23f', state.width * 0.44)
                ctx.save()
                ctx.setLineDash([3, 4])
                ctx.strokeStyle = 'rgba(255, 210, 63, 0.4)'
                for (const rx of [state.width * 0.28, state.width * 0.72]) {
                    ctx.beginPath()
                    ctx.moveTo(rx - 40, state.height * 0.507)
                    ctx.lineTo(rx + 40, state.height * 0.507)
                    ctx.stroke()
                }
                ctx.restore()
            } else {
                // #3536 — the machine's seven-segment face: scores as block
                // numerals, kept on screen through the quit card like the
                // table kept showing them. #5603 — the machine's scoreboard
                // was a BAND, not a footnote: digits scale with the table
                // (12% of its height, 40px floor) so the score reads at a
                // glance like the 1972 video circuit's, on any cabinet width.
                const scoreH = Math.max(40, Math.round(state.height * 0.12))
                // #7326 — the machine's band: ONE centered pair of faces at the
                // top of the tube (the 1972 circuit's placement), not two quarter
                // footnotes. Face and size unchanged (#3536/#5603); only the
                // placement is the machine's. Pure draw call: no sim, seed or
                // geometry change.
                const band = scorePairCx(state.left.score, state.right.score, scoreH, state.width)
                // #9440-art — the score band blooms too: one faint
                // luminance-only halo per face (the ball's glow language), so
                // the digits read as phosphor on the tube, not painted-on type.
                const bloomAt = (cx, cy, r, a) => {
                    const g = ctx.createRadialGradient(cx, cy, r * 0.2, cx, cy, r)
                    g.addColorStop(0, `rgba(255, 255, 255, ${a})`)
                    g.addColorStop(1, 'rgba(255, 255, 255, 0)')
                    ctx.fillStyle = g
                    ctx.fillRect(cx - r, cy - r, r * 2, r * 2)
                }
                bloomAt(band.left, 12 + scoreH / 2, scoreH * 1.1, 0.09)
                bloomAt(band.right, 12 + scoreH / 2, scoreH * 1.1, 0.09)
                drawBlockScore(ctx, band.left, 12, state.left.score, scoreH, 'rgba(255, 255, 255, 0.85)')
                drawBlockScore(ctx, band.right, 12, state.right.score, scoreH, 'rgba(255, 255, 255, 0.85)')
                // #3576 — the target, on the table for the whole match (not only on the
                // over card): a small label + the block-face digit, under the band
                // (the center belongs to the machine's pair), top-center of the field.
                // The 1972 table had none of this chrome; this is QA honesty
                // — the chip is the contract the match played, never a sixth seat.
                if (state.range !== null && (!state.over || flashTicks > 0)) {
                    // #8447-art — the chip's label is machine type; the digit
                    // below was already block face (#3576), now they match.
                    drawBlockLine(ctx, state.width / 2, 12 + scoreH + 4, 'FIRST TO', 10, 'rgba(255, 210, 63, 0.55)', state.width * 0.5)
                    drawBlockScore(ctx, state.width / 2, 12 + scoreH + 18, state.range, 22, '#ffd23f')
                }
                // #3576 — the cap beat: the conceded edge blinks net-dash, one blink
                // before the card lands (the win sting rings the same frame; the card
                // is not drawn until flashTicks hits 0).
                if (flashTicks > 0 && Math.floor(flashTicks / 6) % 2 === 0) {
                    ctx.save()
                    ctx.setLineDash([10, 15])
                    ctx.lineWidth = 3
                    ctx.strokeStyle = '#ffd23f'
                    const fx = flashSide === 'right' ? state.width - 4 : 4
                    ctx.beginPath()
                    ctx.moveTo(fx, 0)
                    ctx.lineTo(fx, state.height)
                    ctx.stroke()
                    ctx.restore()
                }
                if (state.diff === 'TWO') {
                    // #3502 — the second seat needs to know its keys.
                    // #8447-art — in the machine's type (the em-dash and colon
                    // are its own glyphs now, not the browser's).
                    drawBlockLine(ctx, state.width / 2, state.height * 0.92 - 10, '2P — LEFT: ARROWS   RIGHT: W/S', 10, 'rgba(255, 255, 255, 0.35)', state.width * 0.92)
                }
                // #3536 — the serve-flash: a net-dash ring rides the ball while
                // the point is fresh. The #3532 paddle-hold reads as intent,
                // not a frozen game: the table waits with you, then serves.
                if (serveFlash > 0 && !state.over) {
                    ctx.save()
                    ctx.globalAlpha = Math.min(1, serveFlash / 30)
                    ctx.setLineDash([4, 6])
                    ctx.lineWidth = 3
                    ctx.strokeStyle = '#ffffff'
                    ctx.beginPath()
                    ctx.arc(state.ball.x + BALL_SIZE / 2, state.ball.y + BALL_SIZE / 2, 20, 0, Math.PI * 2)
                    ctx.stroke()
                    ctx.restore()
                }
                if (state.over && flashTicks <= 0) {
                    // #3506 — the quit card never lies: 2P reports the TRUE
                    // winner (or a tie), solo reports YOU WIN / YOU LOSE / TIED.
                    // #3536 — the card becomes cabinet: solid panel, net-dash
                    // border (the table's own motif), final score in the same
                    // block numerals; only the restart prompt blinks now.
                    const cw = Math.min(state.width * 0.88, 330)
                    const chh = 158
                    const cx = (state.width - cw) / 2
                    const cy = (state.height - chh) / 2
                    ctx.fillStyle = 'rgba(0, 0, 0, 0.88)'
                    ctx.fillRect(cx, cy, cw, chh)
                    ctx.save()
                    ctx.setLineDash([10, 15])
                    ctx.lineWidth = 2
                    ctx.strokeStyle = 'rgba(255, 255, 255, 0.75)'
                    ctx.strokeRect(cx + 4, cy + 4, cw - 8, chh - 8)
                    ctx.restore()
                    // #8447-art — the card is cabinet through and through: its
                    // headline, verdict and prompts are set in the machine's
                    // type, the same blocks as the score faces they frame.
                    drawBlockLine(ctx, state.width / 2, cy + 12, 'MATCH OVER', 14, 'rgba(255, 255, 255, 0.9)', cw - 24)
                    const leftWins = state.left.score > state.right.score
                    const rightWins = state.right.score > state.left.score
                    const result = state.diff === 'TWO'
                        ? (leftWins ? 'PLAYER ONE WINS' : rightWins ? 'PLAYER TWO WINS' : 'MATCH TIED')
                        : (leftWins ? 'YOU WIN' : rightWins ? 'YOU LOSE' : 'MATCH TIED')
                    drawBlockLine(ctx, state.width / 2, cy + 35, result, 13, '#ffd23f', cw - 24)
                    drawBlockScore(ctx, state.width / 2 - cw * 0.16, cy + 62, state.left.score, 42, 'rgba(255, 255, 255, 0.85)')
                    drawBlockScore(ctx, state.width / 2 + cw * 0.16, cy + 62, state.right.score, 42, 'rgba(255, 255, 255, 0.85)')
                    ctx.fillRect(state.width / 2 - 8, cy + 84, 16, 4) // the net between the scores
                    // #3565 — a capped match names its contract: this terminal
                    // was the target you set, not a quit.
                    if (state.range !== null) {
                        drawBlockLine(ctx, state.width / 2, cy + 110, `FIRST TO ${state.range}`, 10, 'rgba(255, 255, 255, 0.5)', cw - 24)
                    }
                    if (Math.floor(tickN / 30) % 2 === 0) {
                        drawBlockLine(ctx, state.width / 2, cy + chh - 25, 'PRESS ANY KEY TO PLAY AGAIN', 11, '#ffffff', cw - 24)
                    }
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

        // QA contract (#377): deterministic reset/tick/state so bots and
        // replays drive this table like every other title.
        exposeGame({
            id: 'pong',
            buttons: ['up', 'down'],
            reset: (s) => {
                seed = s >>> 0
                state.rand = seedRng(seed)
                state.left.score = 0
                state.right.score = 0
                state.over = false
                hitN = 0
                flashTicks = 0
                flashSide = null
                sfxLog.length = 0 // #3536 — the audio-spy leg reads one clean match per reset
                release(false)
                isAttractMode = false
                setScreen('play')
                keys.ArrowUp = keys.ArrowDown = false
                state.servePending = true
                serveFlash = 36
                if (state.width > 0) resetBall()
            },
            tick: (pad) => {
                if (state.over) {
                    tickN += 1
                    if (flashTicks > 0) {
                        flashTicks--
                        if (flashTicks === 0) setScreen('over')
                    }
                    return
                }
                keys.ArrowUp = !!pad.up
                keys.ArrowDown = !!pad.down
                update()
            },
            state: () => ({
                tick: tickN,
                score: state.left.score,
                done: state.over,
                seed: seed,
                opp: state.right.score,
                ballX: Math.round(state.ball.x),
                ballY: Math.round(state.ball.y),
                diff: DIFFS[diff],
                range: String(RANGES[rangeIdx]), // #3565 — the target in force ('FREE' = none)
            }),
            canvas: () => canvas,
            // snapshot/restore omitted: the seeded rand closure cannot JSON
            // round-trip (#391 — optional half of the contract).
        })

        // #1637 b24 — DEV probes: seat state + the shared blip log, and a
        // rally probe the watchcheck pilot advances against.
        if (import.meta.env.DEV) {
            window.__pongTest = {
                watching: () => state.watching,
                watchSfx: watchSfxLog,
                start: startRun,
                probe: () => ({
                    tick: tickN,
                    hits: hitN,
                    score: state.left.score,
                    opp: state.right.score,
                    ballX: Math.round(state.ball.x),
                    ballY: Math.round(state.ball.y),
                    leftY: Math.round(state.left.y),
                    rightY: Math.round(state.right.y),
                    dl: Math.round(Math.abs(state.left.y + PADDLE_HEIGHT / 2 - (state.ball.y + 4))),
                    // #12378 — the horizontal speed is the fast phase's own tell
                    // (the comet leg catches |dx| > 30 from the probe, not from
                    // two polls straddling a teleport).
                    dx: Math.round(state.ball.dx),
                    diff: DIFFS[diff],
                    range: String(RANGES[rangeIdx]), // #3565 — the attract pick in force
                    // #3529 — the touch-quit leg needs the UI screen without
                    // a keyboard: attract / play / over, mirrored from the
                    // effect-local flags (no stale useState in this closure).
                    screen: isAttractMode ? 'attract' : (state.over && flashTicks <= 0 ? 'over' : 'play'),
                    // #3576 — the cap beat, observable for pongdrive's leg 9
                    flashTicks,
                    flashSide,
                }),
                // #3536 — the sound sequence + serve state, for pongdrive's
                // audio-spy leg (what the player hears, in order).
                sfx: () => sfxLog.slice(-240),
                // #5471-art — the strike answer, for pongcheck's impact leg:
                // the two face-light windows and the live spark count.
                strike: () => ({ l: strikeL, r: strikeR, sparks: sparks.length }),
                servePending: () => state.servePending === true,
                serveFlash: () => serveFlash,
                setDiff: (n) => { diff = ((n % DIFFS.length) + DIFFS.length) % DIFFS.length; state.diff = DIFFS[diff] },
                // #3565 — the second dial, mirrored for the harness.
                setRange: (n) => { rangeIdx = ((n % RANGES.length) + RANGES.length) % RANGES.length; state.range = rangeVal() },
            }
        }

        // production report carries the seed (#1473)
        exposeFeedbackState(() => ({
            tick: tickN, score: state.left.score, done: state.over, seed: seed, opp: state.right.score, diff: DIFFS[diff], range: String(RANGES[rangeIdx]),
        }))

        return () => {
            window.removeEventListener('keydown', handleKeyDown)
            window.removeEventListener('keyup', handleKeyUp)
            window.removeEventListener('resize', resize)
            canvas.removeEventListener('pointerdown', handleCanvasTap)
            cancelAnimationFrame(animationFrameId)
            unexposeGame()
            unexposeFeedbackState()
            if (import.meta.env.DEV) delete window.__pongTest
        }
    }, [])

    return (
        <div className="fixed inset-0 bg-black flex items-center justify-center p-4">
            <div ref={containerRef} className="relative border-2 border-neutral-800 rounded-lg overflow-hidden shadow-2xl shadow-neutral-900 bg-black" style={{ width: 'min(100%, 600px, calc((100dvh - 2rem) * 0.75))', aspectRatio: '3 / 4' }}>
                <canvas ref={canvasRef} className="block w-full h-full" />
                {/* #4441-art — the era glass: scanlines over the whole screen.
                    Pong was a tube, so every frame is emitted through glass —
                    a 1972 table never sat pixel-still. Pure dressing (the #4419
                    law: pointer-events-none, the canvas itself is untouched),
                    no geometry, physics or seed change. The roll is motion-safe:
                    reduced-motion players keep the static glass. */}
                <div
                    className="absolute inset-0 pointer-events-none motion-safe:animate-[z-crt-roll_4s_linear_infinite]"
                    style={{
                        background: 'repeating-linear-gradient(0deg, rgba(0,0,0,0.32) 0px, rgba(0,0,0,0.32) 1px, transparent 1px, transparent 3px)',
                    }}
                />
                {paused && <PauseOverlay game={GAMES.find(g => g.label === 'PONG')} onResume={handleResume} />}
                {/* #10348-art — the declared bar forbids hues the phosphor field
                    never shows, so the watch chrome rides in cabinet dress. */}
                {watching && screen !== 'attract' && <WatchToast className="absolute z-50" style={{ top: 'calc(11rem + var(--sat, 0px))' }} tone="phosphor" />}
                {/* #6117 — pill repositioned 4.75rem → 7.5rem (clears the score band) */}
                {screen === 'play' && !paused && (
                    <div className="absolute z-50 pointer-events-auto" style={{ top: 'calc(7.5rem + var(--sat, 0px))', right: 'calc(0.75rem + var(--sar, 0px))' }}>
                        <WatchButton on={watching} disabled={false} tone="phosphor" />
                    </div>
                )}
                {/* #1656 — the forgotten-how-to-play tap: start AND watch, one button. */}
                {screen === 'attract' && (
                    <div className="absolute inset-x-0 z-[70] flex justify-center pointer-events-none" style={{ bottom: '24%' }}>
                        <AttractWatchButton tone="phosphor" />
                    </div>
                )}
                {screen === 'attract' && (
                    <button
                        type="button"
                        className="pong-pick-zone"
                        aria-label="Tap to cycle the game pick"
                        title="Tap to cycle the game pick"
                        onPointerDown={(e) => {
                            // #3506 — the pick dial answers a tap like a
                            // LEFT/RIGHT press; the label itself stays visible
                            // under the transparent band (the canvas draws it).
                            // #3584 — the band is the label's COLUMN, not half
                            // the table: any tap in the centre column must still
                            // reach the canvas and start the match (#430 law).
                            e.preventDefault()
                            e.stopPropagation()
                            cyclePickRef.current(1)
                        }}
                        style={{ position: 'absolute', top: '43%', height: '9.5%', left: '4%', width: '42%', zIndex: 60, background: 'transparent', border: 0, cursor: 'pointer', padding: 0 }}
                    />
                )}
                {screen === 'attract' && (
                    <button
                        type="button"
                        className="pong-range-zone"
                        aria-label="Tap to cycle the score target"
                        title="Tap to cycle the score target (RANGE)"
                        onPointerDown={(e) => {
                            // #3565 — the second dial: a tap on the RANGE label
                            // rides the same cycle as UP/DOWN. #3584 — the two
                            // dials are columns under their labels (4–46% and
                            // 54–96%); before, the halves met at x=50% and the
                            // centre tap died on this button's stopPropagation —
                            // the switch bank may never cover the field centre.
                            e.preventDefault()
                            e.stopPropagation()
                            cycleRangeRef.current(1)
                        }}
                        style={{ position: 'absolute', top: '43%', height: '9.5%', left: '54%', width: '42%', zIndex: 60, background: 'transparent', border: 0, cursor: 'pointer', padding: 0 }}
                    />
                )}
            </div>
            {/* #3529 — the touch quit path: a QUIT chip on the #2324
                thirdAction rail (beside the pad, its own pointer), present
                ONLY while a match is alive (never on attract or over, never
                behind the pause card). Its Escape press lands on the existing
                play-to-quit terminal (#1473): the honest MATCH OVER card,
                then any tap restarts. sim.js untouched — zero physics.
                #13105-art — tone="phosphor": the chip wears the tube's own
                chrome (black glass, the #ffd23f accent while held) instead of
                sky — the declared bar allows no hue the phosphor field never
                shows (the same opt-in the WATCH pill took in #10348). */}
            <VirtualControls
                visible={screen === 'play' && !paused}
                tone="phosphor"
                thirdAction={screen === 'play' && !paused ? { label: 'QUIT', code: 'Escape' } : null}
            />
        </div>
    )
}

export default PongGame
