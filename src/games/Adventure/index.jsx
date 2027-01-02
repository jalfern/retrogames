import React, { useEffect, useRef } from 'react'
import { audioController } from '../../utils/AudioController'
import PauseOverlay from '../../components/PauseOverlay'
import VirtualControls from '../../components/VirtualControls'
import { GAMES } from '../../config/games'
import { fitStage } from '../../utils/fitCanvas'
import { attractFrame, DIM } from './attract.js'
import { exposeGame, unexposeGame, exposeFeedbackState, unexposeFeedbackState, seedFromQuery, seedRng } from '../../utils/gameContract'
import WatchButton, { WatchToast, AttractWatchButton } from '../../components/WatchButton'
import { isWatchKey, isTakeoverKey, playWatchStart, playWatchStop, watchSfxLog, WATCH_ATTRACT_HINT } from '../../utils/watch'
import { makeRoute, watchVoice } from './route.js'
import { createSim, ROOMS, COLORS, GW, GH, PLAYER_SPEED, R, WALL_T, SIDE_GAP_Y, SIDE_GAP_H, GATE_ZONE, ROOM_WIPE_TICKS, VARIANTS, DEFAULT_VARIANT, stateHash } from './sim.js'

// #9527 — the rise rite's ring fade window, in ticks (400 ms at 60 fps).
const RISE_GLOW_TICKS = 24

const AdventureGame = () => {
    const canvasRef = useRef(null)
    const containerRef = useRef(null)
    const [paused, setPaused] = React.useState(false)
    const pausedRef = useRef(false)
    const [watching, setWatching] = React.useState(false) // #1637 WATCH: route.js drives the quest
    const watchingRef = useRef(false)
    const [uiMode, setUiMode] = React.useState('attract') // gates the watch pill (play) / pill pair (attract)

    const handleResume = () => {
        setPaused(false)
        pausedRef.current = false
        canvasRef.current?.focus()
    }

    useEffect(() => {
        const canvas = canvasRef.current
        const ctx = canvas.getContext('2d')
        let animationFrameId

        let viewWidth = 0, viewHeight = 0

        // =============================================
        // RUN STATE (#1473 batch 18)
        // The whole world lives in sim.js on one seeded mulberry32 stream;
        // every human start re-rolls the seed unless ?seed=N pins it.
        // =============================================
        let seed = 1979
        let watcher = null // #1637 the seated route (route.js — the drivers adventurecheck wins with)
        let declineMsg = null // #1845 — the honest decline taught on canvas (~1.5s)
        let declineTtl = 0
        const voiceLog = [] // #1845 — seat-voice receipt, harness-observed
        let uiModeVal = 'attract'
        const showUi = (m) => { if (uiModeVal !== m) { uiModeVal = m; setUiMode(m) } }
        // #1572 item 3 — SELECT GAME: the cart boots to its variant screen.
        // The attract shows the number (dot matrix, big); left/right cycles
        // the pick, any other key or a tap starts on it. ?variant=N pins the
        // pick the way ?seed=N pins the world.
        const N_VARIANTS = Object.keys(VARIANTS).length
        const qv = parseInt(new URLSearchParams(window.location.search).get('variant'), 10)
        let variant = qv >= 1 && qv <= N_VARIANTS ? qv : DEFAULT_VARIANT
        const makeAttractSim = () => createSim(seedRng(1979), variant)
        const setVariant = (v) => {
            variant = ((v - 1 + N_VARIANTS) % N_VARIANTS) + 1
            if (isAttractMode) sim = makeAttractSim()  // the demo shows the picked variant
        }
        let sim = makeAttractSim()
        let isAttractMode = true
        let dropQueued = false
        const keys = { ArrowUp: false, ArrowDown: false, ArrowLeft: false, ArrowRight: false, Space: false }
        // #9527 — the direction the avatar last walked toward, for the facing
        // notch on its square (draw-only; the hitbox never moves).
        const facing = { x: 0, y: 0 }

        // Attract wander runs on its own fixed stream: pre-start draws must
        // never consume the pinned game stream.
        const attractRand = seedRng(1979)
        let attractDir = { x: 0, y: 0 }
        let attractTimer = 0

        const terminal = () => sim.won || sim.dead

        const startRun = (forcedSeed) => {
            seed = forcedSeed !== undefined && forcedSeed !== null
                ? forcedSeed >>> 0
                : (seedFromQuery(window.location.search) ?? Math.floor(Math.random() * 1000000))
            sim = createSim(seedRng(seed), variant)
            isAttractMode = false
            dropQueued = false
            watcher = null // #1637: the old route ends with the old run
            declineMsg = null; declineTtl = 0; voiceLog.length = 0 // #1845: new run, clean slate
            if (watchingRef.current) { watchingRef.current = false; setWatching(false) }
            showUi('play')
            Object.keys(keys).forEach((k) => { keys[k] = false })
        }

        // =============================================
        // RESIZE
        // =============================================
        const resize = () => {
            if (containerRef.current && canvas) {
                // #4586 — the shell fits the viewport, not just the width cap.
                // Same fix as Asteroids/Defender/Pacman: `w-full max-w-[600px]
                // aspect-[3/4]` grew to 600×800 on short landscape windows and the
                // flex-centered spill clipped the SCORE/attract row off-screen.
                // fitStage caps the width by height too (the p-4 shell leaves -32px).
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

        // =============================================
        // INPUT
        // =============================================
        const handleKeyDown = (e) => {            if (e.key === '?' || (e.shiftKey && e.key === '/')) {
                const newState = !pausedRef.current
                pausedRef.current = newState
                setPaused(newState)
                return
            }
            if (pausedRef.current) return

            // #1637 WATCH: Y seats route.js at any live state (the guide
            // re-decides every tick); any driving key takes over; Y toggles.
            if (isWatchKey(e)) {
                if (isAttractMode || terminal()) startRun()
                if (watchingRef.current) { watchingRef.current = false; setWatching(false); watcher = null; playWatchStop() }
                else if (!(sim.won || sim.dead)) {
                    watcher = makeRoute(sim)
                    watchingRef.current = true; setWatching(true); playWatchStart()
                    // #1845: the cart's own voice stacked after the shared blip —
                    // script carts sing one note, the shuffle's adaptive route another.
                    const v = watchVoice(sim)
                    audioController.playTone(v.tone, 0.09, 'square', 0.05, 0.15)
                    voiceLog.push(`${v.driver}:${sim.variant}`)
                }
                e.preventDefault()
                return
            }
            if (watchingRef.current && isTakeoverKey(e)) {
                watchingRef.current = false; setWatching(false); watcher = null; playWatchStop()
            }

            if (isAttractMode) {
                if (e.code === 'ArrowLeft' || e.code === 'ArrowRight') {
                    setVariant(variant + (e.code === 'ArrowRight' ? 1 : -1))
                    e.preventDefault()
                    return
                }
                startRun()
            }
            if (terminal()) {
                // #9409 — the manual's post-death rite: R rises the avatar in
                // the SAME world; every other key is the last resort, a new one.
                if (e.code === 'KeyR' && sim.dead && sim.deathTimer <= 0 && !sim.won) {
                    sim.rise()
                    playEvents()
                    e.preventDefault()
                    return
                }
                startRun()
                return
            }
            if (Object.prototype.hasOwnProperty.call(keys, e.code)) {
                keys[e.code] = true
                e.preventDefault()
            }
            // Drop item
            if (e.code === 'Space') {
                dropQueued = true
                e.preventDefault()
            }
        }
        const handleKeyUp = (e) => {
            if (Object.prototype.hasOwnProperty.call(keys, e.code)) {
                keys[e.code] = false
            }
        }
        // Any tap starts (attract) or restarts (terminal) — phone parity (#1473).
        const handleCanvasTap = () => {
            if (pausedRef.current) return
            if (isAttractMode || terminal()) startRun()
        }
        window.addEventListener('keydown', handleKeyDown)
        window.addEventListener('keyup', handleKeyUp)
        canvas.addEventListener('pointerdown', handleCanvasTap)

        // =============================================
        // SIM TICK — attract AI drives dx/dy as floats; keys as ±speed.
        // Sound events are produced by the pure sim and played here.
        // =============================================
        const playEvents = () => {
            for (const ev of sim.events) {
                if (ev === 'pickup') audioController.playTone(600, 0.05, 'square')
                else if (ev === 'gate') audioController.playSweep(200, 600, 0.3, 'square')
                else if (ev === 'slay') { audioController.playNoise(0.2, 0.3); audioController.playSweep(800, 200, 0.3, 'sawtooth') }
                else if (ev === 'death') { audioController.playNoise(0.4, 0.5); audioController.playSweep(500, 50, 0.5, 'sawtooth') }
                else if (ev === 'steal') audioController.playTone(900, 0.04, 'triangle')
                else if (ev === 'batcatch') audioController.playSweep(1200, 400, 0.15, 'triangle')
                else if (ev === 'batfree') audioController.playSweep(400, 1200, 0.15, 'triangle')
                else if (ev === 'batgrab') audioController.playNoise(0.15, 0.2)
                else if (ev === 'batdrop') audioController.playTone(300, 0.1, 'triangle')
                else if (ev === 'bridge') audioController.playNoise(0.1, 0.25)
                else if (ev === 'secret') { audioController.playSweep(300, 900, 0.5, 'triangle'); audioController.playTone(1200, 0.1, 'square') }
                else if (ev === 'win') audioController.playSweep(400, 1200, 1.0, 'square')
                else if (ev === 'rise') audioController.playSweep(400, 1000, 0.5, 'triangle')
            }
            sim.events.length = 0
        }

        const update = () => {
            if (declineTtl > 0 && --declineTtl === 0) declineMsg = null // #1845 ~1.5s of lesson
            // #1637: a run that ends in the player's (or the dragon's) hands
            // releases the guide silently — the route already said its piece.
            if (watchingRef.current && (sim.won || sim.dead)) { watchingRef.current = false; setWatching(false); watcher = null }
            if (sim.won || (sim.dead && sim.deathTimer <= 0)) showUi('over')
            let dx = 0, dy = 0
            if (isAttractMode) {
                // AI: wander around
                attractTimer--
                if (attractTimer <= 0) {
                    attractDir = { x: (attractRand() - 0.5) * 2, y: (attractRand() - 0.5) * 2 }
                    attractTimer = 60 + Math.floor(attractRand() * 120)
                }
                dx = attractDir.x * PLAYER_SPEED * 0.5
                dy = attractDir.y * PLAYER_SPEED * 0.5
            } else {
                let w = null
                if (watchingRef.current && watcher) {
                    const r = watcher.next()
                    if (r.done) {
                        // honest handback: the guide ran out of proven road
                        watchingRef.current = false; setWatching(false); watcher = null; playWatchStop()
                        // #1845 — teach the decline in the player's own language:
                        // the blip alone was trivia, the words are the lesson. A run
                        // that ended by winning or dying already spoke for itself.
                        if (!(sim.won || sim.dead)) { declineMsg = 'NO ROUTE FROM HERE'; declineTtl = 90 }
                    } else w = r.value || {}
                }
                if (w) {
                    dx = w.dx || 0
                    dy = w.dy || 0
                    if (w.drop) dropQueued = true
                } else {
                    if (keys.ArrowUp) dy = -PLAYER_SPEED
                    if (keys.ArrowDown) dy = PLAYER_SPEED
                    if (keys.ArrowLeft) dx = -PLAYER_SPEED
                    if (keys.ArrowRight) dx = PLAYER_SPEED
                }
            }
            sim.step({ dx, dy, drop: dropQueued })
            dropQueued = false
            playEvents()
        }

        // =============================================
        // DRAWING
        // =============================================
        // Texture helpers — seeded, pure functions of the room and cell
        // (no dice, no wall clock): the renderer never consumes the sim's
        // stream, and replays stay byte-identical.
        const lighten = (hex, amount = 35) => {
            const r = Math.min(255, parseInt(hex.slice(1, 3), 16) + amount)
            const g = Math.min(255, parseInt(hex.slice(3, 5), 16) + amount)
            const b = Math.min(255, parseInt(hex.slice(5, 7), 16) + amount)
            return `rgb(${r},${g},${b})`
        }

        // A cheap deterministic hash (room id + cell coords) → [0, 1).
        // Stable per room and cell, so a screenshot and a frame 1,000 feel
        // like the same floor.
        const speckleHash = (seed, x, y) => {
            let h = (seed * 2654435761 + x * 97 * 1234 + y * 57 * 789) % 2147483647
            h = Math.imul(h ^ (h >>> 13), 1274126177)
            return ((h ^ (h >>> 16)) >>> 0) / 4294967295
        }

        const drawRoom = (room) => {
            const fam = familyOf(room.id)
            ctx.fillStyle = room.bg
            ctx.fillRect(0, 0, GW, GH)

            // Seeded floor grain — three ordered layers so the flagstone
            // reads at play zoom (~1.7x) (#8611 item 2): (1) course tone
            // bands, the floor's tonal structure; (2) the speckle grain,
            // thinned to ~32% dark flags / ~30% lit pins so it stays texture
            // inside the flags instead of a ~90%-coverage confetti wash;
            // (3) the masonry lines — grout seams and running-bond joints
            // (#7584) — drawn LAST, over the grain, so the 1px hairlines
            // survive every zoom. Darker/lighter bg keeps the grain inside
            // the room's own hue. Walls are a separate material (#5809 —
            // wallTones), so the grain belongs to the floor alone.
            const floorDark = room.bg === COLORS.black ? '#1c1c1c' : darken(room.bg, 22)
            const floorLight = room.bg === COLORS.black ? '#3a3a3a' : lighten(room.bg, 28)
            const grout = room.bg === COLORS.black ? '#161616' : darken(room.bg, 34)
            // Layer 1 — course tone bands (even courses a hair darker).
            // The course height is the family's (#9527): castles and the lair
            // cut 12px flags, overworlds 16px open-field flags, labyrinths a
            // tight 8px brick course.
            for (let gy = 0; gy < GH; gy += fam.course) {
                if ((gy / fam.course) % 2 === 0) {
                    ctx.fillStyle = room.bg === COLORS.black ? '#120e0e' : darken(room.bg, 8)
                    ctx.fillRect(0, gy, GW, 12)
                }
            }
            // Layer 2 — the speckle grain. The grain belongs to the floor
            // alone (#8599): the last cell column starts at gx = GW - 6 and
            // hx can reach 4, so an unclamped rect could start at world
            // x = GW and hang out into the canvas margin — the yellow dash
            // rail. The vignette stops at GW, so the overflow stayed
            // undimmed and bright. Rects that would cross the floor edge
            // are skipped; the seeded pattern inside the floor is unchanged.
            for (let gy = 0; gy < GH; gy += 6) {
                for (let gx = 0; gx < GW; gx += 6) {
                    const h = speckleHash(room.id, gx, gy)
                    const hx = ((h * 733) % 5) | 0
                    const hy = ((h * 521) % 5) | 0
                    if (h < fam.dark) {
                        if (gx + hx + 3 <= GW) {
                            ctx.fillStyle = floorDark
                            ctx.fillRect(gx + hx, gy + hy, 3, 2)
                        }
                    } else if (h > fam.light) {
                        if (gx + hx + 2 <= GW) {
                            ctx.fillStyle = floorLight
                            ctx.fillRect(gx + hx, gy + hy, 2, 1)
                        }
                    }
                    // Occasional single lit pin — sparse, decorative, stable.
                    if (h > 0.9) {
                        const px = (gx + ((h * 29) % 5)) | 0
                        if (px < GW) {
                            ctx.fillStyle = floorLight
                            ctx.fillRect(px, gy + ((h * 47) % 5) | 0, 1, 1)
                        }
                    }
                }
            }
            // Layer 3 — the masonry lines, over the grain: the grout seam at
            // each course boundary and the vertical joints staggered half a
            // flag per course (running bond, 16px pitch). Without the joints
            // the courses read as ruled scanlines instead of flagstones
            // (#7584 gap 1); drawn last, they read at every zoom.
            for (let gy = 0; gy < GH; gy += fam.course) {
                // The grout seam at the course boundary — a hairline dark
                // line reads the course as a coursed surface.
                ctx.fillStyle = grout
                ctx.fillRect(0, gy + fam.course - 1, GW, 1)
                const jOff = ((gy / fam.course) % 2) * 8
                ctx.fillStyle = grout
                for (let jx = jOff; jx < GW; jx += 16) ctx.fillRect(jx, gy, 1, fam.course - 1)
            }

            // #9527 family motifs, floor half — drawn before the walls so the
            // stone paints over anything that lands on it. Overworlds grow
            // grass tufts (a 2px blade + a 1px tip in the room's lit green);
            // the lair keeps embers (single 1px coals in the lair purple).
            // Same 1px/2px stroke grammar as the grain and the walls.
            if (fam.motif === 'tuft') {
                ctx.fillStyle = lighten(room.bg, 60)
                for (let gy = 8; gy < GH - 8; gy += 24) {
                    for (let gx = 8; gx < GW - 8; gx += 24) {
                        const h = speckleHash(room.id * 7 + 3, gx, gy)
                        // #10792 gap 3 — the tuft rate is the family's: the
                        // overworld's bright-on-green tufts at 42% of the 24px
                        // cells read as confetti over the grain; 20% keeps the
                        // motif without the wall of chips.
                        if (h < (fam.tufts ?? 0.42)) {
                            const tx = gx + (((h * 91) % 10) | 0)
                            const ty = gy + (((h * 57) % 10) | 0)
                            ctx.fillRect(tx, ty, 2, 1)
                            ctx.fillRect(tx + 1, ty - 1, 1, 1)
                        }
                    }
                }
            } else if (fam.motif === 'ember') {
                ctx.fillStyle = '#803080'
                for (let gy = 12; gy < GH - 12; gy += 40) {
                    for (let gx = 12; gx < GW - 12; gx += 40) {
                        const h = speckleHash(room.id * 13 + 5, gx, gy)
                        if (h < 0.5) ctx.fillRect(gx + (((h * 71) % 14) | 0), gy + (((h * 43) % 14) | 0), 1, 1)
                    }
                }
            }

            // Draw walls — stone masonry in a tone derived from the room's
            // own color (#5809): wallTones desaturates toward gray, keeps a
            // hue hint, and re-levels against the floor (bright floor →
            // shadowed stone, dark floor → lit stone), so a 4px wall never
            // camouflages into its own room. The one-pixel light strip along
            // each wall's INNER edge (facing the walkable room, as the cart's
            // lit stone read from above) keeps the top-lit read.
            const tones = wallTones(room.bg, fam)
            const wallBase = tones.base
            const wallLight = tones.light
            const wallShadow = room.bg === COLORS.black ? 'rgba(0,0,0,0.35)' : 'rgba(0,0,0,0.28)'
            for (const wall of room.walls) {
                // A cast shadow on the walkable floor beside the wall — sells
                // the wall as raised stone, not a flat band laid on the field.
                ctx.fillStyle = wallShadow
                if (wall.w >= wall.h) {
                    if (wall.y <= 1) {
                        ctx.fillRect(wall.x, wall.y + wall.h, wall.w, 2)
                    } else if (wall.y >= GH - wall.h - 1) {
                        ctx.fillRect(wall.x, wall.y - 2, wall.w, 2)
                    }
                } else {
                    if (wall.x <= 1) {
                        ctx.fillRect(wall.x + wall.w, wall.y, 2, wall.h)
                    } else if (wall.x >= GW - wall.w - 1) {
                        ctx.fillRect(wall.x - 2, wall.y, 2, wall.h)
                    }
                }
                ctx.fillStyle = wallBase
                ctx.fillRect(wall.x, wall.y, wall.w, wall.h)
                // Grain — the floor's speckle language on the stone (#7584
                // gap 2): sparse 1px lit/dark pins seeded by room + wall
                // geometry so every frame and screenshot agrees. Drawn before
                // the inner light strip and the mortar ticks so both stay
                // crisp on top of the grain.
                const gSeed = room.id * 31 + 7
                if (wall.w >= wall.h) {
                    for (let gx = wall.x + 2; gx < wall.x + wall.w - 2; gx += 4) {
                        const h = speckleHash(gSeed, gx, wall.y)
                        if (h < 0.16) {
                            ctx.fillStyle = wallLight
                            ctx.fillRect(gx, wall.y + (((h * 97) % 3) | 0), 1, 1)
                        } else if (h > 0.84) {
                            ctx.fillStyle = tones.mortar
                            ctx.fillRect(gx, wall.y + (((h * 53) % 3) | 0), 1, 1)
                        }
                    }
                } else {
                    for (let gy = wall.y + 2; gy < wall.y + wall.h - 2; gy += 4) {
                        const h = speckleHash(gSeed, wall.x, gy)
                        if (h < 0.16) {
                            ctx.fillStyle = wallLight
                            ctx.fillRect(wall.x + (((h * 97) % 3) | 0), gy, 1, 1)
                        } else if (h > 0.84) {
                            ctx.fillStyle = tones.mortar
                            ctx.fillRect(wall.x + (((h * 53) % 3) | 0), gy, 1, 1)
                        }
                    }
                }
                ctx.fillStyle = wallLight
                if (wall.w >= wall.h) {
                    // Horizontal wall — light along the side that faces the room
                    if (wall.y <= 1) {
                        ctx.fillRect(wall.x, wall.y + wall.h - 1, wall.w, 1)
                    } else if (wall.y >= GH - wall.h - 1) {
                        ctx.fillRect(wall.x, wall.y, wall.w, 1)
                    }
                } else {
                    // Vertical wall — light along the side that faces the room
                    if (wall.x <= 1) {
                        ctx.fillRect(wall.x + wall.w - 1, wall.y, 1, wall.h)
                    } else if (wall.x >= GW - wall.w - 1) {
                        ctx.fillRect(wall.x, wall.y, 1, wall.h)
                    }
                }
                // Masonry — block divisions every 16 px along the wall face.
                // A single dark 1-px line reads the wall as stacked stone
                // (the #1572 polish pass's bricks were flat bands).
                ctx.fillStyle = tones.mortar
                if (wall.w >= wall.h) {
                    for (let mx = wall.x + 8; mx < wall.x + wall.w - 1; mx += 8) {
                        ctx.fillRect(mx, wall.y, 1, wall.h)
                    }
                } else {
                    for (let my = wall.y + 8; my < wall.y + wall.h - 1; my += 8) {
                        ctx.fillRect(wall.x, my, wall.w, 1)
                    }
                }
            }

            // #9527 family motifs, wall half — one per family in the same
            // stroke grammar. Castles hang two banners on the back wall
            // (2px of the wall's lit tone flanked by mortar seams); the
            // labyrinths stud every wall corner with a 1px pin of the wall
            // light so the lattice reads as brickwork joints, not bare bands.
            if (fam.motif === 'banner') {
                // The banners hang on the BOTTOM wall: the HUD strip covers
                // the top 10 px of the world, so a back-wall banner would be
                // invisible in play (the look pass's first screenshot caught
                // it). Foyers carry no bottom wall — the banner waits for one.
                // #13264 look pass: the old 2px cloth filled the wall's full
                // 4px height between its seams, so the motif read as a lit
                // masonry block, not as the family's voice. Now a hung pennant
                // in the same tones and the same 1px/2px stroke grammar: a
                // 6x1 mortar rod over the wall's lit cap (a lit rod disappears
                // into it), a 4x2 cloth under it, a forked hem (1px stubs
                // either side of a 2px notch) and 1px mortar seams holding the
                // cloth off the stone. Shape carries the read; no palette change.
                for (const bx of [24, GW - 26]) {
                    if (!room.walls.some((w) => w.y >= GH - w.h - 1 && w.x <= bx && w.x + w.w >= bx + 2)) continue
                    const by = GH - WALL_T
                    ctx.fillStyle = tones.mortar
                    ctx.fillRect(bx - 1, by, 6, 1) // rod — a dark bar; a lit one
                    ctx.fillStyle = tones.light // vanishes into the wall's lit cap
                    ctx.fillRect(bx, by + 1, 4, 2) // cloth
                    ctx.fillRect(bx, by + 3, 1, 1) // forked hem stubs
                    ctx.fillRect(bx + 3, by + 3, 1, 1)
                    ctx.fillStyle = tones.mortar
                    ctx.fillRect(bx - 1, by + 1, 1, 3) // seams off the stone
                    ctx.fillRect(bx + 4, by + 1, 1, 3)
                }
            } else if (fam.motif === 'stud') {
                ctx.fillStyle = tones.light
                for (const wall of room.walls) {
                    ctx.fillRect(wall.x, wall.y, 1, 1)
                    ctx.fillRect(wall.x + wall.w - 1, wall.y + wall.h - 1, 1, 1)
                }
            }

            // Draw gate (portcullis)
            if (room.gate) {
                if (!sim.gateOpen[room.gateKey]) {
                    // The portcullis reads as a heavy screen of cast iron,
                    // not a thin yellow grid: bars are derived the same way
                    // the walls are (wallTones — desaturated toward luminance,
                    // then sunk), so the castle's own gate color hints through
                    // as a muted hue while contrasting every gated floor's
                    // bg. A dark foot shadow grounds the bars, a single foot
                    // rung gives them material, and a lit strip at the top
                    // keeps them readable as a screen. The castle identity
                    // lives in the threshold mat below, and in the glint.
                    const tones = wallTones(room.gateColor)
                    ctx.fillStyle = 'rgba(0,0,0,0.35)'
                    ctx.fillRect(55, 28, 48, 2)
                    ctx.fillStyle = tones.base
                    for (let gx = 59; gx < 98; gx += 7) {
                        ctx.fillRect(gx, 2, 3, 26)
                    }
                    ctx.fillStyle = tones.mortar
                    ctx.fillRect(56, 23, 44, 2)
                    ctx.fillStyle = tones.light
                    ctx.fillRect(56, 3, 44, 2)
                    // #1572 gate-rite affordance: a threshold mat below the
                    // portcullis marks where dropping the key opens the gate.
                    // Quiet at rest; while the player stands there carrying the
                    // matching key it glints (blinking white tick) — the rite
                    // is one Space away. Teaches the verb without a manual.
                    const glint = sim.afford === room.gateKey
                    ctx.globalAlpha = glint ? 0.9 : 0.25
                    ctx.fillStyle = room.gateColor
                    ctx.fillRect(56, 30, 48, 8)
                    if (glint && sim.tick % 14 < 7) {
                        ctx.fillStyle = COLORS.white
                        ctx.fillRect(56, 30, 48, 2)
                    }
                    ctx.globalAlpha = 1
                } else {
                    // Open gate — just the frame
                    ctx.strokeStyle = room.gateColor
                    ctx.lineWidth = 2
                    ctx.strokeRect(58, 0, 44, 6)
                }
            }

            // The secret door: a sealed barrier until the dot rite, then a
            // blinking gap (the original's rapidly flashing barrier)
            if (room.id === R.DRAGON_LAIR || room.id === R.SECRET) {
                const doorX = room.id === R.DRAGON_LAIR ? 0 : GW - WALL_T
                if (!sim.secretOpen) {
                    ctx.fillStyle = room.bg === COLORS.black ? '#333333' : darken(room.bg)
                    ctx.fillRect(doorX, SIDE_GAP_Y, WALL_T, SIDE_GAP_H)
                } else if (sim.tick % 10 < 5) {
                    ctx.fillStyle = COLORS.cyan
                    ctx.fillRect(doorX, SIDE_GAP_Y, WALL_T, 2)
                    ctx.fillRect(doorX, SIDE_GAP_Y + SIDE_GAP_H - 2, WALL_T, 2)
                }
            }

            // Vignette — the corners fall away so the room reads as lit from
            // the middle. Same 1993-era effect ArenaArchery/Arkanoid carry:
            // a gentle radial falloff, no gradient-wash on the sprites.
            const vg = ctx.createRadialGradient(GW / 2, GH * 0.4, GH * 0.34, GW / 2, GH * 0.4, GW * 0.78)
            vg.addColorStop(0, 'rgba(0,0,0,0)')
            vg.addColorStop(1, 'rgba(0,0,0,0.26)')
            ctx.fillStyle = vg
            ctx.fillRect(0, 0, GW, GH)
        }

        const darken = (hex, amount = 40) => {
            const r = Math.max(0, parseInt(hex.slice(1, 3), 16) - amount)
            const g = Math.max(0, parseInt(hex.slice(3, 5), 16) - amount)
            const b = Math.max(0, parseInt(hex.slice(5, 7), 16) - amount)
            return `rgb(${r},${g},${b})`
        }

        // #9527 look pass — the room-family law. Every room belongs to one of
        // four families, and the family is what makes a hue a PLACE: how much
        // of the room's hue survives into the wall stone (a castle is grey
        // stone with a hue rumour, an overworld hedge keeps its green, a
        // labyrinth brick keeps its blue/red), the floor's course height and
        // grain density, and ONE motif per family drawn in the same 1px/2px
        // stroke grammar as everything else (banner, tuft, stud, ember). The
        // ROOMS table keeps the cart's declared hues — it is law and the
        // mutant gates pin it; the family is the derived voice on top.
        const FAMILIES = {
            castle: { desat: 0.8, course: 12, dark: 0.32, light: 0.68, motif: 'banner' },
            overworld: { desat: 0.35, course: 16, dark: 0.18, light: 0.86, motif: 'tuft', tufts: 0.2 },
            labyrinth: { desat: 0.5, course: 8, dark: 0.4, light: 0.6, motif: 'stud' },
            lair: { desat: 0.7, course: 12, dark: 0.32, light: 0.68, motif: 'ember' },
        }
        const familyOf = (id) => {
            if (id === R.DRAGON_LAIR || id === R.SECRET) return FAMILIES.lair
            const name = ROOMS[id].name
            if (name.includes('Castle') || name.includes('Foyer')) return FAMILIES.castle
            if (name.includes('Overworld')) return FAMILIES.overworld
            return FAMILIES.labyrinth
        }

        // Wall stone for a room (#5809): take the room's bg, desaturate it by
        // the family's share toward its own luminance (#9527 — the family
        // decides how much hue the stone keeps), then re-level against the
        // floor — bright floors get shadowed stone (×0.5), dark floors lit
        // stone (lifted toward 150). Returns base fill, the +36 inner light
        // edge, and the −26 mortar joint, all derived from one tone so
        // masonry never disappears into the wall it marks. Pure drawing —
        // consumes no rand.
        const wallTones = (hex, fam) => {
            const desat = fam ? fam.desat : 0.8
            const r = parseInt(hex.slice(1, 3), 16)
            const g = parseInt(hex.slice(3, 5), 16)
            const b = parseInt(hex.slice(5, 7), 16)
            const lum = 0.299 * r + 0.587 * g + 0.114 * b
            let R = r + (lum - r) * desat
            let G = g + (lum - g) * desat
            let B = b + (lum - b) * desat
            if (lum >= 70) {
                R *= 0.5
                G *= 0.5
                B *= 0.5
            } else {
                R += (150 - R) * 0.34
                G += (150 - G) * 0.34
                B += (150 - B) * 0.34
            }
            const c = (v) => Math.max(0, Math.min(255, Math.round(v)))
            return {
                base: `rgb(${c(R)},${c(G)},${c(B)})`,
                light: `rgb(${c(R + 36)},${c(G + 36)},${c(B + 36)})`,
                mortar: `rgb(${c(R - 26)},${c(G - 26)},${c(B - 26)})`,
            }
        }

        const drawPlayer = () => {
            const player = sim.player
            if (sim.dead) {
                // Death flash
                if (sim.tick % 8 < 4) {
                    ctx.fillStyle = COLORS.red
                    ctx.fillRect(player.x - 2, player.y - 2, player.w + 4, player.h + 4)
                }
                return
            }

            // The player is a square (like the original) — it BREATHES now:
            // a 2-frame expand/contract on the tick-driven sim.breathe signal
            // (hitbox unchanged — drawn only), with a white glint pixel on the
            // wide frame so the dot reads as alive on a flat dark room.
            const frame = sim.breathe
            const bx = frame ? player.x - 1 : player.x
            const bw = frame ? player.w + 2 : player.w
            // The paddle is pure yellow (#ffff00) but the Gold Castle floor is
            // gold (#c8a000) — same hue family, so the dot vanished there.
            // #9527: the edge is true dark (#101010), not the hue-relative
            // #6b5200 that vanished on the gold floor — black-on-yellow reads
            // in every room (drawn only; the hitbox never moves).
            if (keys.ArrowLeft) { facing.x = -1; facing.y = 0 }
            else if (keys.ArrowRight) { facing.x = 1; facing.y = 0 }
            else if (keys.ArrowUp) { facing.x = 0; facing.y = -1 }
            else if (keys.ArrowDown) { facing.x = 0; facing.y = 1 }
            ctx.fillStyle = '#101010'
            ctx.fillRect(bx - 1, player.y - 1, bw + 2, player.h + 2)
            ctx.fillStyle = COLORS.yellow
            ctx.fillRect(bx, player.y, bw, player.h)
            // #9904 helm crest: a 2px white band across the top of the square —
            // the dot gets a head on every room tone. Yellow-on-gold (#ffff00 on
            // the #c8a000 flagstone) was the palette's worst pair and the 1px
            // dark outline alone lost the dot in motion on the Gold Castle;
            // white is inside the palette law (the glint and the chalice
            // sparkle already spend it). Drawn only — the hitbox never moves.
            ctx.fillStyle = COLORS.white
            ctx.fillRect(bx + 1, player.y + 1, bw - 2, 2)
            if (frame) {
                ctx.fillStyle = COLORS.white
                ctx.fillRect(bx + bw - 2, player.y + 1, 1, 2)
            }
            // #9527 — the facing notch: 2x2 of the outline on the edge the
            // avatar last walked toward, so the square has a front.
            ctx.fillStyle = '#101010'
            if (facing.x !== 0) {
                ctx.fillRect(facing.x < 0 ? bx - 1 : bx + bw - 1, player.y + ((player.h / 2) | 0) - 1, 2, 2)
            } else if (facing.y !== 0) {
                ctx.fillRect(bx + ((bw / 2) | 0) - 1, facing.y < 0 ? player.y - 1 : player.y + player.h - 1, 2, 2)
            }
        }

        const drawItem = (item) => {
            if (item.room !== sim.room || item.carried) return

            // #10786 art pass — the stroke language reaches the items: every
            // sprite collects its rects first, then wears the player's true-dark
            // edge (#9527's #101010, the same law) as a 1px silhouette stamp at
            // the four cardinal offsets under the union of the rects, shape
            // painted on top so the dark survives only as a 1px ring. Before
            // this, items were bare item.color fills: the white sword and the
            // magnet hung as edgeless glyphs on the Overworld green and a
            // same-hue item vanished on its room tone. Drawn only — the hitbox
            // never moves and no rule reads these pixels.
            const rects = []
            const add = (x, y, w, h, color) => rects.push([x, y, w, h, color])

            if (item.id === 'sword') {
                // Sword shape: blade + handle
                add(item.x + 2, item.y, 2, 14, item.color)
                add(item.x, item.y + 10, 6, 2, item.color)
                add(item.x + 1, item.y + 12, 4, 4, '#a08000')
            } else if (item.id.endsWith('Key')) {
                // Key shape
                add(item.x + 2, item.y, 4, 8, item.color)
                add(item.x, item.y, 8, 3, item.color)
                add(item.x + 2, item.y + 8, 2, 6, item.color)
                add(item.x + 4, item.y + 10, 3, 2, item.color)
                add(item.x + 4, item.y + 13, 2, 2, item.color)
            } else if (item.id === 'chalice' || item.id === 'chalice2') {
                // Chalice / goblet shape
                add(item.x + 2, item.y, 6, 3, item.color)
                add(item.x + 3, item.y + 3, 4, 2, item.color)
                add(item.x + 4, item.y + 5, 2, 5, item.color)
                add(item.x + 2, item.y + 10, 6, 2, item.color)
            } else if (item.id === 'bridge') {
                // Bridge: horizontal plank
                add(item.x, item.y, item.w, 2, item.color)
                add(item.x, item.y + item.h - 2, item.w, 2, item.color)
                add(item.x, item.y, 2, item.h, item.color)
                add(item.x + item.w - 2, item.y, 2, item.h, item.color)
            } else if (item.id === 'magnet') {
                // Magnet: U shape
                add(item.x, item.y, 3, item.h, item.color)
                add(item.x + item.w - 3, item.y, 3, item.h, item.color)
                add(item.x, item.y, item.w, 3, item.color)
                add(item.x, item.y + item.h - 3, 3, 3, COLORS.red)
                add(item.x + item.w - 3, item.y + item.h - 3, 3, 3, COLORS.red)
            } else if (item.id === 'dot') {
                // The gray dot: one pixel, visible only loose in the sealed
                // Red Maze — the original dot is invisible in most rooms
                // (and invisible while carried). A 1px speck gets no edge:
                // the ring would be the sprite.
                if (sim.room !== R.RED_LAB_1 && sim.room !== R.RED_LAB_2) return
                ctx.fillStyle = COLORS.grey
                ctx.fillRect(item.x, item.y, 1, 1)
                return
            } else {
                add(item.x, item.y, item.w, item.h, item.color)
            }

            ctx.fillStyle = '#101010'
            for (const [ox, oy] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) {
                for (const [x, y, w, h] of rects) ctx.fillRect(x + ox, y + oy, w, h)
            }
            for (const [x, y, w, h, color] of rects) {
                ctx.fillStyle = color
                ctx.fillRect(x, y, w, h)
            }

            // Overlays on top, edgeless — glints, not bodies.
            if (item.id === 'chalice' || item.id === 'chalice2') {
                // A quiet twinkle on the resting cup (the chalice is always the
                // brightest thing in its room).
                if (sim.tick % 20 < 10) {
                    ctx.fillStyle = COLORS.white
                    ctx.fillRect(item.x + 3, item.y + 1, 1, 1)
                }
                // #1588: the goal item sparkles harder in hand — a white/yellow
                // star that alternates while carried (sim.sparkle is true only
                // when the chalice is being held). Palette law: only COLORS.white
                // and COLORS.yellow, no new hues.
                if (sim.sparkle) {
                    if (sim.tick % 16 < 8) {
                        ctx.fillStyle = COLORS.white
                        ctx.fillRect(item.x + 4, item.y - 2, 2, 8)
                        ctx.fillRect(item.x + 1, item.y + 1, 8, 2)
                    } else {
                        ctx.fillStyle = COLORS.yellow
                        ctx.fillRect(item.x + 4, item.y - 1, 2, 6)
                        ctx.fillRect(item.x + 2, item.y + 1, 6, 2)
                    }
                }
            }
        }

        const drawDragon = (dragon) => {
            // In the bat's claws (#9527) — drawBat draws it dangling instead.
            if (dragon.carried) return
            if (dragon.room !== sim.room) return
            if (!dragon.alive) {
                // Dead dragon — sideways, faded
                ctx.globalAlpha = 0.4
                ctx.fillStyle = dragon.color
                ctx.fillRect(dragon.x - 8, dragon.y + 4, 24, 6)
                ctx.globalAlpha = 1
                return
            }

            const dx = dragon.x, dy = dragon.y

            // #3545 — the heading reads: the sprite faces and leans along the
            // movement it actually made last tick (dragon.hx/hy). A wanderer
            // shows where it's going; cosmetics only, no rule reads these.
            const face = dragon.hx < 0 ? -1 : 1
            const tilt = dragon.hy > 0.3 ? 1 : dragon.hy < -0.3 ? -1 : 0
            ctx.save()
            ctx.translate(dx + 6, 0)
            ctx.scale(face, 1)
            ctx.translate(-(dx + 6), 0)

            // #10792 gap 2 — the actors wear the stroke law (#9527's player,
            // #10786's items): the body rects are collected first, stamped
            // true-dark (#101010) at the four cardinal offsets under the union,
            // then the color painted on top so the dark survives as a 1px ring.
            // The stamp rides the facing transform like every rect here — in
            // the dark lair rooms a dragon's hue used to sink to a rumour with
            // no edge at all. Drawn only; no rule reads these pixels.
            const rects = []
            // Body
            rects.push([dx, dy, 12, 16])

            // Head (with mouth). #1588: while the dragon hunts with its maw open
            // the jaws alternate on sim.chew — a 2-frame chew, not a frozen grin.
            // A calm/distant/slain dragon keeps the closed head drawn below.
            // The head rides the tilt (+ into travel); the tail sags against it.
            const hy = dy + tilt
            if (dragon.mouthOpen) {
                if (sim.chew) {
                    // Wide open — the bite frame: top jaw, bottom jaw.
                    rects.push([dx + 10, hy - 2, 10, 5])
                    rects.push([dx + 10, hy + 6, 10, 5])
                } else {
                    // Snapped shut mid-chew: both jaws close onto the gap so the
                    // mouth visibly clamps as it chews.
                    rects.push([dx + 10, hy + 1, 10, 4])
                    rects.push([dx + 10, hy + 5, 10, 4])
                }
            } else {
                // Closed mouth (not hunting)
                rects.push([dx + 10, hy + 2, 8, 6])
            }

            // Legs — a 2-frame stride while the dragon actually travels (#7574,
            // ART.md bar 2): hx/hy are the movement it made last tick (0 when
            // standing), so a standing dragon keeps its legs planted and a
            // walking one steps front-leg-forward / back-leg-back on the tick.
            const moving = dragon.hx !== 0 || dragon.hy !== 0
            const stride = moving ? (sim.tick >> 3) & 1 : 0
            rects.push([dx + 1 + (stride ? 1 : 0), dy + 16, 3, stride ? 4 : 5])
            rects.push([dx + 8 - (stride ? 1 : 0), dy + 16, 3, stride ? 5 : 4])

            // Tail — sags against the heading tilt, and while traveling sways
            // one pixel on the same step clock so the whole silhouette moves.
            const ty = dy - tilt
            const sway = moving ? ((sim.tick >> 3) & 1) : 0
            rects.push([dx - 6, ty + 10 + sway, 6, 3])
            rects.push([dx - 8, ty + 8 - sway, 3, 3])

            // Wings (flap)
            if (sim.tick % 20 < 10) {
                rects.push([dx + 2, dy - 6, 8, 4])
            } else {
                rects.push([dx + 2, dy - 4, 8, 3])
            }

            ctx.fillStyle = '#101010'
            for (const [ox, oy] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) {
                for (const [x, y, w, h] of rects) ctx.fillRect(x + ox, y + oy, w, h)
            }
            ctx.fillStyle = dragon.color
            for (const [x, y, w, h] of rects) ctx.fillRect(x, y, w, h)

            // Overlays on top, edgeless — glints, not bodies: fangs and eye.
            if (dragon.mouthOpen) {
                ctx.fillStyle = COLORS.white
                if (sim.chew) {
                    ctx.fillRect(dx + 16, hy + 3, 2, 2)
                    ctx.fillRect(dx + 16, hy + 6, 2, 2)
                } else {
                    ctx.fillRect(dx + 16, hy + 4, 2, 2)
                }
            }
            ctx.fillStyle = COLORS.white
            ctx.fillRect(dx + 12, hy + 1, 2, 2)
            ctx.fillStyle = COLORS.black
            ctx.fillRect(dx + 13, hy + 1, 1, 1)

            ctx.restore()
        }

        const drawBat = () => {
            if (sim.bat.room !== sim.room) return

            const bx = sim.bat.x, by = sim.bat.y

            // #10792 gap 2 — the bat wears the stamp law too: its rects and the
            // dangling cargo's rects (the dragon's own color, #9527) are
            // collected together, stamped true-dark at the four cardinal
            // offsets under the union, then each color painted on top. The
            // cargo's top ring row lands under the bat's body, so the carried
            // dragon hangs clean-edged without a seam where claw meets body.
            const rects = []
            const add = (x, y, w, h, color) => rects.push([x, y, w, h, color])

            // Body
            add(bx + 3, by + 3, 4, 5, COLORS.purple)

            // Wings (flap animation)
            if (sim.tick % 12 < 6) {
                add(bx, by, 3, 6, COLORS.purple)
                add(bx + 7, by, 3, 6, COLORS.purple)
            } else {
                add(bx, by + 3, 3, 4, COLORS.purple)
                add(bx + 7, by + 3, 3, 4, COLORS.purple)
            }

            // The dragon in its claws (#9527): dangling limp beneath the bat —
            // a small head-down body, white eye, the dragon's own color. Purely
            // drawn; the sim keeps the carried dragon inert at the bat's feet.
            let cargo = null
            if (sim.bat.dragon) {
                cargo = sim.dragons.find((d) => d.id === sim.bat.dragon) || null
                if (cargo) {
                    add(bx + 3, by + 8, 4, 6, cargo.color)
                    add(bx + 2, by + 14, 3, 3, cargo.color)
                }
            }

            ctx.fillStyle = '#101010'
            for (const [ox, oy] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) {
                for (const [x, y, w, h] of rects) ctx.fillRect(x + ox, y + oy, w, h)
            }
            for (const [x, y, w, h, color] of rects) {
                ctx.fillStyle = color
                ctx.fillRect(x, y, w, h)
            }

            // Eyes — glints on top, edgeless
            ctx.fillStyle = COLORS.white
            ctx.fillRect(bx + 3, by + 3, 1, 1)
            ctx.fillRect(bx + 6, by + 3, 1, 1)
            if (cargo) {
                ctx.fillStyle = COLORS.white
                ctx.fillRect(bx + 3, by + 15, 1, 1)
            }
        }

        const draw = () => {
            ctx.fillStyle = COLORS.black
            ctx.fillRect(0, 0, viewWidth, viewHeight)

            const scale = Math.min(viewWidth / GW, viewHeight / GH) * 0.95
            const offsetX = (viewWidth - GW * scale) / 2
            const offsetY = (viewHeight - GH * scale) / 2

            ctx.save()
            ctx.translate(offsetX, offsetY)
            ctx.scale(scale, scale)

            // Room background & walls
            drawRoom(ROOMS[sim.room])

            // Items in this room
            for (const item of sim.items) {
                drawItem(item)
            }

            // Carried item (draw at player position)
            if (sim.carrying) {
                const item = sim.items.find((i) => i.id === sim.carrying)
                if (item) {
                    const savedRoom = item.room
                    item.room = sim.room  // force draw
                    item.carried = false
                    drawItem(item)
                    item.room = savedRoom
                    item.carried = true
                }
            }

            // Dragons
            for (const dragon of sim.dragons) {
                drawDragon(dragon)
            }

            // Bat
            drawBat()

            // Player
            drawPlayer()
            // #9527 — the rise rite's juice: a gold ring swelling from the
            // avatar and fading over RISE_GLOW_TICKS (tick-driven, so replays
            // and screenshots stay stable). The death flash's pacing stays as
            // documented — this is the other half of the rite, not a
            // re-litigation of it.
            if (sim.riseAt != null) {
                const phase = (sim.tick - sim.riseAt) / RISE_GLOW_TICKS
                if (phase >= 0 && phase < 1) {
                    const rad = 4 + phase * 26
                    ctx.globalAlpha = 0.55 * (1 - phase)
                    ctx.strokeStyle = COLORS.gold
                    ctx.lineWidth = 2
                    ctx.strokeRect(
                        (sim.player.x + sim.player.w / 2 - rad) | 0,
                        (sim.player.y + sim.player.h / 2 - rad) | 0,
                        (rad * 2) | 0, (rad * 2) | 0)
                    ctx.globalAlpha = 1
                }
            }

            // The creator's room — "Created by Warren Robinett", the text
            // changing color continuously, per the original easter egg
            if (sim.room === R.SECRET && !isAttractMode) {
                const cols = [COLORS.red, COLORS.yellow, COLORS.green, COLORS.cyan, COLORS.purple, COLORS.white]
                ctx.fillStyle = cols[Math.floor(sim.tick / 15) % cols.length]
                ctx.font = '8px monospace'
                ctx.textAlign = 'center'
                ctx.fillText('Created by', GW / 2, GH / 2 - 8)
                ctx.fillText('Warren Robinett', GW / 2, GH / 2 + 4)
            }

            // UI overlays
            if (isAttractMode) {
                ctx.fillStyle = DIM
                ctx.fillRect(0, 0, GW, GH)
                ctx.textAlign = 'center'
                // #10792 gap 1 — the shell draws NO line of its own over the
                // frame: the title cycles inside attractFrame (bar 6, one
                // message at a time) and the picker chrome stays with it.
                for (const l of attractFrame(sim.tick, GW, GH, variant)) {
                    ctx.fillStyle = l.col
                    ctx.font = `${l.size}px monospace`
                    ctx.fillText(l.text, l.x, l.y)
                }
                // #4586 — the WATCH discoverability line moved to the DOM
                // pill stack (bottom edge of the container), where it no
                // longer clips the canvas or overlaps the SELECT GAME block.
            }

            // #1845 — the honest decline, dot-matrix green like the attract hint.
            if (declineMsg && !isAttractMode && !(sim.won || sim.dead)) {
                ctx.fillStyle = '#9fe39f'
                ctx.font = '7px monospace'
                ctx.textAlign = 'center'
                ctx.fillText(declineMsg, GW / 2, GH * 0.42)
            }

            if (sim.won) {
                ctx.fillStyle = 'rgba(0,0,0,0.5)'
                ctx.fillRect(0, 0, GW, GH)
                ctx.fillStyle = COLORS.yellow
                ctx.font = '10px monospace'
                ctx.textAlign = 'center'
                ctx.fillText('YOU WON!', GW / 2, GH / 2 - 10)
                ctx.fillStyle = COLORS.white
                ctx.font = '7px monospace'
                ctx.fillText('CHALICE RETURNED', GW / 2, GH / 2 + 6)
                ctx.fillText('PRESS ANY KEY', GW / 2, GH / 2 + 20)
            }

            if (sim.dead && sim.deathTimer <= 0) {
                ctx.fillStyle = 'rgba(0,0,0,0.5)'
                ctx.fillRect(0, 0, GW, GH)
                ctx.fillStyle = COLORS.red
                ctx.font = '10px monospace'
                ctx.textAlign = 'center'
                ctx.fillText('SLAIN BY DRAGON', GW / 2, GH / 2 - 12)
                ctx.fillStyle = COLORS.white
                ctx.font = '7px monospace'
                ctx.fillText('R — RISE IN THIS WORLD', GW / 2, GH / 2 + 2)
                ctx.fillText('ANY OTHER KEY — A NEW WORLD', GW / 2, GH / 2 + 14)
            }

            // Room name HUD
            if (!isAttractMode && !sim.won) {
                const hudRoom = ROOMS[sim.room]
                ctx.fillStyle = 'rgba(0,0,0,0.6)'
                ctx.fillRect(0, 0, GW, 10)
                ctx.fillStyle = COLORS.white
                ctx.font = '6px monospace'
                ctx.textAlign = 'left'
                ctx.fillText(hudRoom.name, 4, 7)
                // #9527 — gate-state glyph: a 6x6 mini portcullis in the
                // strip (the cart's portcullis read, phone-legible): bars
                // down in the gate colour while closed, lifted stub bars in
                // white once the rite opens it.
                if (hudRoom.gate) {
                    const open = !!sim.gateOpen[hudRoom.gateKey]
                    const gx = (GW / 2 - 3) | 0
                    ctx.fillStyle = open ? COLORS.white : hudRoom.gateColor
                    ctx.fillRect(gx, 2, 6, 1)
                    for (let i = 0; i < 3; i++) ctx.fillRect(gx + 1 + i * 2, 3, 1, open ? 2 : 5)
                }
                if (sim.carrying) {
                    ctx.textAlign = 'right'
                    const item = sim.items.find((i) => i.id === sim.carrying)
                    const label = item ? item.name : ''
                    ctx.fillText(label, GW - 4, 7)
                    // #9527 — the hand readout carries the item's own colour
                    // as a 4x4 badge with a 1px seat seam: what is in hand
                    // reads at phone size without parsing the name.
                    const wpx = ctx.measureText(label).width
                    ctx.fillStyle = item ? item.color : COLORS.white
                    ctx.fillRect((GW - 8 - wpx) | 0, 3, 4, 4)
                    ctx.fillStyle = '#101010'
                    ctx.fillRect((GW - 8 - wpx) | 0, 6, 4, 1)
                }
            }

            // #1588 room-change flash: the cart redraws a new room with a hard
            // burst. Sweep a bright band top-to-bottom and fade it across the wipe
            // window so crossing a doorway reads as a cut, not a slow dissolve.
            // Never in attract (there is no run to transition into). The phase is
            // tick-driven (no wall clock), so replays and screenshots are stable.
            if (sim.wipe && !isAttractMode) {
                const phase = (sim.tick - sim.wipeAt) / ROOM_WIPE_TICKS
                const band = 14
                const wy = phase * (GH + band) - band
                ctx.globalAlpha = 0.85 * (1 - phase)
                ctx.fillStyle = COLORS.white
                ctx.fillRect(0, wy, GW, band)
                ctx.globalAlpha = 1
            }

            ctx.restore()
        }

        // =============================================
        // GAME LOOP
        // =============================================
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

        // QA contract (#377) — scripted drives get the seeded world too.
        exposeGame({
            id: 'adventure',
            buttons: ['left', 'right', 'up', 'down', 'a'],
            reset: (s) => {
                variant = DEFAULT_VARIANT   // harness replays run the classic cart
                startRun(s >>> 0)
            },
            tick: (pad) => {
                if (isAttractMode) startRun()
                if (sim.won) return
                if (sim.dead && sim.deathTimer <= 0) return
                keys.ArrowLeft = !!pad.left
                keys.ArrowRight = !!pad.right
                keys.ArrowUp = !!pad.up
                keys.ArrowDown = !!pad.down
                dropQueued = dropQueued || !!pad.a
                update()
            },
            state: () => ({
                tick: sim.tick,
                score: sim.score,
                done: sim.won || (sim.dead && sim.deathTimer <= 0),
                seed,
                hash: stateHash(sim), // #1591: the nightly softlock detector reads state().hash —
                                     // a live world must change it every tick (see sim.js stateHash)
                variant: sim.variant, // #1572 item 3: the live SELECT GAME pick
                room: sim.room,
                carrying: sim.carrying,
                afford: sim.afford, // #1572: key whose gate the player can open from here (null otherwise)
                // #1568: live position carrier — boredomaudit's POSITION_KEYS. Without
                // x/y the audit calls a sprinting world BLIND (motion is measured, not inferred).
                x: sim.player.x,
                y: sim.player.y,
                lives: null, // the 1993 cart has no lives — one bite kills (#1473 honesty)
            }),
            canvas: () => canvas,
            // snapshot/restore omitted: the seeded rand closure is not JSON-serializable (#391).
        })

        // #1637 WATCH probes (harness-visible state of the seat)
        window.__advTest = {
            watching: () => watchingRef.current,
            watchSfx: watchSfxLog,
            watchVoiceLog: () => voiceLog.slice(), // #1845 seat-voice receipts
            declineMsg: () => declineMsg,           // #1845 canvas decline lesson
            probe: () => ({
                tick: sim.tick,
                room: sim.room,
                carrying: sim.carrying,
                x: sim.player.x,
                y: sim.player.y,
                score: sim.score,
                won: sim.won,
                dead: sim.dead,
                // #3482 advedrive: a harness-visible read of the hunters (the
                // drive needs to see what chases it; read-only, feeds nothing).
                // #3545 adds hx/hy — the heading the sprite is drawn facing.
                dragons: sim.dragons.map((d) => ({ room: d.room, x: d.x, y: d.y, mouth: d.mouthOpen, alive: d.alive, hx: d.hx, hy: d.hy })),
            }),
            press: (code) => { keys[code] = true; setTimeout(() => { keys[code] = false }, 120) },
        }

        // production report carries the seed (#1473)
        exposeFeedbackState(() => ({
            tick: sim.tick,
            score: sim.score,
            done: sim.won || (sim.dead && sim.deathTimer <= 0),
            seed: seed,
            room: sim.room,
            carrying: sim.carrying,
            x: sim.player.x, // #1568 motion carrier for the production report too
            y: sim.player.y,
        }))

        return () => {
            window.removeEventListener('resize', resize)
            window.removeEventListener('keydown', handleKeyDown)
            window.removeEventListener('keyup', handleKeyUp)
            canvas.removeEventListener('pointerdown', handleCanvasTap)
            cancelAnimationFrame(animationFrameId)
            unexposeGame()
            unexposeFeedbackState()
            delete window.__advTest
        }
    }, [])

    return (
        <div className="fixed inset-0 bg-black flex items-center justify-center p-4">
            <div ref={containerRef} className="relative border-2 border-neutral-800 rounded-lg overflow-hidden shadow-2xl shadow-neutral-900 bg-black">
                <canvas ref={canvasRef} className="block w-full h-full" />
                {/* #1637 WATCH — route.js walks the quest; any input takes over. */}
                {uiMode === 'play' && watching && <WatchToast className="absolute z-50" />}
                {/* #8595 — the play pill rides the house top-right slot, but on
                    pointer devices it fades out of the playfield until hovered or
                    focused: over a flat one-tone room the pill is the only bright
                    non-item on screen (look-page palette law), and on desktop the
                    top-right slot lands ON the room while on phones it sits in the
                    top letterbox margin. Touch keeps it always visible (no hover);
                    the Y key and the attract stack keep watch discoverable. */}
                {uiMode === 'play' && !paused && (
                    <div
                        className="absolute z-50 pointer-events-auto opacity-0 transition-opacity duration-200 hover:opacity-100 focus-within:opacity-100 [@media(hover:none)]:opacity-100"
                        style={{ top: 'calc(4.75rem + var(--sat, 0px))', right: 'calc(0.75rem + var(--sar, 0px))' }}
                    >
                        <WatchButton on={watching} />
                    </div>
                )}
                {/* #1656 — the forgotten-how-to-play tap: start AND watch, one button.
                    #4586 — watch-in-flow: the hint + pill ride a flex column in the
                    band attract.js reserves for them (0.72h -> 0.86h, #7548 look law),
                    anchored at 24% of the container like the house pattern (DigDug).
                    #11957 gap 1: the old bottom-edge anchor (pb-24) landed the pill IN
                    the pad zone — at viewports where the container reaches the screen
                    bottom the fixed pad type chip (#4323) rides up under it and the
                    WATCH pill swallowed the chip label, and on short containers the
                    stack crowded the canvas PRESS line at 0.66h. The 24% anchor keeps
                    the stack inside its reserved band: clear of PRESS above, clear of
                    the chip/pad zone below, at every viewport. */}
                {uiMode === 'attract' && !paused
                && <div className="absolute inset-x-0 bottom-[24%] z-[70] flex flex-col items-center gap-2 pointer-events-none">
                        {/* #4586 watch-in-flow — pill rides the hint stack */}
                        <span className="text-emerald-200/70 font-mono text-[11px] tracking-widest">{WATCH_ATTRACT_HINT}</span>
                        <AttractWatchButton />
                    </div>}
                {paused && <PauseOverlay game={GAMES.find(g => g.label === 'ADVENTURE')} onResume={handleResume} />}
            </div>
            <VirtualControls secondAction={{ label: 'RISE', code: 'KeyR' }} />
        </div>
    )
}

export default AdventureGame
