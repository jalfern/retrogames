import React, { useEffect, useRef } from 'react'
import { audioController } from '../../utils/AudioController'
import PauseOverlay from '../../components/PauseOverlay'
import VirtualControls from '../../components/VirtualControls'
import WatchButton, { WatchToast, AttractWatchButton } from '../../components/WatchButton'
import { isWatchKey, isTakeoverKey, playWatchStart, playWatchStop, watchSfxLog, WATCH_ATTRACT_HINT } from '../../utils/watch'
import { mountDbg, unmountDbg } from '../../utils/DebugKit'
import { GAMES } from '../../config/games'
import { exposeGame, unexposeGame, exposeFeedbackState, unexposeFeedbackState, seedFromQuery, contractHoldsLoop } from '../../utils/gameContract'
import { GW, GH, TOP_PLAT, makeRun, tickDonkeyKong, stateHash, BRACE_WIDTH, BRACE_PLATE, BRACE_PAD, barrelRideFrame, BARREL_SPEED, POPUP_LIFE, CAPTURE_TICKS, CAPTURE_GRAB_END, captureScene } from './sim.js'
import { attractFrame, DIM, PRESS } from './attract.js'
import { drawBlockText, blockWidth, textCells, ROWS } from './font.js'

// #9507 — the climb-in movie: the arcade's signature stage-one intro. DK
// takes Pauline at the tower's foot, carries her up to his home girder, she
// slides onto the top girder and calls HELP! — then he beats his chest and
// roars, and only after that do the barrels fly. Shell-side cinematic: the
// sim does not tick during the movie (the tick-0 law holds), so determinism,
// stateHash and the contract are untouched. Any input skips it (and the
// skipping press still lands); WATCH and the contract reset skip it wholly.
const INTRO_CLIMB = 150 // DK carries her from the foot girder to girder 5
const INTRO_SETTLE = 20 // she hops from his hands to her perch
const INTRO_HELP = 44   // the HELP! call, wave and all
const INTRO_ROAR = 36   // chest-beat + the roar
const INTRO_TICKS = INTRO_CLIMB + INTRO_SETTLE + INTRO_HELP + INTRO_ROAR

// DONKEY KONG — shell only since #1637 b27: canvas, sound, chrome, seat.
// The world, physics and dice live in sim.js (seeded, Node-provable by
// kongcheck); WATCH (Y) seats the proven route the sweep certifies — climb
// zigzag, barrel arcs, zero deaths — and any other key, pad push or tap
// takes over from exactly where the watcher left the runner.

// #4318 art pass — the attract title in original block capitals. macOS Chrome
// maps `monospace` to Courier, so the old fillText drew the biggest element in
// the frame in hairline serifs: out of era for a 1981-cabinet look and
// platform-dependent. The cabinet's attract letters are chunky blocks, so we
// draw our own: a 7-row bitmap per glyph at an integer cell size on the
// 224×256 world canvas (crisp through any integer-ish upscale), red with a
// dark drop-shade. Original arrangement, generated in code (docs/ART.md).
//
// #9507 — the face is promoted to ./font.js and the whole frame rides it:
// HUD, HELP!, popups, turn flash, game-over card and attract lines were all
// still `monospace` fillText — the same serif bug #4318 retired for the title.
// The wrapper below keeps the attract call's centred-on-cy geometry.
function drawBlockTitle(ctx, text, cx, cy, col, shade) {
    const p = Math.max(2, Math.min(
        Math.floor((GW * 0.9) / textCells(text)),
        Math.floor((GH * 0.15) / ROWS),
    ))
    drawBlockText(ctx, text, cx, cy - (ROWS * p) / 2, p, col, shade, 'center')
}

const DonkeyKongGame = () => {
    const canvasRef = useRef(null)
    const containerRef = useRef(null)
    const [paused, setPaused] = React.useState(false)
    const pausedRef = useRef(false)
    // The React mirrors of gs.watching / gs.attract — the sim flag is truth,
    // chrome (pill, toast, attract ▶ WATCH) reads the mirror.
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

        // =============================================
        // WORLD (fixed coordinate system 224 x 256, sim.js)
        // =============================================
        let seed = Math.floor(Math.random() * 1000000)
        let gs = makeRun(seed, { attract: true })

        const seat = () => {
            gs.watching = true
            setWatching(true)
            introTicks = 0 // the WATCH seat runs from tick 0 — no movie
            introPhaseFired = -1
            playWatchStart()
        }
        const release = (blip = true) => {
            gs.watching = false
            setWatching(false)
            if (blip) playWatchStop()
        }

        // Fresh run: seed regenerated (?seed=N wins), whole board rebuilt.
        // #9676 — `mode` picks the alternating cabinet (true = two players),
        // null keeps the mode of the game you just left (Defender #3533
        // convention — a restart never silently drops a 2P game).
        const startRun = (mode = null) => {
            const is2P = mode === null ? gs.twoP === true : mode === true
            seed = seedFromQuery(window.location.search) ?? Math.floor(Math.random() * 1000000)
            gs = makeRun(seed, { twoPlayer: is2P })
            keys.ArrowLeft = keys.ArrowRight = keys.ArrowUp = keys.ArrowDown = keys.Space = false
            setAttractUi(false)
            gs.watching = false // watch never lingers — a new run starts in your hands
            setWatching(false)
            denyFx = 0 // fresh run: no leftover juice chrome
            turnFlashUntil = 0 // #9676 — no leftover handoff flash
            noClimbCooldown = 0
            introTicks = INTRO_TICKS // #9507 — every run starts with the movie
            introPhaseFired = -1
        }

        // =============================================
        // RESIZE (the shell owns the canvas; the world is fixed 224x256)
        // =============================================
        let viewWidth = 0, viewHeight = 0
        let attractTick = 0
        // #3147: the deny answer — a small visible chevron at the runner,
        // juice-only shell state (never hashed, never counted).
        let denyFx = 0
        let noClimbCooldown = 0
        // #9676 — the seat-2 handoff flash: while it lives, the capsule names
        // whose climb the cabinet just handed over (shell juice, never hashed).
        let turnFlashUntil = 0
        // #9507 — the climb-in movie countdown (see INTRO_* above). Shell-side
        // only: the sim never ticks while it runs, so nothing below reads it.
        let introTicks = 0
        let introPhaseFired = -1 // edge trigger for the movie's audio cues
        const resize = () => {
            if (containerRef.current && canvas) {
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
        const keys = { ArrowUp: false, ArrowDown: false, ArrowLeft: false, ArrowRight: false, Space: false }

        const overStarts = () => gs.over || gs.attract

        const handleKeyDown = (e) => {
            if (e.key === '?' || (e.shiftKey && e.key === '/')) {
                const newState = !pausedRef.current
                pausedRef.current = newState
                setPaused(newState)
                return
            }
            if (pausedRef.current) return

            // WATCH (b24 law): Y toggles the route. On attract/game over it
            // starts a fresh run AND seats — the proven climb runs from tick 0.
            if (isWatchKey(e)) {
                if (gs.attract || gs.over) { startRun(); seat(); return }
                if (gs.watching) release(); else seat()
                return
            }

            // #9676 — the mode keys (Defender #3533 / Missile Command #3630
            // convention): `2` opens the cabinet's alternating two-player game,
            // `1` returns to solo. Keyboard-only per Jon's multiplayer law — the
            // pad never dispatches digits, so the phone path stays 1P.
            if ((gs.attract || gs.over) && !e.repeat && (e.code === 'Digit1' || e.code === 'Digit2')) {
                startRun(e.code === 'Digit2')
                return
            }

            // #9676 — seat 2's join (the #3630 law): the CPU yields the climb
            // to a human at the keyboard the moment a climb key lands. The key
            // falls through and drives from this tick.
            if (gs.twoP && gs.turn === 2 && gs.p2cpu && !gs.over && !gs.attract
                && (e.code === 'ArrowLeft' || e.code === 'ArrowRight' || e.code === 'ArrowUp' || e.code === 'ArrowDown' || e.code === 'Space')) {
                gs.p2cpu = false
                if (gs.watching) release() // the watcher yields the wheel they just took
                audioController.playTone(523, 0.09, 'square', 0.12)
                audioController.playTone(784, 0.12, 'square', 0.12, 0.1)
            }

            // #9507 — any other key skips the climb-in movie, and the skipping
            // press still lands (a held ArrowRight walks from the very next
            // tick). The watch key above never reaches here: Y seats from tick 0.
            if (introTicks > 0) introTicks = 0

            if (overStarts()) {
                startRun()
            }
            if (Object.prototype.hasOwnProperty.call(keys, e.code)) {
                if (gs.watching && isTakeoverKey(e)) release()
                keys[e.code] = true
            }
            if (e.code === 'ArrowUp' || e.code === 'ArrowDown' || e.code === 'Space') {
                e.preventDefault()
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
            if (introTicks > 0) { introTicks = 0; return } // #9507 — the tap skips the movie
            if (overStarts()) startRun()
            else if (gs.watching) release()
        }
        window.addEventListener('keydown', handleKeyDown)
        window.addEventListener('keyup', handleKeyUp)
        canvas.addEventListener('pointerdown', handleCanvasTap)

        // ------------------------------------------------------------------
        // EVENTS — tickDonkeyKong stamps these; the shell keeps all sound so
        // the sim stays pure enough for Node to replay it.
        // ------------------------------------------------------------------
        const applyEvents = (ev) => {
            if (ev.jump) audioController.playTone(400, 0.08, 'square')
            if (ev.jumpedBarrel) audioController.playTone(600, 0.08, 'square')
            // #3754 — the walk-past 50's voice: lower and shorter than the
            // jump-over 100's blip, so the two halves of the arcade's obstacle
            // bonus read as the bigger/smaller pair the §Scoring law says.
            if (ev.passedBarrel) audioController.playTone(500, 0.05, 'square')
            // #2018: the event set was missing DK's throw and the rungs.
            if (ev.barrel) audioController.playTone(160, 0.06, 'triangle')
            // #3641 — barrel-voice grammar: board tick, descent clicks and the
            // dangling-foot clatter, law and stamps in sim.js (never silent).
            for (const v of ev.barrelVoices || []) {
                if (v.noise) audioController.playNoise(v.dur, v.noise)
                if (v.to) audioController.playSweep(v.freq, v.to, v.dur, v.wave, v.vol)
                else audioController.playTone(v.freq, v.dur, v.wave, v.vol)
            }
            if (ev.climbed) audioController.playTone(300, 0.05, 'square')
            if (ev.hang) audioController.playTone(170, 0.06, 'square') // #3618 the last rung catches the hand
            // #3147: the climb refused — a soft ``no'' tick + a chevron,
            // throttled so holding the key doesn't machine-gun.
            if (ev.noClimb && noClimbCooldown <= 0) {
                audioController.playTone(140, 0.05, 'triangle', 0.07)
                denyFx = 10
                noClimbCooldown = 20
            }
            // Mallet voices (#2018): grab, swing, smash, shatter.
            if (ev.hammerUp) audioController.playSweep(300, 700, 0.15, 'square')
            if (ev.swing) audioController.playTone(220, 0.05, 'sawtooth')
            if (ev.hammered) audioController.playNoise(0.12, 0.3)
            if (ev.hammerDown) audioController.playSweep(500, 120, 0.2, 'sawtooth')
            if (ev.died) {
                audioController.playNoise(0.3, 0.4)
                audioController.playSweep(400, 80, 0.4, 'sawtooth')
            }
            if (ev.won) audioController.playSweep(400, 1000, 0.8, 'square')
            if (ev.extraLife) { // #9384 — the cabinet's 7,000 pays a life with a rising call
                audioController.playTone(523, 0.07, 'square')
                audioController.playTone(659, 0.07, 'square')
                audioController.playTone(784, 0.14, 'square')
            }
            // #3786 — the fuse ran out: the grab is a descending doom-sweep,
            // not the barrel-death voice (Mario was never touched — she is).
            if (ev.captured) {
                audioController.playSweep(500, 90, 0.7, 'sawtooth')
                audioController.playNoise(0.25, 0.25)
            }
            // #3796 — the fire oil's voices: the flame crackles to life at the
            // drum, and hiss — the finale drowns it.
            if (ev.fire) {
                audioController.playNoise(0.18, 0.2)
                audioController.playSweep(180, 520, 0.24, 'sawtooth', 0.12)
            }
            if (ev.fireOut) audioController.playSweep(420, 120, 0.3, 'sine', 0.10)
            // #3796 — the heart-break beat of the grab (§Plot): two descending
            // notes and a snap, once, the instant the carry starts.
            if (gs.captured && gs.captureTimer === CAPTURE_TICKS - CAPTURE_GRAB_END) {
                audioController.playTone(880, 0.06, 'square')
                audioController.playTone(587, 0.09, 'square')
                audioController.playNoise(0.1, 0.2)
            }
            // #3598 — the finale's voices: arrival sting, the rivet creak and
            // snap, and the crash of the whole tower.
            if (ev.reached) {
                audioController.playTone(880, 0.07, 'square')
                audioController.playTone(1175, 0.09, 'square')
            }
            if (ev.pull) audioController.playSweep(700, 320, 0.28, 'triangle')
            if (ev.rivet) audioController.playTone(1050, 0.06, 'square')
            if (ev.collapse) {
                audioController.playNoise(0.5, 0.35)
                audioController.playSweep(180, 45, 0.9, 'sawtooth')
            }
            // #11776 — the HELP! call is heard: the intro's own two rising tones
            // (the HELP! family) on the call window's onset, so the live call and
            // the movie's call are one voice. Quieter than the movie's — the tower
            // answers every second, and the call is hers, not the broadcast's.
            if (ev.help) {
                audioController.playTone(660, 0.09, 'square', 0.25)
                audioController.playTone(880, 0.09, 'square', 0.25, 0.12)
            }
            if (ev.over && !gs.attract && gs.watching) release(false) // the run ends in your hands (silent)
            // #9676 — P1 is out: the cabinet hands the climb to seat 2. Two
            // rising calls (the HELP! family) and the handoff flash; the CPU
            // takes the wheel until a human joins.
            if (ev.p2turn) {
                audioController.playTone(523, 0.07, 'square', 0.5)
                audioController.playTone(784, 0.12, 'square', 0.5, 0.1)
                turnFlashUntil = gs.tickN + 120
            }
            // #9519 — the over card is not a dead end: after its beat the sim
            // stamps ev.attract and the cabinet loops itself back to the demo.
            // The fresh world clears every book; any key or tap starts the run.
            if (ev.attract && !gs.attract) {
                gs = makeRun(seed, { attract: true })
                attractTick = 0
                gs.watching = false
                setWatching(false)
                setAttractUi(true) // the PRESS overlay returns, VirtualControls hide with it
            }
        }

        const heldInput = () => ({
            left: keys.ArrowLeft,
            right: keys.ArrowRight,
            up: keys.ArrowUp,
            down: keys.ArrowDown,
            jump: keys.Space,
            // #3618: the human signature. Only tagged input may mount a broken
            // half-ladder — the WATCH seat's candidates arrive untagged and the
            // doctrine "the seat never trusts a broken rung" stays in the sim.
            human: true,
        })

        // =============================================
        // DRAWING (arcade palette; the world is read-only out here)
        // =============================================
        const COL_GIRDER = '#d03030'    // red girders
        const COL_LADDER = '#00ffff'    // cyan ladders
        const COL_BG = '#000000'

        // #5313 art pass — the tower stands on a night construction site, not in
        // a void: a graded sky, sparse stars, silhouetted skyline blocks and a
        // tower crane behind the girders. Pure draw-side (the sim never reads
        // it) and every shape is a hand-placed constant — deterministic, no RNG
        // at draw time. All tones sit within a step of black so the red girders
        // and cyan ladders keep every bit of their contrast (docs/ART.md bar 3:
        // a gradient sky, not a flat fill; original arrangement, generated in
        // code — nothing borrowed from any cabinet's artwork). #11671 round 2:
        // the five top-band stars lift one step (#1a2030 -> #1f2739) so they
        // still read against the brighter zenith the raised grade opens.
        // #12792 art pass: the zenith opens two notches (#151d31 -> #1b2745),
        // so the whole top band lifts one step with it (#1f2739 -> #2a3654,
        // #232a3d -> #2f3b5a, #2a3147 -> #364266) — the round-2 law again: a
        // star that does not out-read its own sky is a hole, not a light.
        const BACKDROP_STARS = [
            [12, 18, '#2f3b5a'], [34, 42, '#2a3654'], [58, 10, '#364266'],
            [86, 64, '#2a3654'], [104, 28, '#2f3b5a'], [132, 86, '#2a3654'],
            [150, 16, '#364266'], [176, 52, '#2a3654'], [198, 24, '#2f3b5a'],
            [214, 70, '#2a3654'], [24, 96, '#1a2030'], [70, 110, '#161c2a'],
            [120, 120, '#161c2a'], [168, 104, '#161c2a'], [206, 130, '#161c2a'],
            [44, 140, '#141926'], [96, 150, '#141926'], [186, 160, '#141926'],
        ]
        // Skyline: low silhouetted blocks rising from the site floor, a few warm
        // windows each — the city the site stands in, one step off the void.
        // #11671 round 5: the window step lifts one notch (#4d3414 -> #63441a,
        // #35250e -> #473213) — the old pair sat a step under the sodium pool's
        // own floor heat and read as blank at play scale — and every block now
        // carries one roof-edge light row, the pool's warm light wrapping each
        // roofline so the band's upper half separates from the sky instead of
        // muddying into it. Draw-only: the sim never reads these tones.
        const BACKDROP_BLOCKS = [
            [2, 196, 26, 60], [30, 214, 16, 42], [150, 226, 20, 30],
            [180, 220, 14, 36], [196, 188, 26, 68],
        ]
        // #12778 art pass (round 8): the unlit pair lifted one notch
        // (#473213 -> #56401c) — at ~2.5-5 device px per world px the old
        // pair sat a step under the sodium pool's own floor heat and read as
        // blank slabs (the round-5 lesson, one step further: the cornice only
        // lands if the windows inside the block land with it). Still a step
        // under the girder red; draw-only.
        const BACKDROP_WINDOWS = [
            [8, 204, '#63441a'], [14, 212, '#56401c'], [20, 222, '#63441a'],
            [6, 232, '#56401c'], [34, 222, '#56401c'], [156, 232, '#56401c'],
            [184, 228, '#56401c'], [202, 196, '#63441a'], [208, 208, '#56401c'],
            [214, 220, '#63441a'], [198, 232, '#56401c'],
        ]
        const drawBackdrop = () => {
            // #10661 art pass: the grade gets a visible step — the old stops sat
            // within a hair of black, so the upscale flattened them and the sky
            // read as dead field. Still dark enough that the red girders and
            // cyan ladders keep every bit of their contrast (docs/ART.md bar 3).
            // #11671 round 2: the #10661 step still landed in the bottom third
            // (the sodium pool), so above the mid girders the sky read as one
            // flat navy field at play scale. The midpoint rises to 0.42 and the
            // zenith opens a step brighter, so the steep part of the grade now
            // crosses mid-screen; the horizon deepens a hair to hand the frame
            // to the pool. Draw-only — the sim never reads these tones.
            // #12792 art pass (the round-9 lesson): the raised grade still read
            // as one navy field above the mid girders at play scale — the
            // zenith-to-mid delta was ~0.007 relative luminance, under the
            // upscale's flattening. The step's contrast gets one more notch:
            // the zenith opens two notches (#151d31 -> #1b2745) and the mid
            // stop deepens one (#0b101d -> #090e1a), so the steep part of the
            // grade is a visible band instead of a whisper. The hottest sky
            // tone still sits under the sodium pool's own floor heat (#402a0e),
            // and the girder red (#d03030) and ladder cyan (#00ffff) keep
            // several times their contrast (docs/ART.md bar 3). The five
            // top-band stars lift with the brighter zenith (#11671 round 2's
            // law, one step further) or they would drown in it.
            const grad = ctx.createLinearGradient(0, 0, 0, GH)
            grad.addColorStop(0, '#1b2745')
            grad.addColorStop(0.42, '#090e1a')
            grad.addColorStop(1, '#060910')
            ctx.fillStyle = grad
            ctx.fillRect(0, 0, GW, GH)
            for (const [sx, sy, sc] of BACKDROP_STARS) {
                ctx.fillStyle = sc
                ctx.fillRect(sx, sy, 1, 1)
            }
            // #8119 pass: a sodium site-glow band behind the skyline — the city
            // lights the haze the site stands in, so the blocks and crane
            // silhouette against it instead of dissolving into the void. Warm,
            // still within a step of black: the girders keep every bit of
            // contrast (docs/ART.md bar 3).
            // #10661 art pass: the pool reads — the old end stop (#1a1207) was a
            // smudge at play scale, so the floor band stayed the murkiest third
            // of the frame. Warm sodium, but the girder red (#d03030) and the
            // ladder cyan stay several times brighter than the hottest tone.
            const glow = ctx.createLinearGradient(0, GH - 96, 0, GH)
            glow.addColorStop(0, 'rgba(0,0,0,0)')
            glow.addColorStop(0.55, '#241708')
            glow.addColorStop(1, '#402a0e')
            ctx.fillStyle = glow
            ctx.fillRect(0, GH - 96, GW, 96)
            ctx.fillStyle = '#1f2836'
            for (const [bx, by, bw, bh] of BACKDROP_BLOCKS) ctx.fillRect(bx, by, bw, bh)
            // #12778 art pass (round 8): the round-5 row was ONE 1px #4a3d28
            // line, but at the block-top heights (y=188-226) the backdrop is the
            // sodium glow ramp (#241708 -> #402a0e), not the sky — warm on warm,
            // the row blended into it and the band kept reading as flat slabs on
            // a dead wash at play scale (third round chasing #10661 / #11671 r5).
            // The roofline is now a two-row lit cornice in the pool's own tones
            // (#63441a cap over #4a3d28 body): the cap is a clear step brighter
            // than both the glow above and the silhouette below, so every
            // roofline reads as a lit edge at cabinet and phone scale. Both
            // tones already live in the palette and stay a step under the
            // girder red, so the steel and ladders keep every bit of their
            // contrast (draw-only — the sim never reads these tones).
            ctx.fillStyle = '#4a3d28'
            for (const [bx, by, bw] of BACKDROP_BLOCKS) ctx.fillRect(bx, by + 1, bw, 1)
            ctx.fillStyle = '#63441a'
            for (const [bx, by, bw] of BACKDROP_BLOCKS) ctx.fillRect(bx, by, bw, 1)
            for (const [wx, wy, wc] of BACKDROP_WINDOWS) {
                ctx.fillStyle = wc
                ctx.fillRect(wx, wy, 1, 2)
            }
            // Tower crane, top right: mast, jib over the site, hook cable. Two
            // pixels of silhouette — depth, not decoration.
            ctx.fillStyle = '#283243'
            ctx.fillRect(208, 26, 2, 4)   // apex
            ctx.fillRect(208, 30, 2, 120) // mast
            ctx.fillRect(184, 32, 38, 2)  // jib
            ctx.fillRect(220, 34, 4, 4)   // counterweight
            ctx.fillRect(190, 34, 1, 16)  // cable
            ctx.fillRect(189, 50, 3, 2)   // hook
        }

        const drawGirder = (p, dy = 0, tilt = 0) => {
            const cx = p.x + p.w / 2
            ctx.save()
            if (dy || tilt) {
                ctx.translate(cx, p.y + dy)
                if (tilt) ctx.rotate(tilt)
                ctx.translate(-cx, -p.y)
            }
            ctx.fillStyle = COL_GIRDER
            // Riveted steel girder (#5956): continuous horizontal bands, not
            // offset courses — lit top edge, flange body, shadowed web with a
            // bolted joint and rivet head per segment, shadow line, dark bottom
            // flange. Reads as structural steel at a glance (ART.md bar 3).
            const segW = 8
            for (let bx = p.x; bx < p.x + p.w; bx += segW) {
                const by = p.y + p.slope * (bx - p.x)
                const bw = Math.min(segW, p.x + p.w - bx)
                const end = bx + bw >= p.x + p.w - 0.01
                ctx.fillStyle = '#ffa090'   // lit top edge of the flange
                ctx.fillRect(bx, by, bw, 1)
                ctx.fillStyle = COL_GIRDER  // top flange body
                ctx.fillRect(bx, by + 1, bw, 2)
                ctx.fillStyle = '#701515'   // web, in shadow — a full step below
                ctx.fillRect(bx, by + 3, bw, 2)   // the flange, so the band
                ctx.fillStyle = '#480b0b'   // separates at play scale (#9507)
                ctx.fillRect(bx, by + 5, bw, 1)
                ctx.fillStyle = '#5a0f0f'   // bottom flange, the deepest red
                ctx.fillRect(bx, by + 6, bw, 2)
                if (!end) {
                    ctx.fillStyle = '#360707' // bolted joint at each segment end
                    ctx.fillRect(bx + bw - 1, by + 1, 1, 6)
                    ctx.fillStyle = '#f07060' // rivet head beside the joint
                    ctx.fillRect(bx + bw - 2, by + 1, 1, 1)
                }
            }
            ctx.restore()
        }

        // #3598 — the rivets ride her girder: bright cross-studs until the
        // yank takes them; the pulled hole stays dark in the steel.
        const drawRivets = () => {
            if (gs.collapse > 0) return // all out already — the steel is on its way down
            for (const r of gs.rivets) {
                if (r.pulled) {
                    ctx.fillStyle = '#401010'
                    ctx.fillRect(r.x - 2, 49, 4, 3)
                } else {
                    ctx.fillStyle = '#ffd800'
                    ctx.fillRect(r.x - 2, 48, 4, 4)
                    ctx.fillStyle = '#fff8b0'
                    ctx.fillRect(r.x - 1, 49, 2, 2)
                }
            }
        }

        // #3598 — the two top girders lose their grip when the last rivet
        // goes: they tilt away from each other and drop out of the picture.
        const girderCrash = (i) => {
            if (gs.collapse <= 0 || (i !== 5 && i !== 6)) return [0, 0]
            const k = gs.collapse
            return [k * k * 0.012, (i === 6 ? 1 : -1) * Math.min(0.32, k * 0.004)]
        }

        const drawLadder = (l) => {
            ctx.fillStyle = COL_LADDER
            // #3622 — corner ladders hang off the girder end on a brace; the
            // arcade's end-of-girder ladders bolted to the last metre of steel.
            if (l.braceFrom) {
                ctx.strokeStyle = COL_LADDER
                ctx.lineWidth = BRACE_WIDTH
                ctx.beginPath()
                ctx.moveTo(l.braceFrom.x - 3, l.braceFrom.y + 2)
                ctx.lineTo(l.x - 3, l.yTop + 2)
                ctx.moveTo(l.braceFrom.x + 3, l.braceFrom.y + 2)
                ctx.lineTo(l.x + 3, l.yTop + 2)
                ctx.stroke()
                // #3651 — bolted anchors: a gusset plate under the girder at the
                // anchor and a foot pad at the ladder head, so the "this ladder
                // belongs to that girder" story reads at a glance on a phone.
                // Dark holes in the plates ride the same rivet idiom the girders
                // use. Purely visual — the physics never reads them.
                ctx.fillStyle = COL_LADDER
                ctx.fillRect(l.braceFrom.x - BRACE_PLATE.w / 2, l.braceFrom.y + 1, BRACE_PLATE.w, BRACE_PLATE.h)
                ctx.fillRect(l.x - BRACE_PAD.w / 2, l.yTop + 1, BRACE_PAD.w, BRACE_PAD.h)
                ctx.fillStyle = '#00707d' // holes: cyan in the shadow tone of the rail
                ctx.fillRect(l.braceFrom.x - 1, l.braceFrom.y + 2, 2, 2)
                ctx.fillRect(l.x - 1, l.yTop + 2, 2, 2)
                ctx.fillStyle = COL_LADDER // the uprights and rungs below draw in rail colour
            }
            // #3618 half-rungs: a broken ladder is drawn as what it is — the
            // span survives from its base to breakY, the rungs above are gone,
            // two snapped upright stubs mark where they broke.
            const topY = l.broken ? l.breakY : l.yTop
            // Uprights — light from the left: the left rail lit, the right rail
            // in shadow, so the pair reads as two tubes of steel and not one
            // band of flat cyan (#9507 art pass, play-scale legibility).
            ctx.fillStyle = '#8fffff'
            ctx.fillRect(l.x - 4, topY, 1.5, l.yBot - topY)
            ctx.fillStyle = '#00aebc'
            ctx.fillRect(l.x + 3, topY, 1.5, l.yBot - topY)
            if (l.broken) {
                ctx.fillStyle = '#8fffff'
                ctx.fillRect(l.x - 4, l.breakY - 3, 1.5, 3)
                ctx.fillStyle = '#00aebc'
                ctx.fillRect(l.x + 3, l.breakY - 2, 1.5, 2)
            }
            // Rungs — lit body over a shaded underside: each rung is a bar of
            // steel the foot lands on, not a line of light (#9507).
            for (let ry = topY + 4; ry < l.yBot; ry += 6) {
                ctx.fillStyle = '#00e0ee'
                ctx.fillRect(l.x - 4, ry, 8.5, 1)
                ctx.fillStyle = '#007d8c'
                ctx.fillRect(l.x - 4, ry + 1, 8.5, 0.5)
            }
            if (l.broken) { // the last rung
                ctx.fillStyle = '#00e0ee'
                ctx.fillRect(l.x - 4, l.breakY, 8.5, 1)
                ctx.fillStyle = '#007d8c'
                ctx.fillRect(l.x - 4, l.breakY + 1, 8.5, 0.5)
            }
        }

        const drawHammerItem = (h) => {
            if (h.taken) return
            const tw = Math.floor(gs.tickN / 20) % 2 // idle twinkle so it reads as a pickup
            // #11671 round 6 — the round-4 critique's gap #3: the mallet read
            // as a white T-blob on a post, a sign, not a power-up. Same halo
            // idiom and same anchors as #5994, but the head is now a barrel —
            // cap and bottom rows step one pixel in at each end over a
            // mid-gray body under a lit top face, the deep cheek and shadowed
            // bottom keep the light reading from ABOVE, and the twinkle rides
            // a corner glint instead of the whole fill (no flashing blob).
            // The handle is its own wood form: lit front edge, a seat shadow
            // where the head lands, the grip band and a butt block inside the
            // halo — four cues that say grip, not post. Draw-only: footprint,
            // anchors, sim hitboxes and shelf geometry untouched.
            const OUT = '#401404'
            const WOOD = '#c88040', WOOD_L = '#e8a860', WOOD_D = '#8a5020'
            const STEEL = '#a8a8a8', STEEL_L = '#e0e0e0', STEEL_D = '#606060'
            const GLINT = tw ? '#ffffff' : '#c8c8c8'
            const box = (x, y, w, h, c) => { ctx.fillStyle = c; ctx.fillRect(x, y, w, h) }
            // Halos first: handle, then head.
            box(h.x - 2, h.y, 4, 10, OUT)
            box(h.x - 6, h.y - 4, 12, 7, OUT)
            // Handle (wood): lit edge, seat shadow, grip band, butt block.
            box(h.x - 1, h.y + 1, 2, 8, WOOD)
            box(h.x - 1, h.y + 1, 1, 8, WOOD_L)
            box(h.x - 1, h.y + 2, 2, 1, WOOD_D)
            box(h.x - 1, h.y + 5, 2, 1, WOOD_D)
            box(h.x - 2, h.y + 8, 4, 1, WOOD)
            box(h.x - 2, h.y + 8, 1, 1, WOOD_L)
            // Head: barrel — 8-wide cap and bottom rows over the 10-wide body.
            box(h.x - 4, h.y - 3, 8, 1, STEEL_L) // lit top face
            box(h.x - 5, h.y - 2, 10, 3, STEEL) // body
            box(h.x + 3, h.y - 2, 2, 3, STEEL_D) // deep right cheek
            box(h.x - 4, h.y + 1, 8, 1, STEEL_D) // shadowed bottom row
            box(h.x - 4, h.y - 2, 2, 1, GLINT) // corner glint, twinkles
        }

        const drawOilBarrel = () => {
            // #6601 art pass — the drum was the last flat-fill sprite left on
            // the tower: one blue rectangle, two cyan stripes and a 5px
            // monospace "OIL" (the same font problem #4318 retired on the
            // block title). Era fix: an outlined steel drum — 1px dark halo,
            // two-tone blue body with a lit column and deep flank, riveted
            // hoops, block pixel lettering with a drop shadow, and a layered
            // amber flame on the old two-frame cadence. The hazard reads as
            // hardware, not a UI chip. Geometry unchanged: same 16×20 body at
            // (8, 224), same flame zone above the lid; gs and the dice stream
            // are untouched.
            const ox = 8, oy = 224
            const box = (x, y, w, h, c) => { ctx.fillStyle = c; ctx.fillRect(x, y, w, h) }
            const OUT = '#002244'    // near-black navy halo
            const BODY = '#0077e6'   // steel blue (hue family kept)
            const BODY_L = '#33aaff' // lit column + hoop shine
            const BODY_D = '#004c99' // deep flank
            const RIVET = '#bfe8ff'  // rivet glint
            // Halo first, then the body: deep right flank over the base, lit
            // column left-of-centre — the cylinder turns away from the light.
            box(ox - 1, oy - 1, 18, 22, OUT)
            box(ox, oy, 16, 20, BODY)
            box(ox + 12, oy, 4, 20, BODY_D)
            box(ox + 2, oy + 1, 5, 19, BODY_L)
            // Lid: bright top edge, then the body proper.
            box(ox, oy, 16, 1, '#66ccff')
            // Riveted hoops: dark seat line, shine row, two glints each.
            for (const hy of [oy + 4, oy + 14]) {
                box(ox, hy, 16, 1, OUT)
                box(ox, hy + 1, 16, 1, BODY_L)
                box(ox + 3, hy + 1, 1, 1, RIVET)
                box(ox + 11, hy + 1, 1, 1, RIVET)
            }
            // "OIL" in block pixels — 3×5 letters, drop shadow first so the
            // white reads on any blue behind it.
            const GLYPHS = {
                O: ['###', '#.#', '#.#', '#.#', '###'],
                I: ['###', '.#.', '.#.', '.#.', '###'],
                L: ['#..', '#..', '#..', '#..', '###'],
            }
            const letter = (ch, lx, ly, c) => {
                const g = GLYPHS[ch]
                for (let r = 0; r < 5; r++) {
                    for (let col = 0; col < 3; col++) {
                        if (g[r][col] === '#') box(lx + col, ly + r, 1, 1, c)
                    }
                }
            }
            const ly = oy + 7
            for (const [ch, lx] of [['O', ox + 3], ['I', ox + 7], ['L', ox + 11]]) {
                letter(ch, lx + 1, ly + 1, '#003a75') // shadow
                letter(ch, lx, ly, '#f4faff')         // face
            }
            // Fire flicker — same two-frame cadence as before, now layered:
            // outer orange, mid amber, yellow core, a side lick that swaps
            // sides with the cadence. Pixel runs, not flat blocks.
            const frameA = gs.tickN % 10 < 5
            const ORANGE = '#ff6600', AMBER = '#ffaa00', CORE = '#ffff66'
            const runs = frameA ? [
                [oy - 6, ox + 7, 2, ORANGE], [oy - 5, ox + 6, 4, ORANGE],
                [oy - 4, ox + 6, 4, ORANGE], [oy - 3, ox + 5, 6, ORANGE],
                [oy - 2, ox + 5, 6, ORANGE], [oy - 1, ox + 4, 8, ORANGE],
                [oy - 4, ox + 11, 2, ORANGE], [oy - 3, ox + 12, 2, ORANGE],
                [oy - 2, ox + 11, 2, ORANGE],
                [oy - 4, ox + 7, 2, AMBER], [oy - 3, ox + 6, 4, AMBER],
                [oy - 2, ox + 6, 4, AMBER], [oy - 1, ox + 5, 6, AMBER],
                [oy - 3, ox + 7, 2, CORE], [oy - 2, ox + 7, 2, CORE],
                [oy - 1, ox + 6, 4, CORE],
            ] : [
                [oy - 6, ox + 6, 2, ORANGE], [oy - 5, ox + 5, 4, ORANGE],
                [oy - 4, ox + 5, 4, ORANGE], [oy - 3, ox + 4, 6, ORANGE],
                [oy - 2, ox + 4, 6, ORANGE], [oy - 1, ox + 4, 7, ORANGE],
                [oy - 3, ox + 10, 2, ORANGE], [oy - 2, ox + 10, 2, ORANGE],
                [oy - 3, ox + 5, 4, AMBER], [oy - 2, ox + 5, 4, AMBER],
                [oy - 1, ox + 4, 5, AMBER],
                [oy - 2, ox + 6, 2, CORE], [oy - 1, ox + 5, 3, CORE],
            ]
            for (const [ry, rx, rw, c] of runs) box(rx, ry, rw, 1, c)
        }

        const drawDK = (atX, atY, pose) => {
            // DK position: on 6th platform (index 5), left side. The optional
            // overrides (#9507) let the climb-in movie pose him at a free spot
            // — pose 2/3 are the carry-climb frames; undefined keeps the run.
            const dkPlat = gs.platforms[5]
            const dkX = atX !== undefined ? atX : 16
            // #3598 — when the girders go, the ape goes with them: he drops
            // off the tower onto the barrel pile below (dkFall, sim-owned).
            const dkY = atY !== undefined ? atY
                : (dkPlat ? dkPlat.y + dkPlat.slope * (dkX + 14 - dkPlat.x) : 72) - 28 + gs.dkFall
            const dkAnimFrame = pose !== undefined ? pose : Math.floor(gs.tickN / 16) % 2 // chest-beat cadence
            const s = 1 // pixel scale

            // #5649 art pass — DK was a flat fill: era shading gives him a 1px
            // dark outline, two-tone fur (lit crown/near flank, deep belly/far
            // flank) and a tan chest. #11671 pass — the base fur read neon
            // orange at play scale; the ape is brown now (deeper base, less
            // neon lit tone), the chest lost its armor-plate corners for tucked
            // ones + a lower shadow, the brow steps down angry at the inner
            // ends, and every fist carries a knuckle shade. Same anchors the
            // sim poses read (#3598 drop, #3796 grab) — geometry unchanged.
            const box = (x, y, w, h, c) => {
                ctx.fillStyle = c
                ctx.fillRect(dkX + x * s, dkY + y * s, w * s, h * s)
            }
            const OUT = '#38120a'    // near-black outline
            const FUR = '#9c4a12'    // ape fur — brown, not neon orange
            const FUR_L = '#c06a24'  // lit crown + near flank
            const FUR_D = '#6e3008'  // belly shade + far flank
            const SKIN = '#e09858'   // chest + fists
            const SKIN_D = '#b87838' // chest lower shadow + knuckles

            // Outlined silhouette: head, torso, legs — each with a 1px halo.
            box(5, -1, 18, 12, OUT)
            box(3, 7, 22, 14, OUT)
            box(5, 19, 8, 8, OUT)
            box(15, 19, 8, 8, OUT)
            // Torso + head
            box(4, 8, 20, 12, FUR)
            box(6, 0, 16, 10, FUR)
            // Two-tone fur: crown light, near flank light, belly + far flank deep
            box(6, 0, 16, 2, FUR_L)
            box(4, 8, 3, 10, FUR_L)
            box(4, 17, 20, 3, FUR_D)
            box(21, 8, 3, 9, FUR_D)
            // Fur strokes on the lit near flank so it is not a flat column
            box(5, 11, 1, 2, FUR_D)
            box(5, 15, 1, 2, FUR_D)
            // Tan chest: corners tucked so it reads as fur-wrapped muscle,
            // lit upper edge, shadowed lower edge (#11671)
            box(10, 10, 8, 6, SKIN)
            box(9, 11, 10, 4, SKIN)
            box(10, 10, 8, 1, '#f0b070')
            box(9, 15, 10, 1, SKIN_D)
            // Brow — one flat bar read as sunglasses; stepped down at the
            // inner ends for an angry set (#11671)
            box(8, 2, 12, 1, '#000000')
            box(11, 3, 2, 1, '#000000')
            box(15, 3, 2, 1, '#000000')
            // Face
            box(8, 4, 12, 5, SKIN)
            // Eyes
            box(10, 4, 3, 2, '#ffffff')
            box(16, 4, 3, 2, '#ffffff')
            box(11, 4, 1.5, 2, '#000000')
            box(17, 4, 1.5, 2, '#000000')
            // Nostrils + mouth
            box(11, 6, 1, 1, OUT)
            box(14, 6, 1, 1, OUT)
            box(12, 7, 6, 1.5, '#000000')

            // Arms: fur with an outlined edge, tan fists with a knuckle shade.
            const arm = (x, y, w, h, fx, fy, fw, fh) => {
                box(x - 1, y - 1, w + 2, h + 2, OUT)
                box(fx - 1, fy - 1, fw + 2, fh + 2, OUT)
                box(x, y, w, h, FUR)
                box(fx, fy, fw, fh, SKIN)
                box(fx, fy + fh - 1, fw, 1, SKIN_D)
            }
            if (gs.dkThrowing) {
                // Throwing pose: arms forward
                arm(22, 8, 6, 4, 27, 8, 3, 4)
                arm(-2, 10, 6, 4, -4, 10, 3, 4)
            } else if (dkAnimFrame === 0) {
                // Beat chest pose 1 — mid-strike (#11671 round 4): the old
                // frame held both arms straight out horizontal at shoulder
                // height with the fists at the ends, so half of every idle
                // cycle the ape's signature beat read as a T-pose shrug.
                // Elbows in, fists at the chest edges a row apart — the
                // strike answers the recovery frame below. Draw-local via
                // arm(); the body anchors the sim reads are untouched.
                arm(2, 7, 4, 5, 5, 10, 4, 3)
                arm(20, 7, 4, 5, 17, 11, 4, 3)
            } else if (dkAnimFrame === 1) {
                // Beat chest pose 2
                arm(0, 6, 4, 6, 0, 11, 4, 3)
                arm(22, 6, 4, 6, 22, 11, 4, 3)
            } else if (dkAnimFrame === 2) {
                // Carry-climb A (intro movie #9507): arms raised overhead,
                // she rides on the fists.
                arm(3, -7, 4, 8, 3, -11, 4, 4)
                arm(19, -7, 4, 8, 19, -11, 4, 4)
            } else {
                // Carry-climb B: the arms pump through the climb
                arm(1, -5, 4, 8, 1, -9, 4, 4)
                arm(21, -5, 4, 8, 21, -9, 4, 4)
            }
            // #3796 — the grab: when the fuse hits zero the ape's arm REACHES
            // across and the hand closes (captureScene drives it; the old pose
            // was chest-beat luck).
            if (gs.captureTimer > 0) {
                const sc = captureScene(gs.captureTimer)
                if (sc) {
                    const reach = Math.round(sc.arm * 30)
                    box(21, 6, reach + 3, 9, OUT)
                    box(22, 8, reach, 4, FUR)
                    box(22 + reach - 3, 7, 4, 6, FUR_D)
                }
            }
            // Legs + foot shade
            box(6, 20, 6, 6, FUR)
            box(16, 20, 6, 6, FUR)
            box(6, 24, 6, 2, FUR_D)
            box(16, 24, 6, 2, FUR_D)
        }

        const drawPauline = (atX, atY, over) => {
            const topPlat = gs.platforms[6]
            const px = topPlat ? topPlat.x + topPlat.w / 2 - 4 : 108
            const base = topPlat ? topPlat.y + topPlat.slope * (px + 4 - topPlat.x) - 20 : 28
            // #3598 — when the tower goes she rides down to a lower girder and
            // waits there: the ape takes the fall, she just lost her perch.
            const g4 = gs.platforms[4]
            const landY = g4 ? g4.y + g4.slope * (px + 4 - g4.x) - 16 : 112
            const py = gs.collapse > 0
                ? base + Math.min(landY - base, gs.collapse * gs.collapse * 0.006)
                : base
            // #3786/#3796 — the capture: the counter hit zero and the ape
            // takes her. The old straight slide cut through the x=100 ladder's
            // rung column mid-flight; captureScene (#3796) scripts the grab as
            // reach → drag along the girder (above every rung top) → carry down
            // at the girders' left end. Her call cuts off the instant the arm
            // is out.
            const scene = captureScene(gs.captureTimer)
            let gx = scene ? scene.px : px
            let gy = scene ? scene.py : py
            // #9507 — the intro movie poses her at free coordinates (in his
            // hands, mid-hop to the perch); undefined keeps the run geometry.
            if (atX !== undefined) gx = atX
            if (atY !== undefined) gy = atY
            // #5649 art pass — she was a flat pink triangle with pink hair.
            // #8984 pass — the triangle still read as a traffic cone at play
            // scale: the dark hair vanished into the void so the head floated,
            // the dress had no body, and the 1px calling arm disappeared.
            // Rebuilt as a person in the same idiom: hair with a lit rim so the
            // head separates from the black, bodice → pinched waist → flared
            // skirt with a bright hem, and a two-frame wave on a 2px raised arm
            // (ART.md bar 2). Visual only — footprint, capture scene and sim
            // untouched.
            // #9507 — `over` lets the movie drive the call and the wave clock
            // (the sim never ticks during it); undefined keeps the run rules.
            const calling = over ? !!over.help
                : (gs.tickN % 60 < 40 && gs.collapse === 0 && !scene)
            const wave = over ? (over.wave || 0) : Math.floor(gs.tickN / 12) % 2
            const DRESS = '#ff88aa'
            const DRESS_D = '#c85078'
            const DRESS_L = '#ffb8cc'
            const HAIR = '#3a1c08'
            const HAIR_L = '#7a4418' // lit rim: the head must not melt into the void
            const SKIN = '#e8a060'
            const SKIN_D = '#b06830'
            const OUT = '#401020'
            // Outlined silhouette grown 1px behind the body: head/hair halo,
            // then the dress flare.
            ctx.fillStyle = OUT
            ctx.fillRect(gx, gy - 4, 8, 10)
            // Raised-arm sleeve: the halo grows 1px around the whole wave
            // column and is laid down with the silhouette, so the arm reads as
            // sheathed in the outline instead of a frame floating beside her
            // head (#8984 zoom pass).
            if (calling) ctx.fillRect(gx + 6, gy - 4, 4, 10)
            ctx.beginPath()
            ctx.moveTo(gx + 1, gy + 4)
            ctx.lineTo(gx - 2, gy + 18)
            ctx.lineTo(gx + 10, gy + 18)
            ctx.lineTo(gx + 7, gy + 4)
            ctx.closePath()
            ctx.fill()
            // Hair: dark cap with a lit top rim, locks down both sides.
            ctx.fillStyle = HAIR
            ctx.fillRect(gx + 1, gy - 3, 6, 3)
            ctx.fillRect(gx, gy, 1, 6)
            ctx.fillRect(gx + 7, gy, 1, 6)
            ctx.fillStyle = HAIR_L
            ctx.fillRect(gx + 1, gy - 3, 6, 1)
            // Face: eyes, mouth, jaw shade at the corners only (a full shade
            // row read as a beard at 4x).
            ctx.fillStyle = SKIN
            ctx.fillRect(gx + 1, gy, 6, 4)
            // #11671 round 3 — the hairline (gap #3): one shadow row where the
            // cap meets the forehead, so the dark hair and the lit face separate
            // as two forms instead of a dark mass melting into a flat tan blob.
            // The corners-only jaw lesson stands; this row is the bangs' shadow,
            // not a beard — it sits above the eyes, inside the hair pillars.
            ctx.fillStyle = SKIN_D
            ctx.fillRect(gx + 1, gy, 6, 1)
            ctx.fillStyle = SKIN_D
            ctx.fillRect(gx + 1, gy + 3, 1, 1)
            ctx.fillRect(gx + 6, gy + 3, 1, 1)
            ctx.fillStyle = OUT
            ctx.fillRect(gx + 2, gy + 1, 1, 1)
            ctx.fillRect(gx + 5, gy + 1, 1, 1)
            ctx.fillRect(gx + 3, gy + 3, 2, 1)
            // Bodice: shoulders, shaded right half, then the pinched waist.
            ctx.fillStyle = DRESS
            ctx.fillRect(gx + 1, gy + 4, 6, 3)
            ctx.fillStyle = DRESS_D
            ctx.fillRect(gx + 5, gy + 4, 2, 3)
            ctx.fillStyle = DRESS
            ctx.fillRect(gx + 2, gy + 7, 4, 2)
            // Skirt: flared to the hem, shaded right half, bright hem line.
            ctx.fillStyle = DRESS
            ctx.beginPath()
            ctx.moveTo(gx + 2, gy + 9)
            ctx.lineTo(gx - 1, gy + 17)
            ctx.lineTo(gx + 9, gy + 17)
            ctx.lineTo(gx + 6, gy + 9)
            ctx.closePath()
            ctx.fill()
            ctx.fillStyle = DRESS_D
            ctx.beginPath()
            ctx.moveTo(gx + 4, gy + 9)
            ctx.lineTo(gx + 4, gy + 17)
            ctx.lineTo(gx + 9, gy + 17)
            ctx.lineTo(gx + 6, gy + 9)
            ctx.closePath()
            ctx.fill()
            ctx.fillStyle = DRESS_L
            ctx.fillRect(gx - 1, gy + 16, 10, 1)
            // Arms: left at her side; right raised in a two-frame wave while
            // she calls — its own halo so the skin never eats the outline.
            ctx.fillStyle = SKIN
            ctx.fillRect(gx, gy + 5, 1, 4)
            if (calling) {
                // Rooted at the shoulder (bodice row gy+4); the wave is the
                // hand pumping between two heights, not a floating slab.
                ctx.fillStyle = SKIN
                if (wave) ctx.fillRect(gx + 7, gy - 3, 2, 8) // hand high
                else ctx.fillRect(gx + 7, gy - 1, 2, 6) // hand pumps down mid-wave
            } else {
                ctx.fillStyle = SKIN
                ctx.fillRect(gx + 7, gy + 5, 1, 4)
            }
            // HELP text — she stops calling once the tower itself is answering
            // (#3786: or once the counter has paid — the arm being out is the
            // #3796 "he has her" cue that cuts the call off).
            if (calling) {
                // #9507 — the call is video text now, not a serif caption.
                drawBlockText(ctx, 'HELP!', gx + 4, gy - 10, 1, '#ffffff', '', 'center')
            }
            // #3796 — the heart (§Plot: it appears as he takes her, and
            // broke the arcade way: two halves drifting apart).
            if (scene && scene.heart) {
                const hx = 72
                const hy = 18
                if (scene.heart === 'pop') {
                    ctx.fillStyle = '#ff2244'
                    ctx.fillRect(hx, hy, 3, 3)
                    ctx.fillRect(hx + 4, hy, 3, 3)
                    ctx.fillRect(hx, hy + 2, 7, 3)
                    ctx.fillRect(hx + 1, hy + 5, 5, 2)
                    ctx.fillRect(hx + 2, hy + 7, 3, 1)
                    ctx.fillStyle = '#ffffff'
                    ctx.fillRect(hx + 1, hy + 1, 1, 1)
                } else {
                    const drift = Math.round(scene.heartU * 9)
                    ctx.fillStyle = scene.heartU > 0.6 ? '#a01028' : '#ff2244'
                    ctx.fillRect(hx - drift, hy, 3, 4)
                    ctx.fillRect(hx - drift + 1, hy + 4, 2, 2)
                    ctx.fillRect(hx + 4 + drift, hy, 3, 4)
                    ctx.fillRect(hx + 4 + drift + 1, hy + 4, 2, 2)
                }
            }
        }

        // #9507 — the climb-in movie: every run opens with DK carrying
        // Pauline up the tower, her HELP! call, then his first roar before
        // the barrels start flying. Shell-side only: the loop consumes
        // introTicks and never ticks the sim, so determinism holds (the
        // contract and WATCH seat zero the movie at their own reset paths).
        // Choreography reads the elapsed clock, not gs.tickN — the sim is
        // frozen for the whole 250-tick film.
        const drawIntro = () => {
            const elapsed = INTRO_TICKS - introTicks
            let dkX = 16, dkY = 44, dkPose = 0
            let gx = 108, gy = 28, pHelp = false, pWave = 0

            if (elapsed < INTRO_CLIMB) {
                // CLIMB: foot girder (y=232) up to girder 5 (y=72), on a
                // 2-frame carry cadence; she rides on his raised fists.
                const u = elapsed / INTRO_CLIMB
                dkY = 204 - 160 * u
                dkPose = 2 + (Math.floor(elapsed / 8) % 2)
                gx = dkX + 10
                gy = dkY - 28
            } else if (elapsed < INTRO_CLIMB + INTRO_SETTLE) {
                // SETTLE: she hops from his hands to her perch on the top
                // girder — a short arc across, landing at gy 28.
                const u = (elapsed - INTRO_CLIMB) / INTRO_SETTLE
                gx = 26 + (108 - 26) * u
                gy = 16 + (28 - 16) * u - Math.sin(u * Math.PI) * 8
            } else if (elapsed < INTRO_CLIMB + INTRO_SETTLE + INTRO_HELP) {
                // HELP!: she calls from the perch while he watches from 5.
                pHelp = true
                pWave = Math.floor((elapsed - INTRO_CLIMB - INTRO_SETTLE) / 12) % 2
            } else {
                // ROAR: the chest-beat answers her — the tower's first roar.
                dkPose = Math.floor((elapsed - INTRO_CLIMB - INTRO_SETTLE - INTRO_HELP) / 8) % 2
            }

            drawDK(dkX, dkY, dkPose)
            drawPauline(gx, gy, { help: pHelp, wave: pWave })
        }

        const drawJumpman = () => {
            const p = gs.player
            // #3598 — the yank: he can't move his feet, but the pull shakes him.
            const mx = p.x + (gs.pullTimer > 0 ? Math.sin(gs.pullTimer * 1.2) * 1.2 : 0)
            const my = p.y
            const dir = p.dir

            ctx.save()
            ctx.translate(mx + p.w / 2, my + p.h)
            ctx.scale(dir, 1)

            if (gs.deathTimer > 0) {
                // #7223 — the tumble was a red X stub where the sprite should
                // be: the arcade shows Jumpman himself spinning head-over-
                // heels, limbs flailed. Keep the spin, but pivot about the
                // body centre (a feet pivot reads as a pole vault), draw the
                // real body below with flail limbs, and drop the mallet —
                // it is gone mid-tumble.
                ctx.translate(0, -8)
                ctx.rotate((90 - gs.deathTimer) * 0.15)
                ctx.translate(0, 8)
            }

            // #5688 art pass — he was the last flat-fill character on the site:
            // DK and Pauline got the outlined two-tone treatment in #5649 and
            // the barrels in #4593, but he was still bare #e40000/#0000cc
            // rects — red hat and shoulders dissolving into the red girders
            // when he crosses them. Same idiom, same anchors: a 1px warm
            // near-black halo (DK's #401404 — one stroke language), lit top and
            // front edges, deep back and base, era palette. Halos go down
            // before any fill (DK's #5649 order) so no fill eats a neighbour's
            // outline. Draw-side only — sim, hitboxes, mallet geometry and the
            // dice stream are untouched.
            const OUT = '#401404'
            const RED = '#e40000', RED_L = '#f83838', RED_D = '#a00000'
            const BLUE = '#0000cc', BLUE_L = '#4848f8', BLUE_D = '#000080'
            const SKIN = '#e8a060', SKIN_D = '#c07830'
            const box = (x, y, w, h, c) => { ctx.fillStyle = c; ctx.fillRect(x, y, w, h) }

            // Limb rects first (pose-dependent), then every halo, then fills.
            const limbs = []
            if (gs.deathTimer > 0) {
                // Tumble flail: arms thrown up-and-out, legs kicking. Swapping
                // the leg pair every half-turn keeps the spin reading as
                // flailing instead of a stiff card turning over.
                const fl = Math.floor((90 - gs.deathTimer) / 12) % 2
                limbs.push([-8, -13, 4, 3], [5, -13, 4, 3])
                if (fl) limbs.push([-7, -2, 3, 4], [3, -3, 3, 3])
                else limbs.push([-7, -3, 3, 3], [3, -2, 3, 4])
            } else if (p.climbing) {
                // Climbing animation
                const climbOff = (Math.floor(p.climbFrame / 6) % 2) * 2
                limbs.push([-5, -1, 3, 3 + climbOff], [2, -1, 3, 3 + (2 - climbOff)])
                // Arms on ladder
                limbs.push([-6, -10 - climbOff, 3, 3], [3, -10 - (2 - climbOff), 3, 3])
            } else if (Math.abs(p.vx) > 0.3 && p.grounded) {
                // Walking animation
                const step = Math.floor(p.walkFrame / 4) % 4
                if (step < 2) limbs.push([-4, -1, 3, 4], [2, -1, 3, 3])
                else limbs.push([-4, -1, 3, 3], [2, -1, 3, 4])
            } else if (!p.grounded) {
                // Jumping
                limbs.push([-5, -1, 3, 2], [3, -1, 3, 2])
            } else {
                // Standing
                limbs.push([-4, -1, 3, 3], [2, -1, 3, 3])
            }

            // Outlined silhouette: crown, back flap, head, torso, limbs.
            box(-5, -17, 12, 5, OUT)
            box(-6, -14, 5, 4, OUT)
            box(-5, -14, 10, 7, OUT)
            box(-6, -9, 12, 8, OUT)
            for (const [x, y, w, h] of limbs) box(x - 1, y - 1, w + 2, h + 2, OUT)

            // Hat (red): lit crown, shadowed back flap.
            box(-4, -16, 10, 3, RED)
            box(-4, -16, 10, 1, RED_L)
            box(-5, -13, 3, 2, RED_D)

            // Head (skin): lit front, shadowed back column and jaw.
            box(-4, -13, 8, 5, SKIN)
            box(-4, -13, 2, 5, SKIN_D)
            box(-4, -9, 8, 1, SKIN_D)

            // Eyes
            box(1, -12, 2, 2, '#000000')

            // Body (blue overalls over red shirt): lit top line, deep back
            // column, lit front column.
            box(-5, -8, 10, 4, RED)
            box(-5, -8, 10, 1, RED_L)
            box(-5, -7, 1, 3, RED_D)
            box(-4, -6, 8, 5, BLUE)
            box(-4, -6, 1, 5, BLUE_D)
            box(3, -6, 1, 5, BLUE_L)

            // Belt
            box(-3, -6, 6, 1, '#ffff00')

            // Mallet (#2018): carried on the shoulder, or mid-swing up / flat /
            // down (the original's sequence). The world already flipped by dir,
            // so forward is +x here.
            if (gs.hammer > 0 && gs.deathTimer <= 0) {
                const phase = gs.swing > 0 ? (gs.swingSeq - 1) % 3 : -1
                // #5994 art pass — the carried mallet was the same flat fill as
                // the stage pickup; now the stage mallet's idiom (#5994): halo
                // down first, two-tone wood and steel. Same geometry per phase.
                const mall = (x, y, w, h, hx, hy, hw, hh) => {
                    ctx.fillStyle = OUT
                    ctx.fillRect(x - 1, y - 1, w + 2, h + 2)
                    ctx.fillRect(hx - 1, hy - 1, hw + 2, hh + 2)
                    box(x, y, w, h, '#c88040')
                    box(x, y, w, 1, '#e8a860')
                    box(x, y + h - 1, w, 1, '#8a5020')
                    box(hx, hy, hw, hh, '#e8e8e8')
                    box(hx, hy, hw, 1, '#ffffff')
                    box(hx, hy + hh - 1, hw, 1, '#909090')
                }
                if (phase === 0) { // overhead wind-up
                    mall(3, -16, 2, 7, 1, -21, 7, 5)
                } else if (phase === 1) { // flat strike
                    mall(3, -9, 7, 2, 9, -12, 6, 6)
                } else if (phase === 2) { // low smash
                    mall(3, -4, 2, 7, 1, -1, 7, 5)
                } else { // at rest on the shoulder
                    mall(1, -13, 2, 6, -1, -17, 7, 5)
                }
            }

            // Limb fills last (over the mallet, as before): plain skin, as
            // DK's fists are — a 3px limb with a shadow column reads as a dark
            // block (outline + shadow outweigh the skin).
            for (const [x, y, w, h] of limbs) box(x, y, w, h, SKIN)

            ctx.restore()
        }

        const drawBarrel = (b) => {
            ctx.save()
            ctx.translate(b.x + b.w / 2, b.y + b.h / 2)
            const ride = b.onLadder ? barrelRideFrame(gs.tickN) : null
            if (ride) {
                // #3651 — the descent lives: a half-pixel sway across the rungs
                // and a hair of tilt, while the grip marks below swap rails on the
                // same 4-tick cadence as the descent clicks. Visual-only; gs and
                // the dice stream are untouched.
                ctx.translate(ride.wobble, 0)
                ctx.rotate(ride.wobble * 0.05)
            } else {
                ctx.rotate(b.rot)
            }

            // #4593 — the hazard must outrank its stage: on the #d03030 girders
            // the old #c84c0c body sat ~16 luminance levels from the steel, the
            // weakest read on screen. Era fix (the 1981 barrel is light tan wood
            // with dark hoops): tan body, dark outline + hoops + stave, all in
            // the rotating frame so the roll still reads. Visual-only; gs and
            // the dice stream are untouched.
            ctx.fillStyle = '#d88838'
            ctx.beginPath()
            ctx.arc(0, 0, b.w / 2, 0, Math.PI * 2)
            ctx.fill()

            // Outline + hoops + stave (dark brown against tan, era palette)
            ctx.strokeStyle = '#7a3410'
            ctx.lineWidth = 1
            ctx.beginPath()
            ctx.arc(0, 0, b.w / 2 - 0.5, 0, Math.PI * 2)
            ctx.stroke()
            ctx.beginPath()
            ctx.moveTo(-b.w / 2 + 1, -b.h / 4); ctx.lineTo(b.w / 2 - 1, -b.h / 4)
            ctx.moveTo(-b.w / 2 + 1, b.h / 4); ctx.lineTo(b.w / 2 - 1, b.h / 4)
            ctx.moveTo(0, -b.h / 2 + 1); ctx.lineTo(0, b.h / 2 - 1)
            ctx.stroke()

            if (ride) {
                // Grip marks on the uprights: bright hands on both rails, the
                // near one thicker, both swapping sides every BARREL_CLICK_EVERY.
                const gx = b.w / 2 + 0.5
                ctx.fillStyle = '#ffe27a'
                ctx.fillRect(ride.grip * gx - 1, -1.5, ride.grip > 0 ? 2.5 : 2, 3)
                ctx.fillStyle = '#b8860b'
                ctx.fillRect(-ride.grip * gx - 1, -1.5, ride.grip > 0 ? 2 : 2.5, 3)
            }

            ctx.restore()
        }

        const drawHUD = (sx, sy, scale) => {
            // Draw in screen space. #9507 — the cabinet's video type: block
            // capitals at an integer cell (the 10px-serif equivalent), the
            // same face the attract title has always worn.
            const p = Math.max(1, Math.round(scale))
            const labelTop = sy - 12 * scale - ROWS * p
            const valueTop = sy - 4 * scale - ROWS * p
            // #9676 — the alternating cabinet's tag: whose climb is live.
            drawBlockText(ctx, gs.twoP ? (gs.turn === 1 ? 'P1 SCORE' : 'P2 SCORE') : 'SCORE',
                sx + 4 * scale, labelTop, p, '#ffffff', '', 'left')
            drawBlockText(ctx, `${gs.score}`, sx + 4 * scale, valueTop, p, '#00ffff', '', 'left')

            // #3786 — BONUS rides the HUD centre, arcade-style: white label,
            // yellow counter, the hundreds stepping down while the board is
            // live. It freezes with the death/win/collapse animations and
            // holds full in attract — the same laws the sim keeps.
            drawBlockText(ctx, 'BONUS', sx + (GW / 2) * scale, labelTop, p, '#ffffff', '', 'center')
            drawBlockText(ctx, `${gs.bonus}`, sx + (GW / 2) * scale, valueTop, p, '#ffff00', '', 'center')

            // Lives
            ctx.fillStyle = '#ffffff'
            ctx.textAlign = 'right'
            const livesX = sx + GW * scale
            // #11671 round 7 — the life icons were two flat chips (a red bar
            // over a tan bar): no brim, no eye, no shoulders — a stranger read
            // a colour chip, not the climber whose climb they count. Same sprite
            // language as drawJumpman (#5688): a lit crown over a shadowed
            // brim, a skin face with a front eye and a shadowed back column,
            // blue overall shoulders under a lit top line, and the shared 1px
            // warm halo so the icon separates from the night sky. Halo pass
            // before fills, drawJumpman's order. Draw-only — the count law,
            // the band and every anchor are untouched.
            const IOUT = '#401404', IRED_L = '#f83838', IRED = '#e40000', IRED_D = '#a00000'
            const ISKIN = '#e8a060', ISKIN_D = '#c07830', IBU_L = '#4848f8', IBU = '#0000cc'
            const ibox = (x, y, w, h, c) => { ctx.fillStyle = c; ctx.fillRect(x, y, w, h) }
            for (let i = 0; i < gs.lives; i++) {
                const ix = livesX - 12 * scale - i * 14 * scale
                const iy = sy - 12 * scale
                const u = scale
                // Halo first: one warm row above and below each row, one column
                // either side, so the silhouette carries its own outline.
                for (const [hx, hy, hw] of [[2, 0, 5], [2, 1, 5], [1, 2, 7], [2, 3, 5], [2, 4, 5], [2, 5, 5], [1, 6, 7], [1, 7, 7]]) {
                    ibox(ix + (hx - 1) * u, iy + (hy - 1) * u, (hw + 2) * u, 3 * u, IOUT)
                }
                // Hat: lit crown over the shadowed brim.
                ibox(ix + 2 * u, iy, 5 * u, u, IRED_L)
                ibox(ix + 2 * u, iy + u, 5 * u, u, IRED)
                ibox(ix + u, iy + 2 * u, 7 * u, u, IRED_D)
                // Face: lit skin, a front eye on the facing side, shadowed
                // back column (he faces right, like the climber on the tower).
                ibox(ix + 2 * u, iy + 3 * u, 5 * u, u, ISKIN)
                ibox(ix + 2 * u, iy + 4 * u, 5 * u, u, ISKIN)
                ibox(ix + 5 * u, iy + 4 * u, 2 * u, u, '#000000')
                ibox(ix + 2 * u, iy + 5 * u, u, u, ISKIN_D)
                ibox(ix + 3 * u, iy + 5 * u, 4 * u, u, ISKIN)
                // Shoulders: blue overalls under a lit top line.
                ibox(ix + u, iy + 6 * u, 7 * u, u, IBU_L)
                ibox(ix + u, iy + 7 * u, 7 * u, u, IBU)
            }
        }

        // =============================================
        // MAIN DRAW
        // =============================================
        const draw = () => {
            ctx.fillStyle = COL_BG
            ctx.fillRect(0, 0, viewWidth, viewHeight)

            // Scale game world to fit view
            const scale = Math.min(viewWidth / GW, viewHeight / (GH + 24)) * 0.95
            const offsetX = (viewWidth - GW * scale) / 2
            const offsetY = (viewHeight - GH * scale) / 2 + 12 * scale

            // #9507 — the climb-in movie replaces the whole frame: no HUD,
            // intact girders, just the tower and the two of them on it. Any
            // key/tap skips it and the skip press still lands on the board.
            if (introTicks > 0) {
                ctx.save()
                ctx.translate(offsetX, offsetY)
                ctx.scale(scale, scale)
                drawBackdrop()
                gs.platforms.forEach((p, i) => {
                    drawGirder(p, 0, 0)
                    if (i === TOP_PLAT) drawRivets()
                })
                gs.ladders.forEach(l => drawLadder(l))
                drawIntro()
                ctx.restore()
                return
            }

            // HUD above the game area
            drawHUD(offsetX, offsetY, scale)

            ctx.save()
            ctx.translate(offsetX, offsetY)
            ctx.scale(scale, scale)

            // #5313 — the night site behind the tower (draw-side only).
            drawBackdrop()

            // Platforms
            gs.platforms.forEach((p, i) => {
                const [dy, tilt] = girderCrash(i)
                drawGirder(p, dy, tilt)
                if (i === TOP_PLAT) drawRivets()
            })

            // Ladders (broken ones flicker)
            gs.ladders.forEach(l => {
                if (l.broken && gs.tickN % 30 < 15) return
                drawLadder(l)
            })

            // Hammers on their girders (#2018)
            gs.hammers.forEach(h => drawHammerItem(h))

            // Oil barrel
            drawOilBarrel()

            // DK
            drawDK()

            // Pauline
            drawPauline()

            // Barrels
            gs.barrels.forEach(b => drawBarrel(b))

            // #3796 — fireballs: the flame that left the drum, roaming up.
            // Orange body, hot core, a blue lick each side that swaps on a
            // flicker clock — the oil fire's own grammar, distinct from the
            // drum's decor flame and from the red girders.
            // #3815 — playtest found the 1px licks vanish at phone scale, so
            // blue becomes the ENEMY signature: the two side licks thicken to
            // 2px and a blue under-glow rides the bottom in every frame. The
            // drum's decor flame stays pure amber — on this tower, fire that
            // carries blue is fire that kills. Drawing only; hitboxes untouched.
            {
                const flip = Math.floor(gs.tickN / 6) % 2
                for (const f of gs.fireballs) {
                    const fx = Math.round(f.x)
                    const fy = Math.round(f.y) + (Math.floor(gs.tickN / 8) % 2 ? 0 : -1)
                    ctx.fillStyle = '#ff4400'
                    ctx.fillRect(fx, fy + 1, 9, 7)
                    ctx.fillRect(fx + 1, fy, 7, 9)
                    ctx.fillStyle = '#ff9900'
                    ctx.fillRect(fx + 1, fy + 2, 7, 5)
                    ctx.fillRect(fx + 2, fy + 1, 5, 7)
                    ctx.fillStyle = flip ? '#ffffcc' : '#ffffff'
                    ctx.fillRect(fx + 3, fy + 3, 3, 3)
                    ctx.fillStyle = '#3388ff'
                    ctx.fillRect(fx + 1, fy + 8, 7, 1) // under-glow: always lit
                    ctx.fillStyle = '#66aaff'
                    if (flip) {
                        ctx.fillRect(fx, fy + 2, 2, 3)
                        ctx.fillRect(fx + 7, fy + 4, 2, 3)
                    } else {
                        ctx.fillRect(fx, fy + 4, 2, 3)
                        ctx.fillRect(fx + 7, fy + 2, 2, 3)
                    }
                }
            }

            // Player
            drawJumpman()

            // #3147: the deny answer — a chevron above the runner, fading.
            if (denyFx > 0) {
                const p = gs.player
                const cx = p.x + p.w / 2
                const top = p.y - 5 - (10 - denyFx) * 0.4
                const alpha = Math.min(1, denyFx / 6)
                ctx.fillStyle = `rgba(255, 96, 60, ${alpha})`
                ctx.beginPath()
                ctx.moveTo(cx, top)
                ctx.lineTo(cx - 4, top - 4.5)
                ctx.lineTo(cx + 4, top - 4.5)
                ctx.closePath()
                ctx.fill()
                ctx.fillRect(cx - 1, top - 11, 2, 3)
            }
            denyFx = Math.max(0, denyFx - 1)
            noClimbCooldown = Math.max(0, noClimbCooldown - 1)

            // #3761 — obstacle-bonus popups: the +100/+50 the books pay become
            // readable mid-frame on a muted phone. Cyan like the HUD score on
            // the block face (#9507 — the 7px mono they wore is gone), rising
            // and fading on the deny chevron's clock language. House FX (the
            // arcade's own popup behavior is unverified — see #3761); the
            // sim's books are the law.
            if (gs.popups.length) {
                for (const q of gs.popups) {
                    const a = Math.max(0, Math.min(1, (POPUP_LIFE - q.age) / 24))
                    drawBlockText(ctx, q.text, q.x, q.y - 2 - q.age * 0.25 - ROWS, 1,
                        `rgba(0, 255, 255, ${a.toFixed(3)})`, '', 'center')
                }
            }

            // #9676 — the seat-2 handoff flash: the capsule names whose climb
            // the cabinet just handed over (same capsule voice as the attract
            // lines; shell juice, never hashed, never counted). Drawn after
            // the world, in world space, so the backdrop cannot paint it out.
            if (turnFlashUntil > gs.tickN) {
                const msg = gs.p2cpu ? 'P2 CLIMBS - CPU SEAT' : 'P2 CLIMBS'
                const w = blockWidth(msg, 1)
                ctx.fillStyle = 'rgba(0,0,0,0.82)'
                ctx.fillRect(GW / 2 - w / 2 - 5, GH - 23, w + 10, 13)
                drawBlockText(ctx, msg, GW / 2, GH - 21, 1, '#ffff00', '', 'center')
            }

            // Attract mode overlay
            if (gs.attract) {
                attractTick++
                ctx.fillStyle = DIM
                ctx.fillRect(0, 0, GW, GH)
                for (const l of attractFrame(attractTick, GW, GH)) {
                    // Scrim plate behind each line — the block title and the
                    // info line ride the dim, but pink-girder art still
                    // fought them; each line now sits in a dark capsule so it
                    // reads on the art (the world stays visible behind it).
                    if (l.text === 'DONKEY KONG') {
                        const p = Math.max(2, Math.min(
                            Math.floor((GW * 0.9) / textCells(l.text)),
                            Math.floor((GH * 0.15) / ROWS),
                        ))
                        const w = textCells(l.text) * p
                        const h = ROWS * p
                        const cy = l.y - l.size * 0.35
                        ctx.fillStyle = 'rgba(0,0,0,0.82)'
                        ctx.fillRect(Math.round(l.x - w / 2) - 6, Math.round(cy - h / 2) - 4, Math.round(w + 12), Math.round(h + 8))
                        // #4318 — block capitals, not the serif `monospace`
                        // fallback (macOS Chrome renders monospace as Courier).
                        drawBlockTitle(ctx, l.text, l.x, cy, l.col, '#4d0808')
                        continue
                    }
                    // #9507 — the info lines ride the block face too. The cell
                    // size fits the line's own width (six cells a letter is
                    // wider than the 0.6em mono metric attract.js sizes
                    // against), and the capsule wraps the glyph box.
                    const p = Math.max(1, Math.min(
                        Math.round(l.size / 10),
                        Math.floor((GW * 0.92) / textCells(l.text)),
                    ))
                    const w = blockWidth(l.text, p)
                    ctx.fillStyle = 'rgba(0,0,0,0.82)'
                    ctx.fillRect(Math.round(l.x - w / 2) - 5, Math.round(l.y - ROWS * p) - 2, Math.round(w + 10), ROWS * p + 4)
                    drawBlockText(ctx, l.text, l.x, l.y - ROWS * p, p, l.col, '', 'center')
                }
            }

            // Game over
            if (gs.over) {
                ctx.fillStyle = 'rgba(0,0,0,0.5)'
                ctx.fillRect(0, 0, GW, GH)
                // #9507 — the card is video text: the block face at the
                // title's scale, the table beneath it a cell smaller.
                drawBlockText(ctx, 'GAME OVER', GW / 2, GH / 2 - ROWS, 2, '#ff0000', '#4d0808', 'center')
                // #9676 — the score table: both books and the cabinet's verdict
                // ride the card — the alternating cabinet names the higher book.
                if (gs.twoP) {
                    drawBlockText(ctx, `P1 ${gs.book1}   P2 ${gs.book2}`, GW / 2, GH / 2 + 8, 1, '#ffffff', '', 'center')
                    const tie = gs.book1 === gs.book2
                    drawBlockText(ctx, tie ? 'TIE GAME' : (gs.book1 > gs.book2 ? 'PLAYER 1 WINS' : 'PLAYER 2 WINS'),
                        GW / 2, GH / 2 + 20, 1, tie ? '#ffff00' : (gs.book1 > gs.book2 ? '#ff8080' : '#80ff80'), '', 'center')
                }
                // #9519 — the card answers itself: a blinking PRESS cue (same
                // capsule voice as the attract overlay) says any key takes the
                // fresh run, and after OVER_RETURN_TICKS the cabinet loops to
                // attract on its own. The blink rides gs.tickN, which keeps
                // advancing while the over branch returns.
                if (Math.floor(gs.tickN / 24) % 2 === 0) {
                    // #9507 — the cue rides the block face too: capsule wraps
                    // the glyph box, blink unchanged (it's the attract voice).
                    const w = blockWidth(PRESS, 1)
                    const cy = GH / 2 + (gs.twoP ? 40 : 10) // #9676 — the table steps the cue down
                    ctx.fillStyle = 'rgba(0,0,0,0.82)'
                    ctx.fillRect(Math.round(GW / 2 - w / 2) - 5, Math.round(cy - ROWS) - 2, w + 10, ROWS + 4)
                    drawBlockText(ctx, PRESS, GW / 2, cy - ROWS, 1, '#ffff00', '', 'center')
                }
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
                // QA contract: while __game.step() drives the sim, the rAF loop
                // yields the clock so scripted ticks stay deterministic.
                if (!contractHoldsLoop()) {
                    accumulator += frameTime
                    while (accumulator >= FIXED_DT) {
                        // #9507 — the climb-in movie runs on the shell's own
                        // clock: the sim does NOT tick during it (tick-0 law —
                        // contract reset/seat skip the intro entirely), and any
                        // key/tap skips ahead. Phase cues fire on the elapsed
                        // ticks, edge-triggered, only after the start gesture
                        // (autoplay law).
                        if (introTicks > 0) {
                            const elapsed = INTRO_TICKS - introTicks
                            if (introPhaseFired === -1 && elapsed >= INTRO_CLIMB) {
                                introPhaseFired = 0 // she lands on the top girder
                                audioController.playTone(300, 0.06, 'square', 0.5)
                            }
                            if (introPhaseFired === 0 && elapsed >= INTRO_CLIMB + INTRO_SETTLE) {
                                introPhaseFired = 1 // HELP! — two rising calls
                                audioController.playTone(660, 0.09, 'square', 0.5)
                                audioController.playTone(880, 0.09, 'square', 0.5, 0.12)
                            }
                            if (introPhaseFired === 1 && elapsed >= INTRO_CLIMB + INTRO_SETTLE + INTRO_HELP) {
                                introPhaseFired = 2 // the roar — a falling growl + noise
                                audioController.playSweep(140, 55, 0.55, 'sawtooth', 0.6)
                                audioController.playNoise(0.35, 0.35)
                            }
                            introTicks--
                            accumulator -= FIXED_DT
                            continue
                        }
                        // The watcher and the attract demo own the wheel; held
                        // keys only reach the tick when the human is driving.
                        // #9676 — so does the CPU seat: seat 2's turn is the
                        // proven route's until a human joins.
                        const cpuSeat = gs.twoP && gs.turn === 2 && gs.p2cpu
                        const input = gs.attract || gs.watching || cpuSeat ? null : heldInput()
                        applyEvents(tickDonkeyKong(gs, input))
                        accumulator -= FIXED_DT
                    }
                }
                draw()
            }
            animationFrameId = requestAnimationFrame(loop)
        }
        animationFrameId = requestAnimationFrame(loop)

        if (import.meta.env.DEV) {
            window.__dkTest = {
                state: () => ({
                    attract: gs.attract, over: gs.over, score: gs.score, lives: gs.lives,
                    bonus: gs.bonus, // #3786 fuse readout for the drive harness
                    x: gs.player.x, y: gs.player.y, climb: gs.player.climbing, barrels: gs.barrels.length,
                    death: gs.deathTimer, // #7223 — the death spin is a 90-tick window; drives need to land inside it
                }),
                // #1637 b27 — the watch contract the pilot drives against.
                watching: () => gs.watching,
                watchSfx: watchSfxLog,
                probe: () => ({
                    tick: gs.tickN, score: gs.score, lives: gs.lives,
                    x: Math.round(gs.player.x), y: Math.round(gs.player.y),
                    climbing: gs.player.climbing, barrels: gs.barrels.length,
                    attract: gs.attract, over: gs.over,
                    overTimer: gs.overTimer, // #9519 — the over card's beat countdown
                    hammer: gs.hammer, swingSeq: gs.swingSeq,
                    passed: gs.player.passedBarrels.size, // #3754 walk-past witness
                    popups: gs.popups.length, // #3761 bonus-popup witness (FX count)
                    // #3786 — the fuse, for the capture drive
                    bonus: gs.bonus,
                    cap: gs.captured ? 1 : 0, // #3786 — grab armed witness
                    fire: gs.fireballs.length, // #3796 — flames on the tower
                    flames: gs.fireballs.map(f => [Math.round(f.x), Math.round(f.y), f.onLadder ? 1 : 0]), // #3796 patrol readout
                    lap: gs.lap, // #3796 — escalation witness
                    bonusLife: gs.bonusLife ? 1 : 0, // #9384 — the cabinet's 1UP book
                    // #9676 — the alternating cabinet's readout for the drive
                    // harness (seat, books, and whose seat the CPU holds)
                    twoP: gs.twoP ? 1 : 0, turn: gs.turn,
                    book1: gs.book1, book2: gs.book2, p2cpu: gs.p2cpu ? 1 : 0,
                    // #3618 half-rung state for the drive harness
                    hang: gs.player.hanging,
                    brk: gs.player.climbLadder && gs.player.climbLadder.broken
                        ? Math.round(gs.player.climbLadder.breakY) : null,
                    // #3651 — barrels riding a ladder [centerX, y] for the drive
                    // harness (DEV-only; physics untouched).
                    rides: gs.barrels.filter(b => b.onLadder)
                        .map(b => [Math.round(b.x + b.w / 2), Math.round(b.y)]),
                }),
                start: startRun,
                // #1637 b26 parity — seat the route without a keyboard (the
                // watchcheck pilot presses Y like a player; this is the fallback).
                seat: () => {
                    if (gs.attract || gs.over) startRun()
                    introTicks = 0 // #9507 — the seat runs from tick 0, no movie
                    introPhaseFired = -1
                    if (!gs.watching) { gs.watching = true; setWatching(true) }
                    return gs.watching
                },
                // #3598 — finale state for the drive harness (rivets pulled,
                // pull/collapse phase) and a cheat that skips straight to the
                // crash so QA can watch it without climbing.
                rivets: () => gs.rivets.map(r => (r.pulled ? 1 : 0)),
                finale: () => ({ rivetPhase: gs.rivetPhase, pullTimer: gs.pullTimer, collapse: gs.collapse, dkFall: gs.dkFall }),
                topple: () => {
                    gs.rivets.forEach(r => { r.pulled = true })
                    gs.pullTimer = 0
                    gs.pullIdx = -1
                    gs.rivetPhase = true
                    if (gs.collapse === 0 && gs.winTimer === 0 && gs.deathTimer === 0) gs.collapse = 1
                },
                // honest death for the drive (idling on the start corner is not
                // reliably lethal here — barrels roll away from it).
                kill: () => { gs.deathTimer = 90; gs.lives = 1 },
                topLives: () => { gs.lives = 3 }, // #3796 — dev margin for the fire drive
                // #3786 — burn the fuse to one step from zero so the drive can
                // watch the capture law fire inside two seconds, no 50-second wait.
                burnFuse: () => { gs.bonus = 100; gs.bonusTick = 0 },
                // #9384 — set the score so the drive can cross the cabinet's
                // 7,000 bar without a five-minute climb (the award law stays
                // the sim's own: the next tick books it).
                setScore: (n) => { gs.score = n },
                // #3796 — light the drum on the next tick (the spawn keeps its
                // stand-off law: the drive positions the runner first), and a
                // deterministic live-kill rig mirroring kongcheck §fire: flame
                // settles at the runner's feet, next tick is a burn.
                lightFire: () => { gs.fireTimer = 1; return gs.fireTimer },
                firekill: () => {
                    gs.fireballs.push({ x: 100, y: 223, w: 9, h: 9, vx: 0, vy: 0, dir: -1, onLadder: false, falling: false, ladderIdx: -1 })
                    gs.player.x = 106
                    gs.player.y = 216
                    gs.player.vx = 0; gs.player.vy = 0; gs.player.grounded = true
                    let died = 0
                    const noInput = { left: false, right: false, up: false, down: false, jump: false }
                    for (let i = 0; i < 10; i++) died += (tickDonkeyKong(gs, noInput).died || 0)
                    return { died, deathTimer: gs.deathTimer, fire: gs.fireballs.length }
                },
                // #3754 — deterministic live proof of the walk-past 50: same
                // rig as kongcheck §obstacle-bonus (runner settled on a girder,
                // one barrel rolling past on the floor below), driven against
                // the live world. Returns the paid delta.
                walkpast: () => {
                    const s0 = gs.score, n0 = gs.player.passedBarrels.size
                    gs.player.x = 150
                    gs.player.y = 176
                    gs.player.vx = 0; gs.player.vy = 0
                    for (let i = 0; i < 10; i++) tickDonkeyKong(gs, { left: false, right: false, up: false, down: false, jump: false })
                    gs.barrels.push({ x: 120, y: 222, w: 10, h: 10, vx: BARREL_SPEED, vy: 0, rot: 0, onLadder: false, falling: false })
                    let paid = 0
                    for (let i = 0; i < 80; i++) paid += (tickDonkeyKong(gs, { left: false, right: false, up: false, down: false, jump: false }).passedBarrel || 0)
                    return { paid, delta: gs.score - s0, witnesses: gs.player.passedBarrels.size - n0 }
                },
                // #3761 — the same walk-past rig, but stopping AT the paying
                // tick so a harness or screenshot catches the +50 popup while
                // it is alive (walkpast() fast-forwards past its expiry).
                walkpastfx: () => {
                    const s0 = gs.score
                    gs.player.x = 150
                    gs.player.y = 176
                    gs.player.vx = 0; gs.player.vy = 0
                    for (let i = 0; i < 10; i++) tickDonkeyKong(gs, { left: false, right: false, up: false, down: false, jump: false })
                    gs.barrels.push({ x: 120, y: 222, w: 10, h: 10, vx: BARREL_SPEED, vy: 0, rot: 0, onLadder: false, falling: false })
                    let paid = 0
                    for (let i = 0; i < 80 && !paid; i++) paid += (tickDonkeyKong(gs, { left: false, right: false, up: false, down: false, jump: false }).passedBarrel || 0)
                    return { paid, delta: gs.score - s0, popups: gs.popups.map(q => ({ text: q.text, age: q.age })) }
                },
            }
            mountDbg({
                title: 'DONKEY KONG',
                getState: () => [
                    `score ${gs.score}  bonus ${gs.bonus}  lives ${gs.lives}  barrels ${gs.barrels.length}  1UP ${gs.bonusLife ? 'yes' : 'no'}`,
                    `jumpman ${Math.round(gs.player.x)},${Math.round(gs.player.y)} climb ${gs.player.climbing}  watching ${gs.watching}`,
                    `seed ${gs.seed}  tick ${gs.tickN}  over ${gs.over}`,
                    // #9676 — the alternating cabinet's live state
                    `mode ${gs.twoP ? '2P alternating' : 'solo'}  turn P${gs.turn}  books ${gs.book1}/${gs.book2}  seat2 ${gs.p2cpu ? 'CPU' : 'human'}`,
                ],
                actions: [
                    { label: 'Drop a barrel on the player', run: () => { gs.deathTimer = 0; gs.barrels.push({ x: gs.player.x, y: gs.player.y + 4, w: 10, h: 10, vx: 0, vy: 0, rot: 0, onLadder: false, falling: false }) } },
                    { label: 'Clear barrels', run: () => { gs.barrels = [] } },
                    // #3786 — burn the fuse to a single step from zero so the
                    // capture law is one second of watching, not fifty.
                    { label: 'Burn fuse to 100', run: () => { gs.bonus = 100; gs.bonusTick = 0 } },
                    // #9676 — open the alternating cabinet (the mode key's cheat
                    // twin), and set up the terminal honestly: lives at one, the
                    // death spinning — the sim's own door decides turn or over.
                    { label: 'Start 2P alternating game', run: () => startRun(true) },
                    { label: 'Force terminal (lives 1, death)', run: () => { gs.lives = 1; gs.deathTimer = 90 } },
                ],
            })
        }

        // QA contract (#377)
        exposeGame({
            id: 'donkeykong',
            buttons: ['left', 'right', 'up', 'down', 'a'],
            reset: (s) => {
                seed = s >>> 0
                gs = makeRun(seed)
                keys.ArrowLeft = keys.ArrowRight = keys.ArrowUp = keys.ArrowDown = keys.Space = false
                setAttractUi(false)
                gs.watching = false // watch never lingers
                setWatching(false)
                denyFx = 0 // fresh run: no leftover juice chrome
                noClimbCooldown = 0
                introTicks = 0 // #9507 tick-0 law: the contract never sees the movie
                introPhaseFired = -1
            },
            tick: (pad) => {
                applyEvents(tickDonkeyKong(gs, {
                    left: !!pad.left,
                    right: !!pad.right,
                    up: !!pad.up,
                    down: !!pad.down,
                    jump: !!pad.a,
                }))
            },
            state: () => ({
                tick: gs.tickN, score: gs.score, done: gs.over, seed: gs.seed, lives: gs.lives,
                bonus: gs.bonus, // #3786 — the fuse on the contract surface
                x: Math.round(gs.player.x), y: Math.round(gs.player.y),
                climbing: gs.player.climbing, barrels: gs.barrels.length,
                hash: stateHash(gs),
            }),
            canvas: () => canvas,
            // snapshot/restore omitted: the seeded stream rides gs.rngState and
            // the jump-scoring Set holds barrel refs — JSON would drop world
            // identity mid-rollout (#391).
        })

        // production report carries the seed (#1473)
        exposeFeedbackState(() => ({
            tick: gs.tickN, score: gs.score, done: gs.over, seed: gs.seed, lives: gs.lives,
        }))

        return () => {
            unexposeFeedbackState()
            window.removeEventListener('resize', resize)
            window.removeEventListener('keydown', handleKeyDown)
            window.removeEventListener('keyup', handleKeyUp)
            canvas.removeEventListener('pointerdown', handleCanvasTap)
            cancelAnimationFrame(animationFrameId)
            if (import.meta.env.DEV && window.__dkTest) delete window.__dkTest
            unexposeGame()
            unmountDbg()
        }
    }, [])

    return (
        <div className="fixed inset-0 bg-black flex items-center justify-center p-4">
            <div ref={containerRef} className="relative w-full max-w-[600px] aspect-[3/4] border-2 border-neutral-800 rounded-lg overflow-hidden shadow-2xl shadow-neutral-900 bg-black">
                <canvas ref={canvasRef} className="block w-full h-full" />
                {paused && <PauseOverlay game={GAMES.find(g => g.label === 'DONKEY KONG')} onResume={handleResume} />}
                {/* #1654: the discoverable WATCH line, before the first Y press. */}
                {attractUi && !paused && (
                    <div className="absolute inset-x-0 z-[70] flex flex-col items-center gap-2 pointer-events-none" style={{ bottom: '24%' }}>
                        <div className="text-emerald-200/70 font-mono text-[11px] tracking-widest">{WATCH_ATTRACT_HINT}</div>
                        <AttractWatchButton />
                    </div>
                )}
                {/* #1637 b27 — the proven climb; any key, pad push or tap takes over. */}
                {!attractUi && watching && <WatchToast className="fixed z-50" />}
                {!attractUi && !paused && (
                    <div className="fixed z-50 pointer-events-auto" style={{ top: 'calc(4.75rem + var(--sat, 0px))', right: 'calc(0.75rem + var(--sar, 0px) + var(--rail-w, 0px))' }}>
                        <WatchButton on={watching} />
                    </div>
                )}
            </div>
            <VirtualControls visible={!paused} />
        </div>
    )
}

export default DonkeyKongGame
