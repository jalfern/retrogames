import React, { useEffect, useRef } from 'react'
import { audioController } from '../../utils/AudioController'
import PauseOverlay from '../../components/PauseOverlay'
import VirtualControls from '../../components/VirtualControls'
import WatchButton, { WatchToast, AttractWatchButton } from '../../components/WatchButton'
import { isWatchKey, isTakeoverKey, playWatchStart, playWatchStop, watchSfxLog, WATCH_ATTRACT_HINT } from '../../utils/watch'
import { mountDbg, unmountDbg } from '../../utils/DebugKit'
import { GAMES } from '../../config/games'
import { exposeGame, unexposeGame, exposeFeedbackState, unexposeFeedbackState, seedFromQuery, contractHoldsLoop } from '../../utils/gameContract'
import { fitStage } from '../../utils/fitCanvas'
import { SHIP_HULL, START_LIVES, makeRun, tickAsteroids, rebuildBoard, stateHash, saucerTell, SAUCER_TELL_PITCH, SAUCER_SCORE } from './sim.js'
import { drawStrokeText, measureStrokeText } from './strokefont'
import { attractFrame, DIM, copyBlock } from './attract.js'

// ASTEROIDS (#1473 batch 16) — the Feb port had no score, no lives and no
// terminal: the ship could not die and the field never refilled. Restored to
// the 1979 arcade law: 20/50/100 per rock size, 3 lives + one bonus life every
// 10,000, respawn grace, wave regen, GAME OVER with restart from any key,
// click or tap — and every die (shape, velocity, position) on one seeded
// stream honoring ?seed=N.
//
// #1637 batch 26 — the whole rule set lives in sim.js (tickAsteroids), and Y
// seats the proven crossing-hunter: watchStep replays the game's own physics
// per tick, so what you watch IS what asteroidscheck certifies. Any other key,
// pad push or tap takes over; watch never lingers past a new run.
const AsteroidsGame = () => {
    const canvasRef = useRef(null)
    const containerRef = useRef(null)
    const [paused, setPaused] = React.useState(false)
    const pausedRef = useRef(false)
    // The React mirrors of gs.watching / gs.attract — the sim flag is truth,
    // chrome (pill, toast, attract ▶ WATCH) reads the mirror.
    const [watching, setWatching] = React.useState(false)
    const [attractUi, setAttractUi] = React.useState(true)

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

        // #1473 run state: one seeded stream; the world (ship, rocks, bullets,
        // score/lives/wave, terminal) is gs from sim.js. Respawn: dark for
        // RESPAWN_DELAY ticks, then a blinking INVULN_TICKS grace.
        let seed = Math.floor(Math.random() * 1000000)
        let gs = makeRun(seed, { attract: true })

        // Input Handling
        const keys = {
            ArrowUp: false,
            ArrowLeft: false,
            ArrowRight: false,
            Space: false,
            ShiftLeft: false // #2001 hyperspace — the panic button
        }
        // A Shift press shorter than one frame must still jump: latch the
        // edge and let the loop consume it (held sampling alone loses taps).
        let hyperLatch = false

        // #9496 — HIGH SCORE: the cabinet keeps the machine's best across
        // runs. House pattern `arcade.<slug>.top` (ArmorOptional/BigLoop/…).
        // Draw-side only: never a sim field, never the dice stream.
        let topScore = 0
        try { topScore = Number(localStorage.getItem('arcade.asteroids.top') || 0) || 0 } catch { /* private mode */ }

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

        // Fresh run: seed regenerated (?seed=N wins), whole board rebuilt.
        const startRun = () => {
            seed = seedFromQuery(window.location.search) ?? Math.floor(Math.random() * 1000000)
            gs = makeRun(seed, { width: gs.width, height: gs.height })
            keys.ArrowLeft = keys.ArrowRight = keys.ArrowUp = keys.Space = keys.ShiftLeft = false
            setAttractUi(false)
            gs.watching = false // watch never lingers — a new run starts in your hands
            setWatching(false)
        }

        let initialized = false
        const resize = () => {
            if (containerRef.current && canvas) {
                // #3460 — the stage fits the viewport, not just the width cap:
                // `w-full max-w-[600px] aspect-[3/4]` grew to 600×800 on short
                // landscape windows and the flex-centered spill clipped the
                // SCORE/WAVE/lives row off-screen. fitStage caps width by height
                // too (the p-4 shell leaves −32px); portrait phones answer the
                // same as before, so the touch laws are untouched.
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
                gs.width = width
                gs.height = height
                if (!initialized && width > 0 && height > 0) {
                    rebuildBoard(gs) // first real dims: field + ship on them
                    initialized = true
                }
            }
        }
        window.addEventListener('resize', resize)
        resize()

        const overStarts = () => gs.over || gs.attract

        const handleKeyDown = (e) => {
            if (e.key === '?' || (e.shiftKey && e.key === '/')) {
                const newState = !pausedRef.current
                pausedRef.current = newState
                setPaused(newState)
                return
            }
            if (pausedRef.current) return

            // WATCH (b24 law): Y toggles the hunter. On attract/game over it
            // starts a fresh run AND seats — the plan runs from tick 0.
            if (isWatchKey(e)) {
                if (gs.attract || gs.over) { startRun(); seat(); return }
                if (gs.watching) release(); else seat()
                return
            }

            if (overStarts()) { startRun(); return }
            if (Object.prototype.hasOwnProperty.call(keys, e.code)) {
                if (gs.watching && isTakeoverKey(e)) release()
                keys[e.code] = true
                if (e.code === 'ShiftLeft' && !gs.attract && !gs.over && !gs.watching) hyperLatch = true
            }
        }
        const handleKeyUp = (e) => {
            if (Object.prototype.hasOwnProperty.call(keys, e.code)) {
                keys[e.code] = false
            }
        }
        // Phones: any tap starts or restarts the run; a tap DURING a watched
        // run is a takeover (the contract).
        const handleCanvasTap = () => {
            if (pausedRef.current) return
            if (overStarts()) startRun()
            else if (gs.watching) release()
        }
        window.addEventListener('keydown', handleKeyDown)
        window.addEventListener('keyup', handleKeyUp)
        canvas.addEventListener('pointerdown', handleCanvasTap)

        // ------------------------------------------------------------------
        // EVENTS — tickAsteroids stamps these; the shell keeps all sound so the
        // sim stays pure enough for Node to replay it.
        // ------------------------------------------------------------------
        // #2001 sound ladder — the machine's heartbeat: a two-tone bass thrum
        // whose tempo climbs as the field thins (danger = fewer rocks), and
        // the per-size hover throb of the saucers on screen (#9496). Silent on
        // attract and at the terminal.
        let heartTick = 0
        const kiteLog = [] // #3706 — DEV witness of saucer bounties the pilot banks live
        let heartHi = false
        // #9496 gap 3 — per-saucer throb state, keyed by saucer object identity
        // (shell-side only; the sim never sees it). { next: tick of the next
        // throb, hi: which tone of the pair comes next }.
        const throbAt = new Map()
        // #2001 look polish — explosion blooms. The sim stamps a flash per kill
        // (radius scales with what died); the shell decays them on sim ticks so a
        // paused or contract-held board never melts its own juice.
        const flashes = []
        // #3730 bounty digit popups — the digits the cabinet paid, drifting
        // up like the blooms and fading, sized by the bounty (big = 13, small = 17).
        const bounties = []
        // e″ (#6189) — ART.md bar 5 impact answer: a screen-shake envelope and
        // hull debris for the death; #12425 grew the debris into vector
        // shrapnel — every explosion (ship, rock, saucer) throws spinning line
        // fragments. Both live draw-side and decay on sim ticks
        // (the blooms' own contract), so a paused or contract-held board never
        // melts its own juice, and no sim field, dice or seed moves.
        let shake = 0
        const debris = []
        // e″ (#6189) — the house law (asteroidscheck: "no die leaves the
        // stream") counts every Math.random in this file, so the debris jitter
        // rides a draw-side lcg of its own, keyed off the run seed + death tick:
        // deterministic per death, never touching the sim's stream.
        const debrisRng = (tickN) => {
            let s = ((gs.seed ^ (tickN * 2654435761)) >>> 0) || 1
            return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296 }
        }
        const applyEvents = (ev) => {
            for (const f of flashes) f.life -= 0.055
            flashes.splice(0, flashes.length, ...flashes.filter(f => f.life > 0))
            for (const b of bounties) { b.life -= 0.05; b.y -= 0.55 }
            bounties.splice(0, bounties.length, ...bounties.filter(b => b.life > 0))
            for (const d of debris) { d.x += d.vx; d.y += d.vy; d.ang += d.spin; d.vx *= 0.985; d.vy *= 0.985; d.life -= 0.03 }
            debris.splice(0, debris.length, ...debris.filter(d => d.life > 0))
            shake *= 0.86
            if (shake < 0.05) shake = 0
            for (const f of ev.flash) flashes.push({ x: f.x, y: f.y, r: f.r, life: 1 })
            // #12425 — vector shrapnel: every explosion throws short line
            // fragments flung outward and spinning — the cabinet's death read
            // (#12331 scout: four distinct patterns in ROM, one re-used by
            // Battlezone). Four reads by what died: the ship's two-ring hull
            // breakup (the machine's signature), the large rock's long
            // starburst, the small rock's fast confetti, and the saucer's rim
            // burst — most fragments ride the disc's plane, every one spins
            // the disc's way. Draw-side only: one lcg per tick keyed off the
            // run seed (the debris law below), no sim field, dice or seed moves.
            const jr = debrisRng(gs.tickN)
            for (const f of ev.flash) {
                if (f.kind === 'ship') {
                    // The signature breakup: an inner ring of fast short shards
                    // and an outer ring of slow long hull strokes, counter-phased.
                    for (let ring = 0; ring < 2; ring++) {
                        const n = ring === 0 ? 5 : 7
                        for (let i = 0; i < n; i++) {
                            const ang = (i / n) * Math.PI * 2 + ring * 0.45 + jr() * 0.35
                            const sp = ring === 0 ? 2.1 + jr() * 1.5 : 1.0 + jr() * 1.1
                            debris.push({
                                x: f.x, y: f.y,
                                vx: Math.cos(ang) * sp, vy: Math.sin(ang) * sp,
                                ang: jr() * Math.PI, spin: (jr() - 0.5) * (ring === 0 ? 0.44 : 0.22),
                                len: ring === 0 ? 4 + jr() * 4 : 7 + jr() * 7,
                                life: 1,
                            })
                        }
                    }
                } else if (f.kind === 'saucer') {
                    // The rim burst: the disc comes apart along its plane —
                    // most fragments ride the rim line, a couple kick vertical.
                    const n = f.r >= 30 ? 8 : 6
                    const spinDir = jr() < 0.5 ? 1 : -1
                    for (let i = 0; i < n; i++) {
                        const rim = i % 3 !== 2
                        const ang = rim
                            ? (i % 2 === 0 ? 0 : Math.PI) + (jr() - 0.5) * 1.0
                            : (jr() < 0.5 ? Math.PI / 2 : -Math.PI / 2) + (jr() - 0.5) * 0.6
                        const sp = 1.5 + jr() * 1.4
                        debris.push({
                            x: f.x, y: f.y,
                            vx: Math.cos(ang) * sp, vy: Math.sin(ang) * sp,
                            ang: jr() * Math.PI, spin: spinDir * (0.2 + jr() * 0.22),
                            len: 5 + jr() * 5, life: 1,
                        })
                    }
                } else {
                    // The rock starburst: radial, count and length scale with
                    // the rock (r = size * 1.5 → 60 / 30 / 15). Large = long
                    // slow strokes, small = short fast confetti.
                    const tier = f.r >= 45 ? 2 : f.r >= 22 ? 1 : 0
                    const n = [4, 6, 9][tier]
                    for (let i = 0; i < n; i++) {
                        const ang = (i / n) * Math.PI * 2 + jr() * 0.6
                        const spd = [2.3, 1.8, 1.3][tier] + jr() * 1.4
                        debris.push({
                            x: f.x, y: f.y,
                            vx: Math.cos(ang) * spd, vy: Math.sin(ang) * spd,
                            ang: jr() * Math.PI, spin: (jr() - 0.5) * 0.38,
                            len: [3 + jr() * 3, 5 + jr() * 5, 8 + jr() * 8][tier],
                            life: 1,
                        })
                    }
                }
            }
            if (ev.shot) audioController.playSweep(900 - ev.pitch * 250, 260, 0.09, 'sawtooth', 0.1)
            if (ev.smashed) { audioController.playNoise(0.1, 0.1); shake = Math.max(shake, 2.2) }
            if (ev.died) {
                audioController.playNoise(0.4, 0.4)
                // e″ (#6189) — the whole field takes the hit, the cabinet's
                // answer to a ship that used to simply vanish. #12425 — the
                // hull breakup itself is the shrapnel loop's ship pattern: the
                // death flash carries kind 'ship', so the two-ring fragments
                // fly from the shrapnel loop, not from here.
                shake = Math.max(shake, 8.5)
            }
            if (ev.wave) audioController.playSweep(300, 900, 0.5, 'sine')
            if (ev.saucerSpawn) audioController.playSweep(180, 640, 0.45, 'square', 0.06)
            if (ev.saucerShot) audioController.playTone(SAUCER_TELL_PITCH.base + ev.saucerShot.m * SAUCER_TELL_PITCH.climb, 0.05, 'square', 0.07) // #3568: the higher it zips, the deadlier it has become
            if (ev.hyper) { // #2001 — vanish down, rematerialise up
                audioController.playSweep(1400, 120, 0.12, 'square', 0.08)
                audioController.playSweep(120, 1400, 0.18, 'sine', 0.08)
            }
            if (ev.saucerKilled || ev.saucerCrashed) {
                // #12366 — the shared field: a saucer that meets a rock dies on
                // it. The boom and the shake are the field's; the bounty is the
                // gun's — a crashed saucer pays nobody, so no digits and no
                // kiteLog entry (the seat's ledger banks what the gun earned).
                const size = ev.saucerKilled || ev.saucerCrashed
                if (ev.saucerKilled) kiteLog.push(size) // #3706 DEV witness: the seat's banked bounties, for asteroidsdrive
                shake = Math.max(shake, 3.5) // e″ (#6189) — the drum takes the hit too
                audioController.playNoise(0.3, 0.3)
                audioController.playSweep(size === 'small' ? 700 : 400, 120, 0.25, 'square', 0.12)
                if (ev.saucerKilled) {
                    // #3730 — the bounty pays visibly: the digits at the kill point,
                    // and a ping layered on the boom at the saucer's own warble pitch.
                    const bounty = SAUCER_SCORE[size]
                    const bloom = ev.flash.find(f => f.kind === 'saucer') || { x: gs.ship.x, y: gs.ship.y }
                    bounties.push({ x: bloom.x, y: bloom.y - 6, text: `+${bounty}`, life: 1, size: bounty >= 1000 ? 17 : 13 })
                    audioController.playTone(size === 'small' ? 560 : 470, size === 'small' ? 0.15 : 0.09, 'square', size === 'small' ? 0.16 : 0.1) // the two-tone hover warble, layered on the sweep
                }
            }
            if (!gs.attract && !gs.over) {
                heartTick++
                const beat = Math.max(22, 14 + gs.asteroids.length * 14)
                if (heartTick >= beat) {
                    heartTick = 0
                    audioController.playTone(heartHi ? 55 : 74, 0.09, 'sine', 0.25)
                    heartHi = !heartHi
                }
            } else {
                heartTick = 0
                heartHi = false
            }
            // #9496 gap 3 — the throb tells sizes apart, the cabinet's law: slow
            // and low for the 200-point sprayer, fast and high for the 1000-point
            // pinpoint shooter — how a player names the threat by ear. A Map keyed
            // by saucer identity (shell-side only — the sim never sees it),
            // pruned as saucers leave the field, so two alarms throb
            // independently; s.phase decorrelates the first alternation — no die
            // leaves the stream.
            if (throbAt.size > 0) {
                const alive = new Set(gs.saucers)
                for (const s of throbAt.keys()) if (!alive.has(s)) throbAt.delete(s)
            }
            for (const s of gs.saucers) {
                let t = throbAt.get(s)
                if (t === undefined) { t = { next: gs.tickN, hi: s.phase >= Math.PI }; throbAt.set(s, t) }
                if (gs.tickN >= t.next) {
                    audioController.playTone(s.big ? (t.hi ? 392 : 330) : (t.hi ? 659 : 554), 0.045, 'square', 0.05)
                    t.hi = !t.hi
                    t.next = gs.tickN + (s.big ? 12 : 6)
                }
            }
            // #9496 — the terminal banks the high score (house pattern). ev.over
            // is stamped every tick past the end, so the compare is the guard:
            // once banked, score > topScore is false. Attract never writes.
            if (ev.over && !gs.attract && gs.score > topScore) {
                topScore = gs.score
                try { localStorage.setItem('arcade.asteroids.top', String(topScore)) } catch { /* private mode */ }
            }
            if (ev.over && !gs.attract && gs.watching) release(false) // the run ends in your hands (silent)
        }

        const heldInput = () => ({
            left: keys.ArrowLeft,
            right: keys.ArrowRight,
            thrust: keys.ArrowUp,
            fire: keys.Space,
            hyper: keys.ShiftLeft,
        })

        let lastTime = 0
        let accumulator = 0
        const FIXED_DT = 1000 / 60
        const loop = (timestamp) => {
            if (!lastTime) lastTime = timestamp
            const frameTime = Math.min(timestamp - lastTime, 100)
            lastTime = timestamp
            if (!pausedRef.current) {
                // QA contract: while __game.step() drives the sim, the rAF loop
                // yields the clock so scripted ticks stay deterministic.
                if (!contractHoldsLoop()) {
                    accumulator += frameTime
                    while (accumulator >= FIXED_DT) {
                        // The watcher and the attract demo own the wheel; held
                        // keys only reach the tick when the human is driving.
                        const input = gs.attract || gs.watching ? null : heldInput()
                        if (input && hyperLatch) { input.hyper = true; hyperLatch = false }
                        else if (!input) hyperLatch = false // never bank a jump across watch/attract
                        applyEvents(tickAsteroids(gs, input))
                        accumulator -= FIXED_DT
                    }
                }
                draw()
            }
            animationFrameId = requestAnimationFrame(loop)
        }
        animationFrameId = requestAnimationFrame(loop)

        const draw = () => {
            // Clear (Black)
            ctx.fillStyle = '#000000'
            ctx.fillRect(0, 0, gs.width, gs.height)

            // #4785 art pass — the cabinet's wireframe re-read in a cool
            // steel-blue ink, not raw white: one tint, two weights, so the
            // ship, rocks and saucers read as one family instead of three
            // different thin strokes. Draw-time only.
            const INK = '#cfe3ff'
            const INK_BRIGHT = '#eaf6ff'

            // #13297 — one rock stroke, shared by the world layer and the
            // attract's bright pass: the tumble, the vertices, the phosphor
            // burn (faint overplot under the core, #5612/#8632 doctrine).
            // `core` scales both strokes — 1 is play brightness, less is a
            // whisper. Draw-time only: no sim field, no dice, no hash.
            const strokeRock = (a, core = 1) => {
                ctx.save()
                ctx.translate(a.x, a.y)
                const tumble = a.size >= 30 ? 0.014 : a.size >= 20 ? 0.021 : 0.03
                ctx.rotate(gs.tickN * tumble + Math.atan2(a.vy, a.vx))
                ctx.beginPath()
                a.vertices.forEach((v, i) => {
                    if (i === 0) ctx.moveTo(v.x, v.y)
                    else ctx.lineTo(v.x, v.y)
                })
                ctx.closePath()
                const lw = a.size >= 30 ? 1.8 : a.size >= 20 ? 1.45 : 1.2
                ctx.strokeStyle = INK
                ctx.globalAlpha = 0.12 * core
                ctx.lineWidth = lw + 1.7
                ctx.stroke()
                ctx.globalAlpha = core
                ctx.lineWidth = lw
                ctx.stroke()
                ctx.restore()
            }

            // Depth bloom — e″ (#6775): the old "edge vignette" painted
            // rgba(0,0,0,0.42) over the #000000 clear, black on black: zero
            // pixels of difference, the stated depth cue was dead code. On a
            // vector cabinet depth reads the other way — the CRT's own
            // phosphor bloom: a faint cool centre lifting off true black at
            // the frame edge. Same ink family (#4785), draw-time only.
            const vg = ctx.createRadialGradient(gs.width / 2, gs.height / 2, 0, gs.width / 2, gs.height / 2, Math.max(gs.width, gs.height) * 0.7)
            vg.addColorStop(0, 'rgba(96,130,180,0.10)')
            vg.addColorStop(0.55, 'rgba(40,58,92,0.05)')
            vg.addColorStop(1, 'rgba(0,0,0,0)')
            ctx.fillStyle = vg
            ctx.fillRect(0, 0, gs.width, gs.height)

            // Starfield — deterministic per run seed (never sim state), so the
            // field reads as space, not flat black. e″ (#6775): the old 26-star
            // field sat at 1.6 px and alpha 0.22–0.40 — under the visible
            // threshold at play scale, so the sky read as flat black anyway.
            // Three size/brightness tiers inside the cool ink family, same LCG
            // discipline: stars stay draw-time only, no dice-stream change.
            // #10055 gap 1: the tiers existed but read as one faint alpha at
            // play scale — the twinkle swung only ±7% and every star pulsed on
            // one index-driven phase. Depth now lives in the twinkle itself: a
            // slow seeded phase per star with amplitude growing down the tiers,
            // so the near stars breathe and the far field stays steady. Same
            // LCG discipline: draw-time only, no dice-stream change, and
            // ?seed=N replays keep their positions.
            const starRng = (() => { let s = (gs.seed >>> 0) || 1; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296 } })()
            for (let i = 0; i < 80; i++) {
                const sx = starRng() * gs.width
                const sy = starRng() * gs.height
                const tier = starRng() // bright stars are the rare tier
                const ph = starRng() * Math.PI * 2 // off-phase twinkle per star
                const near = tier < 0.12
                const mid = !near && tier < 0.4
                const size = near ? 2.4 : mid ? 1.8 : 1.2
                const base = near ? 0.85 : mid ? 0.5 : 0.3
                const amp = near ? 0.3 : mid ? 0.16 : 0.05
                const tw = Math.sin(gs.tickN / 42 + ph) // a ~4.4 s breath at 60 fps
                const a = Math.min(0.95, base * (1 + amp * tw))
                ctx.fillStyle = `rgba(214,232,255,${a.toFixed(3)})`
                ctx.fillRect(sx, sy, size, size)
            }

            ctx.strokeStyle = INK
            ctx.lineWidth = 1.5
            // #8632 art pass — the beam doctrine re-tuned: a vector cabinet's
            // burn is a NARROW centre burn on a thin bright line with mitred
            // turns, not a wide tube. The old overplot (halo +3.2px at 0.22
            // over a 1.6-2.4px core) bled every corner into a rounded blob —
            // the frame read "neon sign" where the cabinet etched vectors.
            // Draw-time only: no sim field, no dice, no hash change.
            ctx.lineJoin = 'miter'
            ctx.lineMiterLimit = 8

            // e″ (#6189) — the world layer takes the shake; stars, vignette and
            // HUD are the cabinet behind the glass and stay still.
            ctx.save()
            ctx.translate(Math.sin(gs.tickN * 1.9) * shake, Math.cos(gs.tickN * 2.6) * shake * 0.7)

            // Draw Ship (hidden while dark; blinks through the respawn grace)
            const invulnBlink = gs.tickN < gs.invulnUntil && Math.floor(gs.tickN / 6) % 2 === 0
            if (gs.respawnAt < 0 && gs.tickN >= gs.hyperUntil && !invulnBlink) {
                // #4785 — inner fill + bright nose + flickering engine.
                // Engine glow rides the same thrust signal the sim already
                // fires (thruster particles live near the tail); no sim change.
                const tailX = gs.ship.x - Math.cos(gs.ship.angle) * 20
                const tailY = gs.ship.y - Math.sin(gs.ship.angle) * 20
                const thrusting = gs.particles.some(p => Math.abs(p.x - tailX) < 14 && Math.abs(p.y - tailY) < 14)
                ctx.save()
                ctx.translate(gs.ship.x, gs.ship.y)
                ctx.rotate(gs.ship.angle)
                // Flame (draw first, so the hull sits on top)
                if (thrusting) {
                    const flick = 0.55 + 0.35 * Math.sin(gs.tickN * 0.9) + (Math.floor(gs.tickN / 3) % 2) * 0.18
                    ctx.fillStyle = `rgba(255,190,90,${Math.min(0.95, flick)})`
                    ctx.beginPath()
                    ctx.moveTo(-9, -4.5)
                    ctx.lineTo(-9 - 11 - flick * 4, 0)
                    ctx.lineTo(-9, 4.5)
                    ctx.closePath()
                    ctx.fill()
                }
                ctx.beginPath()
                SHIP_HULL.forEach(([hx, hy], i) => {
                    if (i === 0) ctx.moveTo(hx, hy)
                    else ctx.lineTo(hx, hy)
                })
                ctx.closePath()
                // Phosphor halo (#5612) — overplot the hull first, then lay
                // fill + bright core on top: the beam's burn, not a drawn
                // line (same doctrine as the saucers, #3568). #8632: the burn
                // is narrowed to hug the core — a tube-wide halo rounded the
                // hull's mitred corners into a blob.
                ctx.strokeStyle = INK_BRIGHT
                ctx.globalAlpha = 0.14
                ctx.lineWidth = 3.2
                ctx.stroke()
                ctx.globalAlpha = 1
                ctx.fillStyle = 'rgba(150,205,255,0.14)'
                ctx.fill()
                ctx.strokeStyle = INK_BRIGHT
                ctx.lineWidth = 1.7
                ctx.stroke()
                // Cockpit hot-spot at the nose — a tiny white dot that
                // reads at a glance.
                ctx.fillStyle = '#ffffff'
                ctx.beginPath()
                ctx.arc(14, 0, 2.4, 0, Math.PI * 2)
                ctx.fill()
                ctx.restore()
            }

            // Draw Asteroids — tumble on their own draw-time angle (#4423).
            // Large rocks drift slow, small rocks zip; the phase rides the
            // rock's own velocity, so no two same-tier rocks trace the same
            // figure. The stroke itself lives in strokeRock (#13297) — the
            // attract's bright pass re-strikes the same geometry. Draw-time
            // only: no sim field, no dice, no hash change.
            gs.asteroids.forEach(a => strokeRock(a))

            // Draw Saucers — wire-frame hull + dome (docs/ART.md: the original
            // draws them as a stacked ellipse with a cap, lines only).
            gs.saucers.forEach(s => {
                const r = s.big ? 22 : 12
                // #3568 — the age tell. A rookie fires wide and draws once; as its
                // aim tightens the hull is re-struck in place (overplot — how the
                // real vector beam got brighter), so the veteran glows hotter.
                // The frame never dims below the shipped look.
                const m = saucerTell(s, gs.score)
                ctx.save()
                ctx.strokeStyle = INK
                ctx.lineWidth = 1.5 // #8632 — etched line, not tube (burn doctrine)
                ctx.translate(s.x, s.y)
                for (let pass = 0; pass < 3; pass++) {
                    if (pass === 1 && m <= 0) break
                    ctx.globalAlpha = pass === 0 ? 1 : pass === 1 ? m * 0.55 : m * 0.45
                    ctx.beginPath()
                    ctx.ellipse(0, 0, r, r * 0.42, 0, 0, Math.PI * 2)
                    ctx.stroke()
                    ctx.beginPath()
                    ctx.ellipse(0, -r * 0.12, r * 0.45, r * 0.4, 0, Math.PI, Math.PI * 2)
                    ctx.stroke()
                    ctx.beginPath()
                    ctx.moveTo(-r, 0)
                    ctx.lineTo(r, 0)
                    ctx.stroke()
                }
                ctx.globalAlpha = 1
                ctx.restore()
            })

            // Draw Bullets (#10045) — beam-burn streaks, not bare dots. The
            // cabinet's gun read as fire: every shot was a 3 px square on the
            // same ink as the stars, so the player's own tracers vanished into
            // the field and the saucer's gun wore no identity of its own. Each
            // bullet is now a short oriented streak on the house's two-stroke
            // law (the debris and hull overplot: wide faint halo, bright core),
            // aligned to its velocity. Hostile fire wears the palette's own
            // warm for the alien gun (particles/bounties' 255,220,150) — the
            // cool ink stays the player's. Draw-time only: the sim's bullets,
            // dice and law are untouched.
            // #11111 play-scale legibility: at 640x720 the 5 px / 1.3 px
            // streak fell under the visible threshold a few ticks after the
            // muzzle — the player's own fire, the element they must track,
            // read as a faint speck. The cabinet's dash was a BRIGHT short
            // line: the streak grows to 8 px along the velocity with a 1.8 px
            // core and a 0.22 halo — length and burn, never a wide tube
            // (#8632 doctrine holds). Draw-time only.
            gs.bullets.forEach(b => {
                const sp = Math.hypot(b.vx, b.vy) || 1
                ctx.save()
                ctx.translate(b.x, b.y)
                ctx.rotate(Math.atan2(b.vy / sp, b.vx / sp))
                ctx.beginPath()
                ctx.moveTo(-4, 0)
                ctx.lineTo(4, 0)
                ctx.strokeStyle = b.hostile ? 'rgba(255,220,150,0.22)' : 'rgba(207,227,255,0.22)'
                ctx.lineWidth = 3
                ctx.stroke()
                ctx.strokeStyle = b.hostile ? 'rgba(255,220,150,0.95)' : INK_BRIGHT
                ctx.lineWidth = 1.8
                ctx.stroke()
                ctx.restore()
            })

            // Draw Particles
            gs.particles.forEach(p => {
                ctx.globalAlpha = p.life
                ctx.fillStyle = 'rgba(255,220,150,0.9)'
                ctx.fillRect(p.x, p.y, 2, 2)
                ctx.globalAlpha = 1.0
            })

            // Explosion blooms (#2001) — a faint ring at every kill, expanding
            // and fading over ~11 ticks, sized by what died.
            for (const f of flashes) {
                ctx.globalAlpha = f.life * 0.45
                ctx.beginPath()
                ctx.arc(f.x, f.y, f.r * (1 + (1 - f.life)), 0, Math.PI * 2)
                ctx.stroke()
                ctx.globalAlpha = 1.0
            }

            // Bounty digits (#3730) — the money the kill banked, drifting up
            // like the blooms and fading. Sized by the bounty: 200 at 13px,
            // 1000 at 17px.
            for (const b of bounties) {
                drawStrokeText(ctx, b.text, b.x, b.y - b.size, b.size, {
                    alpha: Math.min(1, b.life * 1.6), color: '#ffcf5e', align: 'center',
                })
            }
            ctx.globalAlpha = 1

            // Death shrapnel (#6189 e″, #12425) — every explosion's line
            // fragments on the same beam burn as everything else on the field:
            // wide faint overplot, then the bright core. They ride the shake
            // wrap with the world.
            for (const d of debris) {
                ctx.save()
                ctx.translate(d.x, d.y)
                ctx.rotate(d.ang)
                ctx.beginPath()
                ctx.moveTo(-d.len / 2, 0)
                ctx.lineTo(d.len / 2, 0)
                ctx.strokeStyle = INK_BRIGHT
                ctx.globalAlpha = Math.max(0, d.life) * 0.16
                ctx.lineWidth = 2.6
                ctx.stroke()
                ctx.globalAlpha = Math.max(0, d.life)
                ctx.lineWidth = 1.3
                ctx.stroke()
                ctx.restore()
            }
            ctx.restore() // end the shake wrap

            // HUD — score left, wave center, spare ships right (the arcade's
            // row of bow-ships). First the row sits on a subtle panel: the
            // field is flat black, so bare text reads as scratch on the
            // cabinet. Then the spares are the ship's own hull — the family
            // silhouette, not a generic triangle — filled like the ship so the
            // row reads as the same family as the hull in flight.
            if (!gs.attract) {
                // A plain band, the same plain-rect language as the rest
                // of the frame (no roundRect dependency).
                const hudH = 48 // #9496 — two rows: SCORE over TOP on the left
                ctx.fillStyle = 'rgba(12,14,24,0.62)'
                ctx.fillRect(6, 4, gs.width - 12, hudH)
                ctx.strokeStyle = 'rgba(207,227,255,0.16)'
                ctx.lineWidth = 1
                ctx.strokeRect(6.5, 4.5, gs.width - 13, hudH)

                drawStrokeText(ctx, `SCORE ${gs.score}`, 16, 11, 15, { color: '#eaf6ff' })
                drawStrokeText(ctx, `TOP ${topScore}`, 16, 31, 11, { color: '#eaf6ff' }) // #9496 — the chase, always on the panel
                drawStrokeText(ctx, `WAVE ${gs.wave}`, gs.width / 2, 20, 15, { color: '#eaf6ff', align: 'center' })
                const spareSize = 0.48
                for (let i = 0; i < Math.max(0, gs.lives - 1); i++) {
                    const bx = gs.width - 22 - i * 24
                    ctx.save()
                    ctx.translate(bx, 28)
                    ctx.rotate(-Math.PI / 2)
                    ctx.scale(spareSize, spareSize)
                    ctx.beginPath()
                    SHIP_HULL.forEach(([hx, hy], k) => {
                        if (k === 0) ctx.moveTo(hx, hy)
                        else ctx.lineTo(hx, hy)
                    })
                    ctx.closePath()
                    ctx.fillStyle = 'rgba(150,205,255,0.30)'
                    ctx.fill()
                    ctx.strokeStyle = INK_BRIGHT
                    ctx.lineWidth = 2.2 / spareSize
                    ctx.stroke()
                    ctx.restore()
                }
            }

            // Who is flying (#3730) — a small ON AUTO / MANUAL tell in the
            // bottom-left corner. Own look; Y seats the pilot, any input takes
            // the wheel back. The dot blinks while the machine flies.
            if (!gs.attract && !gs.over) {
                const auto = gs.watching
                const label = auto ? 'ON AUTO' : 'MANUAL'
                const textW = measureStrokeText(label, 10)
                const pillW = textW + 32
                const py = gs.height - 32
                ctx.fillStyle = 'rgba(10,10,20,0.72)'
                ctx.fillRect(10, py, pillW, 24)
                ctx.strokeStyle = '#3a4157'
                ctx.lineWidth = 1
                ctx.strokeRect(10.5, py + 0.5, pillW - 1, 24 - 1)
                const blinkOn = Math.floor(gs.tickN / 25) % 2 === 0
                if (!auto || blinkOn) {
                    ctx.fillStyle = auto ? '#4ade80' : '#9aa4b2'
                    ctx.beginPath()
                    ctx.arc(21, py + 12, 3.5, 0, Math.PI * 2)
                    ctx.fill()
                }
                drawStrokeText(ctx, label, 31, py + 7, 10, { color: auto ? '#d6ffe0' : '#c9cfd8' })
            }

            // UI
            // #5894 — overlay text on the beam, not on paint: the attract and
            // game-over chrome was the last raw-#ffffff surface left on the
            // field, against the #4785 "one tint, not raw white" doctrine and
            // the #5612/#3568 beam-burn policy every stroke obeys. Same
            // overplot as the hull — a wide faint stroke under a bright core —
            // so the letters read as phosphor. Draw-time only.
            const beamText = (text, x, y, size, alpha = 1) => {
                drawStrokeText(ctx, text, x, y - size, size, { alpha, color: INK_BRIGHT, align: 'center' })
            }
            if (gs.attract) {
                // Rule 6 (#365, #12198): the demo dims behind ONE cycling
                // info line, title and blinking prompt at safe heights — the
                // old stack (ATTRACT MODE + HIGH SCORE + prompt at once) was
                // a harness-y wall, and the prompt sat at height-50, under
                // the virtual pad. Layout lives in ./attract.js, the single
                // source attractcheck audits. The #9496 high-score chase line
                // retires from the demo to keep the one-message slot; it
                // stays live in the play HUD and on game over.
                ctx.fillStyle = DIM
                ctx.fillRect(0, 0, gs.width, gs.height)

                // #13297 — the veil kept the demo quiet, but bar 6 wants the
                // attract to show the game off: the drifting rocks behind the
                // title were a whisper at desktop scale, the show there and
                // unseen. A soft pool re-strikes the rocks around the copy
                // block toward play brightness — the cabinet's own rocks
                // performing behind the title — while the veil holds at the
                // frame edges and the quiet plate keeps every line legible
                // (#12448 doctrine: beams land on a quiet patch). Geometry
                // lives in ./attract.js with the rest of the layout.
                // Draw-time only: no sim field, no dice, no hash.
                const block = copyBlock(gs.width, gs.height)
                for (const a of gs.asteroids) {
                    const dx = (a.x - block.cx) / block.rx
                    const dy = (a.y - block.cy) / block.ry
                    const lift = Math.min(1, 1.1 * Math.max(0, 1 - Math.hypot(dx, dy)))
                    if (lift > 0.02) strokeRock(a, lift)
                }
                // The plate feathers into the veil — a hard rectangle edge
                // read as a seam across the frame once the pool lit around
                // it (#13297 first pass). Vertical feather only: the plate
                // spans the canvas width, so its side edges sit at the frame
                // border already.
                const F = 28
                const pg = ctx.createLinearGradient(0, block.plate.y - F, 0, block.plate.y + block.plate.h + F)
                const fi = F / (block.plate.h + 2 * F)
                pg.addColorStop(0, 'rgba(0,0,0,0)')
                pg.addColorStop(fi, 'rgba(0,0,0,0.55)')
                pg.addColorStop(1 - fi, 'rgba(0,0,0,0.55)')
                pg.addColorStop(1, 'rgba(0,0,0,0)')
                ctx.fillStyle = pg
                ctx.fillRect(block.plate.x, block.plate.y - F, block.plate.w, block.plate.h + 2 * F)

                for (const l of attractFrame(gs.tickN, gs.width, gs.height)) {
                    drawStrokeText(ctx, l.text, l.x, l.y - l.size / 2, l.size, { color: l.col, align: 'center' })
                }
            }
            if (gs.over) {
                // #12448 — the card gets a backing. The terminal lines used to be
                // struck straight over the live, still-drifting field: a rock
                // outline passing behind "HIGH SCORE" halved the read (the #12331
                // scout's live frame). Attract already dims behind its one message
                // (#365); the card takes the same treatment locally — one dark
                // plate sized to the widest terminal line, laid down first, so the
                // beams land on a quiet patch and read on ANY field. The plate is
                // stable while the restart prompt blinks. Draw-time only: no sim
                // field, no dice, no hash.
                const overLines = [
                    ['GAME OVER', 22],
                    [`FINAL SCORE ${gs.score}`, 14],
                    [`HIGH SCORE ${topScore}`, 12],
                    ['PRESS ANY KEY TO PLAY AGAIN', 12],
                ]
                const plateW = Math.min(Math.max(...overLines.map(([t, s]) => measureStrokeText(t, s))) + 36, gs.width - 12)
                ctx.fillStyle = DIM
                ctx.fillRect(gs.width / 2 - plateW / 2, gs.height / 2 - 42, plateW, 110)
                beamText('GAME OVER', gs.width / 2, gs.height / 2 - 8, 22)
                beamText(`FINAL SCORE ${gs.score}`, gs.width / 2, gs.height / 2 + 14, 14)
                beamText(`HIGH SCORE ${topScore}`, gs.width / 2, gs.height / 2 + 34, 12) // #9496 — FINAL == HIGH means a new record
                if (Math.floor(gs.tickN / 30) % 2 === 0) {
                    beamText('PRESS ANY KEY TO PLAY AGAIN', gs.width / 2, gs.height / 2 + 56, 12)
                }
            }
        }

        if (import.meta.env.DEV) {
            window.__asteroidsTest = {
                state: () => ({
                    attract: gs.attract, over: gs.over, score: gs.score, lives: gs.lives, wave: gs.wave,
                    shipX: gs.ship.x, shipY: gs.ship.y, angle: gs.ship.angle, rocks: gs.asteroids.length,
                    top: topScore, // #9496 — QA reads the banked high score
                }),
                // #1637 b26 — the watch contract the pilot drives against.
                watching: () => gs.watching,
                watchSfx: watchSfxLog,
                kills: () => kiteLog.slice(), // #3706 — sizes of bounties banked since mount
                probe: () => ({
                    tick: gs.tickN, score: gs.score, wave: gs.wave, lives: gs.lives,
                    rocks: gs.asteroids.length, saucers: gs.saucers.length,
                    saucerTells: gs.saucers.map(s => ({ big: s.big, m: +saucerTell(s, gs.score).toFixed(3) })), // #3568 — QA reads the maturity tell off the frame
                    shipX: Math.round(gs.ship.x), shipY: Math.round(gs.ship.y),
                    alive: gs.respawnAt < 0,
                    attract: gs.attract, over: gs.over,
                }),
                start: startRun,
            }
            mountDbg({
                title: 'ASTEROIDS',
                getState: () => [
                    `score ${gs.score}  wave ${gs.wave}  lives ${gs.lives}  rocks ${gs.asteroids.length}`,
                    `ship ${Math.round(gs.ship.x)},${Math.round(gs.ship.y)} v${gs.ship.vx.toFixed(2)},${gs.ship.vy.toFixed(2)}  watching ${gs.watching}`,
                    `seed ${gs.seed}  tick ${gs.tickN}  over ${gs.over}`,
                ],
                actions: [
                    { label: 'Drop a rock on the ship', run: () => { gs.invulnUntil = 0; gs.respawnAt = -1; gs.asteroids.push({ x: gs.ship.x, y: gs.ship.y, vx: 0, vy: 0, size: 40, vertices: gs.asteroids[0] ? gs.asteroids[0].vertices : [] }) } },
                    { label: 'Clear field', run: () => { gs.asteroids = [] } },
                    { label: 'Fly a saucer', run: () => { gs.saucers.push({ big: true, x: -22, y: gs.height / 3, vx: 2.0, vy: 1.4, phase: 0, amp: 0, cooldown: 60, life: 900 }) } },
                    { label: 'Bank a saucer', run: () => { gs.saucers.push({ big: true, x: gs.ship.x, y: Math.max(60, gs.ship.y - 90), vx: 0, vy: 0, phase: 0, amp: 0, cooldown: 999, life: 900 }) } },
                ],
            })
        }

        // QA contract (#377)
        exposeGame({
            id: 'asteroids',
            buttons: ['left', 'right', 'up', 'a'],
            reset: (s) => {
                seed = s >>> 0
                gs = makeRun(seed, { width: gs.width, height: gs.height })
                keys.ArrowLeft = keys.ArrowRight = keys.ArrowUp = keys.Space = keys.ShiftLeft = false
                setAttractUi(false)
                gs.watching = false // watch never lingers
                setWatching(false)
            },
            // #3586 — sim-only tick means a synchronous reset+step+frame burst in
            // one evaluate never gets an rAF repaint, and frame() showed attract
            // chrome while state() said mid-play. One repaint per drive call fixes it.
            draw: () => draw(),
            tick: (pad) => {
                applyEvents(tickAsteroids(gs, {
                    left: !!pad.left,
                    right: !!pad.right,
                    thrust: !!pad.up,
                    fire: !!pad.a,
                }))
            },
            state: () => ({
                tick: gs.tickN, score: gs.score, done: gs.over, seed: gs.seed, lives: gs.lives, wave: gs.wave,
                shipX: Math.round(gs.ship.x), shipY: Math.round(gs.ship.y),
                rocks: gs.asteroids.length, saucers: gs.saucers.length,
                hash: stateHash(gs),
            }),
            canvas: () => canvas,
            // snapshot/restore omitted: the seeded stream rides gs.rngState,
            // and JSON round-trips would drop the world identity mid-rollout (#391).
        })

        // production report carries the seed (#1473)
        exposeFeedbackState(() => ({
            tick: gs.tickN, score: gs.score, done: gs.over, seed: gs.seed, lives: gs.lives, wave: gs.wave,
        }))

        return () => {
            window.removeEventListener('keydown', handleKeyDown)
            window.removeEventListener('keyup', handleKeyUp)
            window.removeEventListener('resize', resize)
            canvas.removeEventListener('pointerdown', handleCanvasTap)
            cancelAnimationFrame(animationFrameId)
            if (import.meta.env.DEV && window.__asteroidsTest) delete window.__asteroidsTest
            unexposeGame()
            unexposeFeedbackState()
            unmountDbg()
        }
    }, [])

    return (
        <div className="fixed inset-0 bg-black flex items-center justify-center p-4">
            <div ref={containerRef} className="relative w-full max-w-[600px] aspect-[3/4] border-2 border-neutral-800 rounded-lg overflow-hidden shadow-2xl shadow-neutral-900 bg-black">
                <canvas ref={canvasRef} className="block w-full h-full" />
                {paused && <PauseOverlay game={GAMES.find(g => g.label === 'ASTEROIDS')} onResume={handleResume} />}
                {/* #1654: the discoverable WATCH line, before the first Y press. */}
                {attractUi && !paused && (
                    <div className="absolute inset-x-0 z-[70] flex flex-col items-center gap-2 pointer-events-none" style={{ bottom: '24%' }}>
                        <div className="text-emerald-200/70 font-mono text-[11px] tracking-widest">{WATCH_ATTRACT_HINT}</div>
                        <AttractWatchButton />
                    </div>
                )}
                {/* #1637 b26 — the hunter clears the field; any key, pad push or tap takes over. */}
                {!attractUi && watching && <WatchToast className="fixed z-50" />}
                {!attractUi && !paused && (
                    <div className="fixed z-50 pointer-events-auto" style={{ top: 'calc(4.75rem + var(--sat, 0px))', right: 'calc(0.75rem + var(--sar, 0px) + var(--rail-w, 0px))' }}>
                        <WatchButton on={watching} />
                    </div>
                )}
            </div>
            <VirtualControls visible={!paused} secondAction={{ label: 'HYPERSPACE', code: 'ShiftLeft' }} />
        </div>
    )
}

export default AsteroidsGame
