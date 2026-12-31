import React, { useEffect, useRef } from 'react'
import { audioController } from '../../utils/AudioController'
import PauseOverlay from '../../components/PauseOverlay'
import VirtualControls from '../../components/VirtualControls'
import { GAMES } from '../../config/games'
import { exposeGame, unexposeGame, exposeFeedbackState, unexposeFeedbackState, seedFromQuery, seedRng } from '../../utils/gameContract'
import { createSim, WORLD_WIDTH, START_LIVES, BOMBS_PER_WAVE, HUMAN_COUNT, watchRoute, thrustHum, terrainBandBounds, isBorn, wrapDelta } from './sim.js'
import { placePopup } from './popups.js'
import { attractFrame, DIM } from './attract.js'
import WatchButton, { WatchToast, AttractWatchButton } from '../../components/WatchButton'
import { isWatchKey, isTakeoverKey, playWatchStart, playWatchStop, watchSfxLog, WATCH_ATTRACT_HINT } from '../../utils/watch'
import { fitStage } from '../../utils/fitCanvas'

const HI_KEY = 'retrogames-defender-hi'

// #8752 item 2: the twinkle has a REGISTER, not one flat shimmer. The old
// field pulsed every star at a single speed and a single 0.55–1.0 band, so
// at 1x the sky read as one flat flicker. Stars now live in three depth
// tiers, each with its own twinkle register — speed and pulse range, on top
// of the size/brightness/colour split: the deep dust barely breathes, the
// middle distance shimmers, the near tier pulses hard and its brightest
// stars flare a one-pixel cross at peak. Planet-locked as before (scrolls
// 1:1 with the terrain, so the seam stays seamless at any viewport) and
// deterministic by index (no RNG). #6810 kept: ~840 stars, dim tiers above
// the visibility floor.
const STAR_TIERS = [
    // deep dust: tiny, cool, the slowest and subtlest breath
    { size: 1.4, base: 0.68, col: '#bcd4ff', speed: 0.03, lo: 0.55, hi: 0.85 },
    // middle distance: the shimmering body of the field
    { size: 2.0, base: 0.8, col: '#ffffff', speed: 0.055, lo: 0.5, hi: 1.0 },
    // near: warm, bright, fast — and every ninth flares a cross at peak
    { size: 3.0, base: 0.95, col: '#fff3d6', speed: 0.09, lo: 0.55, hi: 1.0, flare: true },
]

const DefenderGame = () => {
    const canvasRef = useRef(null)
    const containerRef = useRef(null)
    const attractBoxRef = useRef(null) // #7969: the WATCH pill box — measured for the attract reflow
    const [paused, setPaused] = React.useState(false)
    const pausedRef = useRef(false)
    const [attractUi, setAttractUi] = React.useState(true) // #1637: DOM mirror of the attract flag
    const [watching, setWatching] = React.useState(false) // #1637 WATCH: mirrors the seat flag for the chrome
    const watchingRef = useRef(false)
    const [twoPlayer, setTwoPlayer] = React.useState(false) // #3533: hot-seat mode, mirrors the sim for the chrome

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
        let footerRO = null

        // GAME CONSTANTS
        const MINIMAP_HEIGHT = 50
        // #4699 art pass: the cabinet's mountains were a MULTICOLOURED wireframe —
        // that colour rhythm is Defender's signature, and our line ran flat white.
        // Our own invented cycle in the era's RGBI flavour; red stays out of the
        // mountains — hostile red is mutant-only (the colour-read law, #1907).
        const TERRAIN_BANDS = ['#ffffff', '#ffd23f', '#5ee39f', '#5ea8ff']
        // The rhythm (25 pts = 250 px, 16 around the planet) now lives in sim.js
        // as TERRAIN_BAND_PTS — one source with the #4704 edge-snap law; the
        // palette above stays here: colours are the renderer's voice.
        // #4714 (critique item 3 on #4699): the scanner echoes this same palette,
        // dimmed by ONE factor — the radar is a mini-map, and the dots (amber
        // humans, red mutants, white ship) must stay the loudest thing on it.
        // Derived from TERRAIN_BANDS, so there is still one palette, two views.
        const RADAR_DIM = 0.58
        const RADAR_BANDS = TERRAIN_BANDS.map((c) => {
            const v = parseInt(c.slice(1), 16)
            const d = (s) => Math.round(((v >> s) & 255) * RADAR_DIM)
            return `rgb(${d(16)},${d(8)},${d(0)})`
        })

        // RUN STATE
        let viewWidth = 0
        let viewHeight = 0
        let cameraX = 0
        let bandTerrain = null // #4704: valley-snapped band runs, cached per terrain
        let bandRuns = []
        let isAttractMode = true
        let attractTick = 0
        let tickN = 0
        let seed = 0
        let rand = seedRng(1)
        let sim = null
        let thrustFacing = 0
        let popups = [] // #1907: floating score beats that NAME the rescue chain
        let banner = null // #3533: the PLAYER N card on a seat handoff
        let holdTell = false
        let hiScore = 0
        try { hiScore = Number(localStorage.getItem(HI_KEY)) || 0 } catch { hiScore = 0 }

        // INPUT
        // #3443: ShiftLeft is the smart-bomb B (VirtualControls secondAction code).
        // #3533: in 2P mode the same pad keys belong to P1 and P2's keys are
        // separate (WASD move, Enter fire, ShiftRight bomb) — 1P keys never change.
        const keys = { ArrowUp: false, ArrowDown: false, ArrowLeft: false, ArrowRight: false, Space: false, ShiftLeft: false, KeyW: false, KeyA: false, KeyD: false, KeyS: false, Enter: false, ShiftRight: false }

        const startRun = (forcedSeed, twoPlayerMode = false) => {
            const is2P = twoPlayerMode === true
            seed = forcedSeed !== undefined && forcedSeed !== null
                ? forcedSeed >>> 0
                : (seedFromQuery(window.location.search) ?? Math.floor(Math.random() * 1000000))
            rand = seedRng(seed)
            const h = viewHeight || (containerRef.current ? containerRef.current.getBoundingClientRect().height : 600)
            sim = createSim({ rand, height: h, twoPlayer: is2P })
            isAttractMode = false
            setAttractUi(false)
            setTwoPlayer(is2P)
            watchingRef.current = false // #1637 a new run starts with the stick in your hand
            setWatching(false)
            popups = [] // #1907: a new sky, no leftovers
            banner = null // #3533: a new sky, no leftover PLAYER N card
            Object.keys(keys).forEach((k) => { keys[k] = false })
        }

        const soundEvents = () => {
            for (const ev of sim.events) {
                if (ev.t === 'killLander') audioController.playTone(150, 0.1, 'sawtooth', 0.2)
                else if (ev.t === 'killMutant') { audioController.playTone(90, 0.14, 'sawtooth', 0.22); audioController.playNoise(0.08, 0.12) }
                // #7002: the 250-point rock is HEARD, not just seen — a short
                // ice-crack (noise snap over a high square ping), distinct from
                // the lander's 150 Hz saw and the mutant's 90 Hz. Render-only;
                // the sim's killMeteor event is untouched (replays bit-exact).
                else if (ev.t === 'killMeteor') { audioController.playNoise(0.05, 0.1); audioController.playTone(700, 0.06, 'square', 0.1); popups.push({ x: ev.x, y: ev.y - 10, text: '+250', life: 70 }) } // #7053: the last silent 250 — the rock's death spot now pops, like every other payout
                // #9649: the roster's kills are HEARD and their payouts legible,
                // each voice distinct from the lander's 150 Hz saw and the
                // mutant's 90 Hz — the fast disc zaps high, the heavy bomber
                // thuds low, the pod pops soft, the swarmer cracks quick.
                else if (ev.t === 'killBaiter') { audioController.playTone(420, 0.08, 'sawtooth', 0.16); audioController.playNoise(0.05, 0.1); popups.push({ x: ev.x, y: ev.y - 10, text: '+500', life: 70 }) }
                else if (ev.t === 'killBomber') { audioController.playTone(180, 0.12, 'sawtooth', 0.18); audioController.playNoise(0.09, 0.12); popups.push({ x: ev.x, y: ev.y - 10, text: '+400', life: 70 }) }
                else if (ev.t === 'killPod') { audioController.playTone(300, 0.08, 'triangle', 0.12); popups.push({ x: ev.x, y: ev.y - 10, text: '+200', life: 70 }) }
                else if (ev.t === 'killSwarm') { audioController.playTone(560, 0.06, 'square', 0.14); popups.push({ x: ev.x, y: ev.y - 10, text: '+300', life: 70 }) }
                // the pod burst — three swarmers scattering: a rising crackle.
                else if (ev.t === 'podBurst') { audioController.playSweep(400, 1200, 0.12, 'square', 0.1); audioController.playNoise(0.07, 0.11) }
                // a mine leaving the bay — a quiet clunk, under the mix.
                else if (ev.t === 'mineDrop') { audioController.playTone(240, 0.05, 'triangle', 0.07) }
                else if (ev.t === 'catch') {
                    audioController.playSweep(300, 700, 0.12, 'triangle', 0.12)
                    popups.push({ x: sim.player.x, y: sim.player.y + 22, text: '+250', life: 70 }) // #1907
                }
                else if (ev.t === 'deliver') {
                    audioController.playTone(600, 0.08, 'square', 0.12); audioController.playTone(900, 0.12, 'square', 0.12, 0.08)
                    popups.push({ x: sim.player.x, y: sim.player.y + 24, text: '+500 RESCUED', life: 90 }) // #1907: names b19's delivery beat
                }
                else if (ev.t === 'wave') {
                    // #3453 item 3: the cabinet raises the pitch of its wave
                    // kit every wave. Ours was one sweep; now three square
                    // notes — root, third, fifth — stagger up the ladder, the
                    // whole kit climbing with the wave number (the #1531 ramp,
                    // now in tune), the old sweep kept as a quieter riser bed.
                    const root = 220 + Math.min(7, sim.wave) * 40
                    audioController.playTone(root, 0.09, 'square', 0.12)
                    audioController.playTone(root * 1.26, 0.09, 'square', 0.12, 0.09)
                    audioController.playTone(root * 1.5, 0.16, 'square', 0.12, 0.18)
                    audioController.playSweep(200, 500 + Math.min(500, sim.wave * 80), 0.25, 'square', 0.08)
                    // #9612: the beat names itself — the survivor bonus pops at
                    // the ship, the street that lived made legible. A dead
                    // street pays 0 and stays silent: the scanner's red is its
                    // own tell (#4305's law owns that state).
                    if (ev.pts > 0) popups.push({ x: sim.player.x, y: sim.player.y - 18, text: `+${ev.pts} SAVED`, life: 90 })
                }
                else if (ev.t === 'die') { audioController.playNoise(0.25, 0.25); audioController.playTone(70, 0.3, 'sawtooth', 0.2) }
                // #9391: the hostiles answer — a short falling zap per muzzle,
                // mutants hotter than landers, quiet enough to sit under the mix.
                // #9649: the roster's fast discs zap hottest of all.
                else if (ev.t === 'eshot') { audioController.playSweep(ev.from === 'mutant' ? 760 : (ev.from === 'baiter' || ev.from === 'swarmer') ? 880 : 520, 170, 0.07, 'square', 0.045) }
                // #3533: a seat handoff — two notes (P1 warm, P2 bright) and a PLAYER N card
                else if (ev.t === 'turn') {
                    const root = ev.player === 2 ? 700 : 500
                    audioController.playTone(root, 0.09, 'square', 0.12)
                    audioController.playTone(root * 1.5, 0.14, 'square', 0.12, 0.09)
                    banner = { player: ev.player, life: 130 }
                }
                else if (ev.t === 'over') {
                    audioController.playSweep(300, 60, 0.6, 'sawtooth', 0.18)
                    // #1637 WATCH: the end of the patrol is the end of the
                    // route — the seat releases silently, like the racer's flag.
                    if (watchingRef.current) { watchingRef.current = false; setWatching(false) }
                }
                else if (ev.t === 'bonus') audioController.playTone(1200, 0.15, 'square', 0.12)
                else if (ev.t === 'mutate') audioController.playTone(500, 0.06, 'square', 0.08)
                else if (ev.t === 'speedup') audioController.playSweep(300, 950, 0.3, 'square', 0.14) // #3456 stage 3: the fleet just went hot
                // #3453: the Meteor Storm. Two low descending notes as the column
                // enters, and the all-clear is the 5,000 beat the cabinet paid.
                else if (ev.t === 'bonusWave') {
                    audioController.playSweep(950, 300, 0.5, 'sawtooth', 0.12)
                    audioController.playSweep(750, 240, 0.5, 'square', 0.08, null, 0.12)
                    popups.push({ x: sim.player.x, y: sim.player.y - 26, text: 'METEOR STORM', life: 110 })
                }
                else if (ev.t === 'meteorBonus') {
                    audioController.playTone(880, 0.1, 'square', 0.14); audioController.playTone(1170, 0.1, 'square', 0.14, 0.1); audioController.playTone(1760, 0.24, 'square', 0.16, 0.2)
                    popups.push({ x: sim.player.x, y: sim.player.y - 26, text: '+5000 ALL CLEAR', life: 110 })
                }
                // #3453: the wave clock expired — a two-voice rising klaxon, square
                // lead with a sawtooth echo, the landers going aggressive.
                // the echo must LAND after the lead: playSweep's 6th slot is
                // pan, its 7th is delay — 0.22 in slot 6 panned the echo right
                // instead of delaying it (#3453 fidelity fix).
                else if (ev.t === 'waveUrgent') { audioController.playSweep(600, 1200, 0.2, 'square', 0.15); audioController.playSweep(500, 1000, 0.25, 'sawtooth', 0.1, null, 0.22) }
                else if (ev.t === 'abduct') audioController.playTone(120, 0.12, 'triangle', 0.1)
                else if (ev.t === 'humanDied') audioController.playSweep(500, 120, 0.2, 'sawtooth', 0.14)
                // #4305: desperation law — the last human died and the landers
                // went mutants on the spot. Two low falling voices (the planet
                // is lost) and the sheet names it; the counter above blinks red.
                else if (ev.t === 'overrun') {
                    audioController.playSweep(420, 90, 0.5, 'sawtooth', 0.18)
                    audioController.playSweep(320, 70, 0.6, 'square', 0.1, null, 0.25)
                    popups.push({ x: sim.player.x, y: sim.player.y - 26, text: 'PLANET OVERRUN', life: 110 })
                }
                // #9626: the planet blows — the wireframe vanishes into open
                // space. The overrun voices above are the hunt beginning; this
                // is the planet's own boom (one noise crack under a subsonic
                // fall). No popup: the vanished terrain IS the tell, and the
                // overrun sheet already names the moment.
                else if (ev.t === 'planetDead') {
                    audioController.playNoise(0.45, 0.5)
                    audioController.playSweep(130, 35, 0.8, 'sawtooth', 0.2)
                }
                // #9626: the fifth wave rebuilds the world — a rising three-note
                // rebirth over the storm's entry (the planet is restored AS the
                // Meteor Storm arrives; the Atari manual's "the rebirth of the
                // Earth attracts more Aliens"). The popup rides above the
                // storm's so the two never overlap.
                else if (ev.t === 'planetRestored') {
                    audioController.playTone(392, 0.12, 'square', 0.12)
                    audioController.playTone(523, 0.14, 'square', 0.12, 0.1)
                    audioController.playTone(659, 0.24, 'square', 0.14, 0.2)
                    popups.push({ x: sim.player.x, y: sim.player.y - 44, text: 'PLANET RESTORED', life: 120 })
                }
                // #3443: the smart bomb's boom — a subsonic sweep under a white
                // noise crack, layered over the per-kill pops already fired.
                else if (ev.t === 'bomb') { audioController.playNoise(0.3, 0.3); audioController.playSweep(90, 30, 0.45, 'sawtooth', 0.22); audioController.playFilteredNoise(0.55, 0.24, 140, 0.08) } // #3453 item 3: a low-passed rumble rolls in just after the crack — three voices, a cabinet-sized boom
            }
        }

        const handleKeyDown = (e) => {
            if (e.key === '?' || (e.shiftKey && e.key === '/')) {
                const newState = !pausedRef.current
                pausedRef.current = newState
                setPaused(newState)
                return
            }
            if (pausedRef.current) return

            if (isAttractMode || sim.over) {
                // #3533: the mode key picks the hot-seat. Any other key restarts
                // the CURRENT mode — 1P attract stays 1P, a 2P over screen stays 2P.
                if (e.code === 'Digit2' || e.key === '2') { startRun(undefined, true); return }
                if (e.code === 'Digit1' || e.key === '1') { startRun(undefined, false); return }
                startRun(undefined, !isAttractMode && sim.twoPlayer === true)
                return
            }
            // #1637 WATCH: Y seats the proven patrol (watchRoute drives the
            // real sim); any driving key hands the wheel back and the player
            // continues from exactly where the prover left it.
            // #3533: solo-demo chrome gets no seat in 2P hot-seat.
            if (!sim.twoPlayer && isWatchKey(e)) { watchingRef.current = !watchingRef.current; setWatching(watchingRef.current); if (watchingRef.current) playWatchStart(); else playWatchStop(); return }
            if (watchingRef.current && isTakeoverKey(e)) { watchingRef.current = false; setWatching(false); playWatchStop() }
            if (e.code === 'Space') keys.Space = true
            if (e.code === 'ShiftLeft') keys.ShiftLeft = true // #3443: B = smart bomb
            if (e.code === 'ArrowUp' || (!sim.twoPlayer && e.key === 'w')) keys.ArrowUp = true
            if (e.code === 'ArrowDown' || (!sim.twoPlayer && e.key === 's')) keys.ArrowDown = true
            if (e.code === 'ArrowLeft' || (!sim.twoPlayer && e.key === 'a')) keys.ArrowLeft = true
            if (e.code === 'ArrowRight' || (!sim.twoPlayer && e.key === 'd')) keys.ArrowRight = true
            if (sim.twoPlayer) {
                // #3533: P2's keyboard — WASD move, Enter fire, ShiftRight bomb
                if (e.code === 'KeyW') keys.KeyW = true
                if (e.code === 'KeyA') keys.KeyA = true
                if (e.code === 'KeyS') keys.KeyS = true
                if (e.code === 'KeyD') keys.KeyD = true
                if (e.code === 'Enter') keys.Enter = true
                if (e.code === 'ShiftRight') keys.ShiftRight = true
            }
        }

        const handleKeyUp = (e) => {
            if (e.code === 'Space') keys.Space = false
            if (e.code === 'ShiftLeft') keys.ShiftLeft = false
            if (e.code === 'ArrowUp' || (!sim.twoPlayer && e.key === 'w')) keys.ArrowUp = false
            if (e.code === 'ArrowDown' || (!sim.twoPlayer && e.key === 's')) keys.ArrowDown = false
            if (e.code === 'ArrowLeft' || (!sim.twoPlayer && e.key === 'a')) keys.ArrowLeft = false
            if (e.code === 'ArrowRight' || (!sim.twoPlayer && e.key === 'd')) keys.ArrowRight = false
            if (sim.twoPlayer) {
                if (e.code === 'KeyW') keys.KeyW = false
                if (e.code === 'KeyA') keys.KeyA = false
                if (e.code === 'KeyS') keys.KeyS = false
                if (e.code === 'KeyD') keys.KeyD = false
                if (e.code === 'Enter') keys.Enter = false
                if (e.code === 'ShiftRight') keys.ShiftRight = false
            }
        }

        // Phones: any tap starts or restarts the run.
        const handleCanvasTap = (e) => {
            if (pausedRef.current) return
            // #1637: the WATCH pill lives over the canvas on phones — its press
            // is the seat key, never a takeover tap.
            if (e && e.target && e.target.closest && e.target.closest('[data-watch-toggle]')) return
            if (isAttractMode || sim.over) { startRun(undefined, !isAttractMode && sim.twoPlayer === true); return }
            if (watchingRef.current && !sim.twoPlayer) { watchingRef.current = false; setWatching(false); playWatchStop() } // #1637 a tap takes the stick back
        }

        const resize = () => {
            if (!canvas || !ctx || !containerRef.current) return
            // #3860 — the stage fits the viewport, not just the width cap:
            // `w-full max-w-[600px] aspect-[3/4]` grew to 600x800 on short landscape
            // windows and the flex-centered spill clipped the SCORE/WAVE row off-screen.
            // fitStage caps width by height too (the p-4 shell leaves -32px); portrait
            // phones answer the same as w-full did before, so the touch laws are
            // untouched.
            const parent = containerRef.current.parentElement
            if (parent) {
                // Scout round 2 (2026-12-28): a landscape PHONE collapsed the 3/4
                // stage to a narrow column — 269x358 at 844x390, SMALLER than the
                // portrait stage, a 269 px view slice against the cabinet's wide
                // view — while the site footer's padBand top band (JALFERN.COM
                // moves above the canvas on pad phones) covered the scanner strip.
                // The cabinet is a horizontal 292x240 monitor (MAME), so a
                // landscape phone gets the cabinet's own ratio in the band the
                // footer leaves: a wider stage, a wider view slice, and the HUD
                // row never under chrome. Portrait and desktop answer exactly
                // what #3860 gave before — same ratio, same fit, no margins.
                const pw = parent.clientWidth
                const ph = parent.clientHeight
                const landscapePhone = pw > ph && ph < 560
                const ratio = landscapePhone ? 292 / 240 : 3 / 4
                let top = 0
                if (landscapePhone) {
                    const footer = document.querySelector('[data-footer="1"]')
                    if (footer) {
                        const fr = footer.getBoundingClientRect()
                        const pr = parent.getBoundingClientRect()
                        // padBand moves the footer to the top; only a band that is
                        // actually up there (and visible) is reserved.
                        if (fr.height > 0 && fr.top - pr.top < ph / 2 && getComputedStyle(footer).opacity !== '0') top = fr.bottom - pr.top + 8
                    }
                }
                const sw = fitStage(pw - 32, ph - top - 32, ratio, 600)
                if (sw > 0) {
                    containerRef.current.style.width = `${sw}px`
                    containerRef.current.style.height = `${sw / ratio}px`
                    if (top > 0) {
                        // flex items-center centres the MARGIN box in the content
                        // box [16, ph-16]; these margins put the stage's top edge
                        // exactly at the footer band instead of the viewport top.
                        containerRef.current.style.marginTop = `${top - 16}px`
                        containerRef.current.style.marginBottom = '16px'
                    } else {
                        containerRef.current.style.marginTop = ''
                        containerRef.current.style.marginBottom = ''
                    }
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
            ctx.imageSmoothingEnabled = false
        }

        const update = () => {
            tickN += 1
            // #1637 WATCH: attract and the Y seat both run watchRoute from
            // sim.js — one brain, honest from any position.
            const input = isAttractMode
                ? watchRoute(sim)
                : sim.over
                    ? { left: false, right: false, up: false, down: false, fire: false }
                    : watchingRef.current
                        ? watchRoute(sim)
                        : sim.twoPlayer
                            ? sim.active === 1
                                ? { left: keys.KeyA, right: keys.KeyD, up: keys.KeyW, down: keys.KeyS, fire: keys.Enter, bomb: keys.ShiftRight }
                                : { left: keys.ArrowLeft, right: keys.ArrowRight, up: keys.ArrowUp, down: keys.ArrowDown, fire: keys.Space, bomb: keys.ShiftLeft }
                            : { left: keys.ArrowLeft, right: keys.ArrowRight, up: keys.ArrowUp, down: keys.ArrowDown, fire: keys.Space, bomb: keys.ShiftLeft }
            if (isAttractMode) sim.player.invuln = 999999 // the demo does not die
            thrustFacing = input.left ? -1 : input.right ? 1 : 0
            // #1907: when the patrol holds fire to spare a human, tell the player.
            holdTell = !sim.over && !!input.holdTell // only watchRoute sets the flag — human input never does
            sim.step(input)
            soundEvents()
            popups.forEach((pp) => { pp.y -= 0.35; pp.life -= 1 })
            popups = popups.filter((pp) => pp.life > 0)
            // #1531 feel: thrust was silent — hum while the fighter accelerates,
            // and pulse the abduction telegraph while any lander is diving.
            if (!sim.over && sim.player.dark <= 0 && thrustFacing !== 0 && tickN % 5 === 0) {
                const hum = thrustHum(sim.player.vx) // #2167 finite at the source
                audioController.playTone(hum, 0.1, 'sawtooth', 0.045)
                // #1907: the arcade layered a rising harmonic over the hum —
                // speed is now audible, not just visible.
                audioController.playSweep(hum * 2, hum * 2 + 60, 0.08, 'square', 0.018)
            }
            if (!sim.over && tickN % 14 === 0 && sim.enemies.some((e) => isBorn(e, sim.tick) && e.state === 'descend')) { // #9669: pending members make no sound — they are not descending yet
                audioController.playSweep(140, 70, 0.2, 'triangle', 0.06)
            }
            // #9659 item 2: the haul is no longer silent. The beam stays ON
            // through the ascent (#1907) but the only voice was the single
            // abduct blip at the catch — the cabinet's abduction is a sustained
            // event. One low wobbling voice per sky for the length of the haul,
            // drifting a few Hz either way so the carrier reads as labouring
            // under its load: the telegraph sweep above owns the dive, this
            // owns the climb. Render-only — the sim never hears it, the seed
            // stream cannot shift.
            if (!sim.over && tickN % 9 === 0 && sim.enemies.some((e) => isBorn(e, sim.tick) && e.carry !== null && e.state === 'ascend')) {
                audioController.playTone(92 + Math.sin(tickN * 0.23) * 14, 0.15, 'triangle', 0.05)
            }
            // #9659 item 3: the raid is heard before it is seen. Baiters and
            // swarmers converge on the fighter with speed streaks but no sound
            // until their first shot — the original's fast discs are famous for
            // exactly that approach. One faint whine per beat while a hunting
            // disc is within 260 px, pitched and lifted by proximity so the
            // nearest threat speaks loudest as it closes the engagement window.
            // Render-only; the discs still fire on their own law.
            if (!sim.over && sim.player.dark <= 0 && tickN % 23 === 0) {
                let nearest = Infinity
                for (const e of sim.enemies) {
                    if (!isBorn(e, sim.tick)) continue
                    if (e.type !== 'baiter' && e.type !== 'swarmer') continue
                    const d = Math.abs(wrapDelta(e.x - sim.player.x)) + Math.abs(e.y - sim.player.y)
                    if (d < nearest) nearest = d
                }
                if (nearest < 260) {
                    const close = 1 - nearest / 260
                    audioController.playTone(340 + close * 480, 0.05, 'square', 0.018 + close * 0.028)
                }
            }
            if (banner) { banner.life -= 1; if (banner.life <= 0) banner = null }
            if (!sim.twoPlayer && sim.score > hiScore) {
                hiScore = sim.score
                try { localStorage.setItem(HI_KEY, String(hiScore)) } catch { /* private mode */ }
            }
        }

        const drawHuman = (h, anim) => {
            // #1907: a pod released from a dead hauler TUMBLES under a flapping
            // chute, so a drop reads as rescueable from across the planet.
            const tumble = h.state === 'falling'
            ctx.save()
            ctx.translate(h.x, h.y)
            if (tumble) ctx.rotate(Math.sin(tickN / 7 + h.x) * 0.35)
            ctx.strokeStyle = '#ffd23f'
            ctx.lineWidth = 1
            ctx.beginPath()
            ctx.arc(0, -5, 2, 0, Math.PI * 2)
            // #5211: solid head — a stick figure reads as a dot from afar.
            ctx.fillStyle = '#ffd23f'
            ctx.fill()
            ctx.moveTo(0, -3); ctx.lineTo(0, 2)
            ctx.moveTo(-3, -1); ctx.lineTo(3, -1)
            // 2-frame walk (original humanoid shuffles; legs kick when carried).
            const step = anim ? ((tickN >> 3) % 2 === 0 ? 1 : -1) : 0
            ctx.moveTo(0, 2); ctx.lineTo(-2 + step, 5)
            ctx.moveTo(0, 2); ctx.lineTo(2 + step, 5)
            if (tumble) {
                const flap = (tickN >> 2) % 2 === 0 ? 1 : 0.65
                ctx.moveTo(-6 * flap, -16)
                ctx.arc(0, -16, 6 * flap, Math.PI, 0)
                ctx.moveTo(6 * flap, -16); ctx.lineTo(1, -7)
                ctx.moveTo(-6 * flap, -16); ctx.lineTo(-1, -7)
            }
            ctx.stroke()
            ctx.restore()
        }

        const drawLander = (e) => {
            // #3453 item 2: when the fleet runs hot the mutant ITSELF blinks —
            // the cabinet's Speeders flashed bright against the plain hull, so
            // the hot body alternates blaze-yellow / hot-orange on the same
            // 4-frame cadence the radar dots use. Plain mutant keeps red.
            ctx.strokeStyle = e.type === 'mutant' ? (sim.speedMode ? ((tickN >> 2) % 2 === 0 ? '#ffd23c' : '#ff9d3c') : '#ff5555') : '#cccccc'
            ctx.lineWidth = 2
            ctx.save()
            ctx.translate(e.x, e.y)
            // #1531: the machine's sprites pulsed — legs/wings flare every few frames.
            const pulse = (tickN >> 3) % 2 === 0 ? 0 : 2
            // Speeder tell (#3456 stage 3): landerless-wave mutants run hot —
            // exhaust chevrons off the tail so the fleet going fast READS fast.
            if (e.type === 'mutant' && sim.speedMode) {
                const tr = Math.sign(e.vx) || 1
                ctx.beginPath()
                ctx.moveTo(-tr * 20, -4 - (tickN % 4))
                ctx.lineTo(-tr * 27, 0)
                ctx.moveTo(-tr * 20, 4 + (tickN % 4))
                ctx.lineTo(-tr * 27, 0)
                ctx.stroke()
                // the flashing core — a blaze square inside the hull that lights
                // on the yellow half of the blink (#3453 item 2, original art).
                if ((tickN >> 2) % 2 === 0) { ctx.fillStyle = '#ffd23c'; ctx.fillRect(-4, -4, 8, 8); ctx.fillStyle = '#cccccc' }
            }
            // Abduction telegraph: a flickering tractor beam down to the human
            // being dive-targeted, so the chain reads before the grab (#1531).
            if (e.type === 'lander' && e.state === 'descend' && e.target != null && sim.humans[e.target] && sim.humans[e.target].state === 'walk') {
                const len = sim.humans[e.target].y - e.y
                if (len > 12) {
                    ctx.strokeStyle = (tickN >> 2) % 2 === 0 ? 'rgba(120,220,255,0.45)' : 'rgba(120,220,255,0.2)'
                    ctx.beginPath()
                    ctx.moveTo(-4, 10); ctx.lineTo(-8, len)
                    ctx.moveTo(4, 10); ctx.lineTo(8, len)
                    ctx.stroke()
                    ctx.strokeStyle = '#cccccc'
                }
            }
            // #1907: the tractor stays ON through the haul — the catch rides
            // roped to the shell instead of floating detached from it.
            if (e.type === 'lander' && e.carry !== null && e.state === 'ascend') {
                ctx.strokeStyle = (tickN >> 2) % 2 === 0 ? 'rgba(120,220,255,0.5)' : 'rgba(120,220,255,0.25)'
                ctx.beginPath()
                ctx.moveTo(-3, 10); ctx.lineTo(-1, 20)
                ctx.moveTo(3, 10); ctx.lineTo(1, 20)
                ctx.stroke()
                ctx.strokeStyle = '#cccccc'
            }
            if (e.type === 'mutant') {
                // #5211: solid hull under the stroke — the cabinet's ships were
                // filled bodies; a dark tone of the identity colour keeps the
                // wireframe read while the shell stops reading as an outline.
                ctx.fillStyle = sim.speedMode ? '#4a3608' : '#3d1212'
                ctx.beginPath()
                ctx.moveTo(0, -10); ctx.lineTo(12, 0); ctx.lineTo(0, 10); ctx.lineTo(-12, 0); ctx.closePath()
                ctx.fill()
                // Diamond with wings — the mutated shell, meaner silhouette.
                ctx.beginPath()
                ctx.moveTo(0, -10); ctx.lineTo(12, 0); ctx.lineTo(0, 10); ctx.lineTo(-12, 0); ctx.closePath()
                ctx.moveTo(-12, 0); ctx.lineTo(-18, -6 - pulse)
                ctx.moveTo(12, 0); ctx.lineTo(18, -6 - pulse)
                ctx.stroke()
                // #5211 interior detail: cockpit glass / inner shell seams, so a
                // hull reads as a machine at one glance (ART.md bar 3).
                ctx.strokeStyle = sim.speedMode && (tickN >> 2) % 2 === 0 ? '#ffd23c' : '#ff8a8a'
                ctx.lineWidth = 1
                ctx.beginPath()
                ctx.moveTo(0, -5); ctx.lineTo(6, 0); ctx.lineTo(0, 5); ctx.lineTo(-6, 0); ctx.closePath()
                ctx.stroke()
            } else {
                // #11368 fix #3: the shell reads as a machine at 1x. The old
                // stroke-over-dark hull collapsed into one grey blob at cabinet
                // size — the look page's dome crown, splayed legs and tractor bar
                // (#10158) were 1px marks inside a 2px stroke. Now the shell is
                // stepped pixel blocks in three tones (lit crown cap, grey body,
                // dark underside) with 2px splayed legs and a lit tractor bar, so
                // every named part survives the downscale (pixel language #4570,
                // ART.md bar 3). Render-only: the hitbox is the sim's.
                const flare = pulse ? 1 : 0
                ctx.fillStyle = '#8b98ad'
                ctx.fillRect(-4, -9, 8, 2) // dome crown cap
                ctx.fillRect(-6, -7, 12, 2) // crown shoulder
                ctx.fillStyle = '#4a5260'
                ctx.fillRect(-8, -5, 16, 3) // shouldered hull
                ctx.fillRect(-10, -2, 20, 4) // skirt
                ctx.fillStyle = '#20242b'
                ctx.fillRect(-10, 2, 20, 2) // underside shadow
                ctx.fillRect(-6, -2, 12, 1) // bay-door seam
                ctx.fillRect(-8, -4, 2, 2) // shoulder vents
                ctx.fillRect(6, -4, 2, 2)
                ctx.fillStyle = '#8fb6cf'
                ctx.fillRect(-4, -6, 8, 2) // cockpit glass under the crown
                // splayed landing legs — 2px thighs and shins stepping outward,
                // flaring one pixel on the #1531 pulse cadence, lit foot pads
                ctx.fillStyle = '#4a5260'
                ctx.fillRect(-10, 4, 2, 3)
                ctx.fillRect(8, 4, 2, 3)
                ctx.fillRect(-11 - flare, 7, 2, 3)
                ctx.fillRect(9 + flare, 7, 2, 3)
                ctx.fillStyle = '#8b98ad'
                ctx.fillRect(-12 - flare, 9, 4, 2) // foot pads
                ctx.fillRect(8 + flare, 9, 4, 2)
                // the tractor bar beneath the hull, lit grey
                ctx.fillStyle = '#c8d2e0'
                ctx.fillRect(-6 - flare, 5, 12 + flare * 2, 2)
                if (e.carry !== null) ctx.fillRect(-6, 11, 12, 2)
            }
            ctx.restore()
        }

        // #9649 — the second wave roster. Each hull is this port's own line
        // language (vector stroke over a solid dark tone of its identity colour,
        // #5211), distinct at a glance (ART.md rule 3): the baiter is a fast
        // magenta disc trailing speed streaks, the bomber a heavy indigo drifter
        // with an open mine bay, the pod a slow mint capsule that breathes (it is
        // a container — it will burst), the swarmer a small violet dart. Mines are
        // the hazard crown: an amber spiked sphere with a blinking red arming
        // light. Every shape animates on the tick cadence the landers use.
        const drawRoster = (e) => {
            ctx.lineWidth = 2
            ctx.save()
            ctx.translate(e.x, e.y)
            const pulse = (tickN >> 3) % 2 === 0 ? 0 : 2
            if (e.type === 'baiter') {
                const dir = Math.sign(e.vx) || 1
                // speed streaks — the fast disc reads fast
                ctx.strokeStyle = 'rgba(255,94,168,0.4)'
                ctx.beginPath()
                for (let i = 0; i < 3; i++) {
                    const sy = -4 + i * 4
                    const len = 7 + ((tickN >> 2) + i * 2) % 6
                    ctx.moveTo(-dir * 12, sy); ctx.lineTo(-dir * (12 + len), sy)
                }
                ctx.stroke()
                // solid hull under the stroke
                ctx.fillStyle = '#3d1228'
                ctx.beginPath(); ctx.ellipse(0, 0, 12, 5, 0, 0, Math.PI * 2); ctx.fill()
                // the disc + dome
                ctx.strokeStyle = '#ff5ea8'
                ctx.beginPath()
                ctx.ellipse(0, 0, 12, 5, 0, 0, Math.PI * 2)
                ctx.moveTo(-5, -3); ctx.quadraticCurveTo(0, -8 - pulse, 5, -3)
                ctx.stroke()
                // a glint racing the rim — the disc spins
                ctx.fillStyle = '#ffd9ec'
                ctx.fillRect(-8 + ((tickN >> 2) % 5) * 4, -1, 2, 2)
            } else if (e.type === 'bomber') {
                // bulky hexagonal hull — the heavy drifter
                ctx.fillStyle = '#1a1f3d'
                ctx.beginPath()
                ctx.moveTo(-14, -4); ctx.lineTo(-8, -9); ctx.lineTo(8, -9); ctx.lineTo(14, -4)
                ctx.lineTo(10, 6); ctx.lineTo(-10, 6); ctx.closePath()
                ctx.fill()
                ctx.strokeStyle = '#7b8cff'
                ctx.beginPath()
                ctx.moveTo(-14, -4); ctx.lineTo(-8, -9); ctx.lineTo(8, -9); ctx.lineTo(14, -4)
                ctx.lineTo(10, 6); ctx.lineTo(-10, 6); ctx.closePath()
                // the open mine bay beneath
                ctx.moveTo(-5, 6); ctx.lineTo(-5, 10); ctx.lineTo(5, 10); ctx.lineTo(5, 6)
                // wing seams
                ctx.moveTo(-14, -4); ctx.lineTo(14, -4)
                ctx.stroke()
                // bay light — blinks fast as the drop clock winds down (telegraph)
                const cool = e.cool == null ? 200 : e.cool
                const blink = cool < 60 ? (tickN >> 1) % 2 === 0 : (tickN >> 3) % 2 === 0
                ctx.fillStyle = blink ? '#aab6ff' : '#3a4270'
                ctx.fillRect(-2, 7, 4, 2)
            } else if (e.type === 'pod') {
                const breathe = (tickN >> 4) % 2 === 0 ? 0 : 1
                // solid capsule
                ctx.fillStyle = '#0f3d30'
                ctx.beginPath(); ctx.arc(0, 0, 9 + breathe, 0, Math.PI * 2); ctx.fill()
                // the capsule + segment seams — a container, it will burst
                ctx.strokeStyle = '#8affd4'
                ctx.beginPath()
                ctx.arc(0, 0, 9 + breathe, 0, Math.PI * 2)
                ctx.moveTo(-9 - breathe, 0); ctx.lineTo(9 + breathe, 0)
                ctx.moveTo(0, -9 - breathe); ctx.lineTo(0, 9 + breathe)
                ctx.stroke()
                // the swarmers stirring inside
                ctx.fillStyle = 'rgba(138,255,212,0.3)'
                ctx.beginPath(); ctx.arc(0, 0, 4, 0, Math.PI * 2); ctx.fill()
            } else {
                // swarmer — a small violet dart, the pod's child
                const dir = Math.sign(e.vx) || 1
                ctx.strokeStyle = 'rgba(199,125,255,0.4)'
                ctx.beginPath()
                ctx.moveTo(-dir * 7, 0); ctx.lineTo(-dir * (11 + (tickN % 4)), 0)
                ctx.stroke()
                ctx.fillStyle = '#2d1240'
                ctx.beginPath()
                ctx.moveTo(dir * 8, 0); ctx.lineTo(-dir * 5, -5); ctx.lineTo(-dir * 2, 0); ctx.lineTo(-dir * 5, 5); ctx.closePath()
                ctx.fill()
                ctx.strokeStyle = '#c77dff'
                ctx.beginPath()
                ctx.moveTo(dir * 8, 0); ctx.lineTo(-dir * 5, -5); ctx.lineTo(-dir * 2, 0); ctx.lineTo(-dir * 5, 5); ctx.closePath()
                ctx.stroke()
                // a flicker at the tip — it is fast and nervous
                if ((tickN >> 1) % 2 === 0) { ctx.fillStyle = '#e9c7ff'; ctx.fillRect(dir * 8 - 1, -1, 2, 2) }
            }
            ctx.restore()
        }

        // #9649 — the mine: the bomber's floating hazard. An amber spiked crown
        // over a dark sphere with a blinking red arming light; it tumbles slowly.
        // A hazard, not a target — the laser passes through it.
        const drawMine = (m) => {
            ctx.save()
            ctx.translate(m.x, m.y)
            ctx.rotate(Math.sin((tickN + m.x) * 0.02) * 0.3)
            ctx.strokeStyle = '#ffcf5c'
            ctx.lineWidth = 1.5
            ctx.beginPath()
            for (let i = 0; i < 8; i++) {
                const a = (i / 8) * Math.PI * 2
                ctx.moveTo(Math.cos(a) * 5, Math.sin(a) * 5)
                ctx.lineTo(Math.cos(a) * 9, Math.sin(a) * 9)
            }
            ctx.stroke()
            ctx.fillStyle = '#3d2a08'
            ctx.beginPath(); ctx.arc(0, 0, 5, 0, Math.PI * 2); ctx.fill()
            ctx.strokeStyle = '#ffcf5c'
            ctx.beginPath(); ctx.arc(0, 0, 5, 0, Math.PI * 2); ctx.stroke()
            ctx.fillStyle = (tickN >> 3) % 2 === 0 ? '#ff4444' : '#5a1414'
            ctx.beginPath(); ctx.arc(0, 0, 2, 0, Math.PI * 2); ctx.fill()
            ctx.restore()
        }

        // Draw world objects at x and x±W so the seam wraps seamlessly.
        const atSeam = (fn) => {
            fn(0)
            fn(-WORLD_WIDTH)
            fn(WORLD_WIDTH)
        }

        const draw = () => {
            // #5509: a living sky — a deep gradient with a faint horizon haze,
            // never flat black. Deterministic; no RNG touched.
            const sky = ctx.createLinearGradient(0, 0, 0, viewHeight)
            // #11368: the horizon haze was the brightest thing in the frame —
            // brighter than the crust at ridge depth, so the planet read as a
            // faint smudge under a glowing void. The look page promises a BLACK
            // starfield; the haze is now a faint breath, not a glow, and every
            // sky stop sits clearly under the mass gradient's range.
            sky.addColorStop(0, '#01020b')
            sky.addColorStop(0.45, '#050b19')
            sky.addColorStop(0.8, '#081226')
            sky.addColorStop(1, '#0a1628')
            ctx.fillStyle = sky
            ctx.fillRect(0, 0, viewWidth, viewHeight)

            const p = sim.player
            // Camera follows across the wrap seam.
            cameraX = ((p.x - viewWidth / 2) % WORLD_WIDTH + WORLD_WIDTH) % WORLD_WIDTH
            const camR = cameraX + viewWidth

            ctx.save()
            ctx.translate(-cameraX, 0)

            // Stars: planet-locked, multi-tone and multi-size — and now the
            // twinkle has a REGISTER (#8752 item 2). The old field pulsed every
            // star at one speed and one 0.55–1.0 band, so at 1x the sky read as
            // a single flat flicker. Each depth tier (STAR_TIERS) carries its
            // own twinkle speed and pulse range: the deep dust barely breathes,
            // the middle shimmers, the near tier pulses hard and its brightest
            // stars flare a one-pixel cross at peak. Deterministic by index (no
            // RNG) — the scatter repeats every screenful, which the eye reads
            // as depth, not noise. #6810 kept: ~105 stars per screenful, the
            // dim tiers riding above the visibility floor.
            for (let i = 0; i < 840; i++) {
                const sx = (i * 137.5) % WORLD_WIDTH
                const sy = (i * 53.7) % viewHeight
                const tier = STAR_TIERS[i % 9 === 0 ? 2 : i % 4 === 0 ? 1 : 0]
                const twinkle = 0.5 + 0.5 * Math.sin(tickN * tier.speed + i * 1.71)
                const alpha = tier.base * (tier.lo + (tier.hi - tier.lo) * twinkle)
                atSeam((off) => {
                    const x = sx + off
                    if (x >= cameraX - 3 && x <= camR + 3) {
                        ctx.globalAlpha = alpha
                        ctx.fillStyle = tier.col
                        ctx.fillRect(x, sy, tier.size, tier.size)
                        if (tier.flare && twinkle > 0.86) {
                            // peak flare: a one-pixel cross through the star —
                            // the near tier's register, made visible at 1x
                            ctx.globalAlpha = 0.5 * ((twinkle - 0.86) / 0.14)
                            ctx.fillRect(x - 2, sy + tier.size / 2 - 0.5, tier.size + 4, 1)
                            ctx.fillRect(x + tier.size / 2 - 0.5, sy - 2, 1, tier.size + 4)
                            ctx.globalAlpha = alpha
                        }
                    }
                })
            }
            ctx.globalAlpha = 1

            // Terrain wireframe, twice for the seam — #4699: drawn in color bands
            // (see TERRAIN_BANDS); #4704: each edge sits at a valley floor
            // (terrainBandBounds, sim.js) so whole mountains render one tone.
            // Deterministic by terrain content; no RNG touched.
            // #9626: the floorless sky — a destroyed planet's terrain is null
            // and the whole wireframe stands down (the starfield IS the world);
            // the scanner's band echo empties with the cache. nPts moves to the
            // frame level and turns null-safe: the scanner reads it inside the
            // (empty) echo loop.
            ctx.lineWidth = 2
            const nPts = sim.terrain ? sim.terrain.length - 1 : 0
            if (!sim.terrain) { bandTerrain = null; bandRuns = [] }
            if (bandTerrain !== sim.terrain) {
                bandTerrain = sim.terrain
                const vb = terrainBandBounds(sim.terrain)
                bandRuns = vb.map((s, k) => {
                    let e = vb[(k + 1) % vb.length]
                    if (e <= s) e += nPts // the run that wraps the seam lifts past n
                    // #8752 item 3: the run's elevation range — peak y = lo,
                    // valley-floor y = hi. The rim-light modulation below reads
                    // brightness off it; cached with the runs, deterministic.
                    let lo = Infinity
                    let hi = -Infinity
                    for (let i = s; i <= e; i++) {
                        const y = sim.terrain[i <= nPts ? i : i - nPts]
                        if (y < lo) lo = y
                        if (y > hi) hi = y
                    }
                    return { s, e, lo, hi }
                })
            }
            // #5509: a solid mass under the ridge — the band wireframe is the
            // rim light, not the body. One path per seam copy, dark and cool,
            // so the coloured bands read as glow along the ridge line.
            // #5867: the mass is not a void — ART.md bar 3 wants grain in the
            // ground. A vertical depth gradient, faint strata contours parallel
            // to the surface, 1px speckle and a rim bounce under the ridge
            // light: all deterministic by terrain index, no RNG touched.
            // #9626: the whole mass/band pass stands down on a dead planet —
            // open space draws no wireframe.
            if (sim.terrain) {
            atSeam((off) => {
                ctx.beginPath()
                for (let i = 0; i <= nPts; i++) {
                    const x = i * 10 + off
                    const y = sim.terrain[i]
                    if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y)
                }
                ctx.lineTo(nPts * 10 + off, viewHeight)
                ctx.lineTo(off, viewHeight)
                ctx.closePath()
                const mass = ctx.createLinearGradient(0, 0, 0, viewHeight)
                // #8743: the mass sat darker than the sky's horizon stops, so at
                // 1x the crust read as a wireframe trace over a void — the
                // original's ground is a solid body. Lifted a step above the
                // horizon haze, still deepening with depth.
                // #11368: every stop now sits above the sky's range at the same
                // depth — the crust reads as a solid body against the black
                // starfield instead of sinking into it, and still deepens down.
                mass.addColorStop(0.55, '#233250')
                mass.addColorStop(0.8, '#1a2740')
                mass.addColorStop(1, '#101c30')
                ctx.fillStyle = mass
                ctx.fill()
                ctx.save()
                ctx.clip()
                // Strata: contours parallel to the surface, fainter with depth.
                // #6275: alphas raised from 0.10/0.07 — below the perceptual
                // floor on the dark mass, the geology only read as the rim line.
                // #12810: still below the floor at 1x — measured contour delta
                // ~+13 RGB over the mass, 1 px lines average out. The contours
                // now carry the ridge's own 2 px width at alphas a 1x capture
                // measures (+25/+16 RGB): ART.md bar 3 wants grain in the
                // ground, and the crust is Defender's signature body.
                ctx.lineWidth = 2
                for (let k = 1; k <= 3; k++) {
                    ctx.strokeStyle = k === 1 ? 'rgba(88,120,170,0.34)' : 'rgba(52,74,110,0.22)'
                    ctx.beginPath()
                    for (let i = 0; i <= nPts; i++) {
                        const x = i * 10 + off
                        const y = sim.terrain[i] + k * 16 + (i % 3) * 2
                        if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y)
                    }
                    ctx.stroke()
                }
                // Rim bounce: the ridge light spills a few px into the rock.
                // #12810: 0.13 measured invisible at 1x against the mass; one
                // step up so the spill reads as rock, not haze.
                ctx.strokeStyle = 'rgba(130,170,230,0.18)'
                ctx.lineWidth = 2
                ctx.beginPath()
                for (let i = 0; i <= nPts; i++) {
                    const x = i * 10 + off
                    const y = sim.terrain[i] + 2.5
                    if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y)
                }
                ctx.stroke()
                // #6275 band echo: each coloured band mirrors its ridge ~6px
                // down into the rock at low alpha, so the crust reads as a
                // layered cross-section under the rim light, not a void.
                // #12810: 0.10 measured under the 1x floor; one step up.
                ctx.lineWidth = 1.5
                for (let k = 0; k < bandRuns.length; k++) {
                    const r = bandRuns[k]
                    if (r.s * 10 + off > camR + 12 || r.e * 10 + off < cameraX - 12) continue
                    ctx.globalAlpha = 0.20
                    ctx.strokeStyle = TERRAIN_BANDS[k % TERRAIN_BANDS.length]
                    ctx.beginPath()
                    for (let i = r.s; i <= r.e; i++) {
                        const x = i * 10 + off
                        const y = sim.terrain[i <= nPts ? i : i - nPts] + 6
                        if (i === r.s) ctx.moveTo(x, y)
                        else ctx.lineTo(x, y)
                    }
                    ctx.stroke()
                }
                ctx.globalAlpha = 1
                // Speckle grain, culled to the camera window like the stars.
                // #12810: 320 chips of 1.5 px at alpha 0.10-0.24 measured under
                // the 1x floor; denser 2 px chips at a measured-floor alpha so
                // the grain survives display scaling (ART.md bar 3).
                for (let i = 0; i < 520; i++) {
                    const ti = (i * 7) % (nPts + 1)
                    const x = ti * 10 + off + ((i * 37) % 9)
                    if (x < cameraX - 3 || x > camR + 3) continue
                    const top = sim.terrain[ti] + 6
                    const depth = Math.max(8, viewHeight - top - 6)
                    const y = top + ((i * 53) % depth)
                    ctx.globalAlpha = 0.16 + ((i * 29) % 10) / 45
                    ctx.fillStyle = i % 5 === 0 ? '#020409' : '#2a3c5e'
                    ctx.fillRect(x, y, 2, 2)
                }
                ctx.globalAlpha = 1
                ctx.restore()
            })
            atSeam((off) => {
                for (let k = 0; k < bandRuns.length; k++) {
                    const r = bandRuns[k]
                    if (r.s * 10 + off > camR + 12 || r.e * 10 + off < cameraX - 12) continue
                    ctx.strokeStyle = TERRAIN_BANDS[k % TERRAIN_BANDS.length]
                    // #8752 item 3: the rim stroke was one full-bright path per
                    // run, so a band read as a uniform stripe. Vector displays
                    // modulated beam intensity; the stroke now follows the
                    // terrain — full light at each run's peak, sinking toward
                    // the valley-floor edges the band bounds sit on (#4704), so
                    // bands read as terrain-lit edges. Segments batch by
                    // quantized alpha to keep the stroke count flat; deterministic
                    // by terrain, no RNG touched.
                    const span = r.hi - r.lo
                    let curA = -1
                    ctx.beginPath()
                    for (let i = r.s; i <= r.e; i++) {
                        const x = i * 10 + off
                        const y = sim.terrain[i <= nPts ? i : i - nPts]
                        const lift = span < 8 ? 0.55 : (r.hi - y) / span
                        // #11368 fix #2: the 0.30 alpha floor swallowed valleys —
                        // whole runs at valley floors faded into the dark mass and
                        // a band read as a broken wire, not a continuous lit edge
                        // (the cabinet's terrain line is a uniform-brightness
                        // vector, no fade). Floor lifted to 0.55: valley runs stay
                        // legible while peaks still carry full light, so the
                        // terrain-lit-edge read from #8752 survives.
                        const a = Math.round((0.55 + 0.45 * Math.pow(lift, 1.25)) * 12) / 12
                        if (curA < 0) {
                            ctx.moveTo(x, y)
                            curA = a
                        } else if (a === curA) {
                            ctx.lineTo(x, y)
                        } else {
                            ctx.lineTo(x, y)
                            ctx.globalAlpha = curA
                            ctx.stroke()
                            ctx.beginPath()
                            ctx.moveTo(x, y)
                            curA = a
                        }
                    }
                    if (curA >= 0) {
                        ctx.globalAlpha = curA
                        ctx.stroke()
                    }
                    ctx.globalAlpha = 1
                }
            })
            }

            // Humans
            sim.humans.forEach((h) => {
                if (h.state === 'dead') return
                atSeam((off) => { if (h.x + off >= cameraX - 20 && h.x + off <= camR + 20) { ctx.save(); ctx.translate(off, 0); drawHuman(h, h.state === 'walk'); ctx.restore() } })
            })

            // Enemies — #9649: the roster's four hunters draw their own hulls;
            // landers and mutants keep drawLander.
            sim.enemies.forEach((e) => {
                if (e.type === 'meteor') return
                if (!isBorn(e, sim.tick)) return // #9669: pending wave members are not drawn — the trickle lands them into the level
                const draw = (e.type === 'baiter' || e.type === 'bomber' || e.type === 'pod' || e.type === 'swarmer') ? drawRoster : drawLander
                atSeam((off) => { if (e.x + off >= cameraX - 24 && e.x + off <= camR + 24) { ctx.save(); ctx.translate(off, 0); draw(e); ctx.restore() } })
            })

            // Mines (#9649): the bomber's floating hazard — drawn after the
            // fleet so a mine never hides behind a hull it is about to cross.
            sim.mines.forEach((m) => {
                atSeam((off) => { if (m.x + off >= cameraX - 20 && m.x + off <= camR + 20) { ctx.save(); ctx.translate(off, 0); drawMine(m); ctx.restore() } })
            })

            // Meteor Storm (#3453): jagged wireframe ice-rocks with westbound
            // speed streaks and a slow tumble — this port's own line language,
            // pale ice-blue so a rock never reads as a lander or a mutant.
            ctx.strokeStyle = '#9ad8ff'
            ctx.lineWidth = 1
            sim.enemies.forEach((e, i) => {
                if (e.type !== 'meteor') return
                atSeam((off) => {
                    const x = e.x + off
                    if (x < cameraX - 60 || x > camR + 60) return
                    ctx.save()
                    ctx.translate(x, e.y)
                    ctx.rotate(Math.sin((tickN + i * 9) * 0.05) * 0.35)
                    ctx.beginPath()
                    ctx.moveTo(-7, -2); ctx.lineTo(-3, -6); ctx.lineTo(3, -5); ctx.lineTo(7, -1)
                    ctx.lineTo(5, 5); ctx.lineTo(-2, 7); ctx.lineTo(-7, 3); ctx.closePath()
                    // #5211: ice body under the outline + facet seams.
                    ctx.fillStyle = '#152430'
                    ctx.fill()
                    ctx.strokeStyle = '#9ad8ff'
                    ctx.beginPath()
                    ctx.moveTo(-7, -2); ctx.lineTo(-3, -6); ctx.lineTo(3, -5); ctx.lineTo(7, -1)
                    ctx.lineTo(5, 5); ctx.lineTo(-2, 7); ctx.lineTo(-7, 3); ctx.closePath()
                    ctx.moveTo(8, -3); ctx.lineTo(16, -4)
                    ctx.moveTo(7, 2); ctx.lineTo(14, 3)
                    ctx.stroke()
                    ctx.strokeStyle = '#3f6c8c'
                    ctx.beginPath()
                    ctx.moveTo(-3, -6); ctx.lineTo(0, 2); ctx.lineTo(7, -1)
                    ctx.moveTo(0, 2); ctx.lineTo(-2, 7)
                    ctx.stroke()
                    ctx.restore()
                })
            })

            // Lasers
            ctx.strokeStyle = '#ffffff'
            ctx.lineWidth = 2
            sim.lasers.forEach((l) => {
                atSeam((off) => {
                    const x = l.x + off
                    if (x >= cameraX - 44 && x <= camR + 44) {
                        ctx.beginPath()
                        ctx.moveTo(x, l.y)
                        ctx.lineTo(x + 40 * (l.vx > 0 ? 1 : -1), l.y)
                        ctx.stroke()
                    }
                })
            })

            // Hostile rounds (#9391): the cabinet's answer — short hot dashes
            // aimed where the fighter was when the muzzle spoke. Lander rounds
            // burn amber, hunting-mutant rounds burn the mutant's own red.
            if (!sim.over) {
                ctx.lineWidth = 2
                sim.shots.forEach((sh) => {
                    const col = sh.from === 'mutant' ? '#ff5555' : '#ffb35c'
                    atSeam((off) => {
                        const x = sh.x + off
                        if (x >= cameraX - 20 && x <= camR + 20) {
                            ctx.strokeStyle = col
                            ctx.beginPath()
                            ctx.moveTo(x, sh.y)
                            ctx.lineTo(x - sh.vx * 2.2, sh.y - sh.vy * 2.2)
                            ctx.stroke()
                        }
                    })
                })
            }

            // Particles — #1907: kills read by COLOR (green lander, red mutant,
            // orange wreck, gold human), like the cabinet's bursts.
            // #3540: the three hostile blossoms read differently — lander puffs
            // (a slow growing cloud), mutant cracks (a fast streaking sliver),
            // meteor shards (cold-blue rock that arcs down) — all from the same
            // draw.
            sim.particles.forEach((pt) => {
                ctx.fillStyle = pt.col || 'white'
                if (pt.kind === 'puff') {
                    const age = 40 - pt.life
                    const grow = 2 + Math.round((age / 40) * 3)
                    ctx.globalAlpha = 0.35 + 0.65 * (pt.life / 40)
                    ctx.fillRect(pt.x - grow / 2, pt.y - grow / 2, grow, grow)
                    ctx.globalAlpha = 1
                } else if (pt.kind === 'crack') {
                    // a sliver trailing the velocity
                    ctx.strokeStyle = pt.col || 'white'
                    ctx.lineWidth = 1.5
                    ctx.beginPath()
                    ctx.moveTo(pt.x, pt.y)
                    ctx.lineTo(pt.x - pt.vx * 1.5, pt.y - pt.vy * 1.5)
                    ctx.stroke()
                } else if (pt.kind === 'shard') {
                    ctx.fillRect(pt.x, pt.y, 2, 4)
                } else {
                    ctx.fillRect(pt.x, pt.y, 2, 2)
                }
            })

            // Player — the Jupiter fighter (dark during respawn blink).
            if (p.dark <= 0 && !(p.invuln > 0 && Math.floor(tickN / 6) % 2 === 0)) {
                ctx.strokeStyle = '#ffffff'
                ctx.lineWidth = 2
                ctx.save()
                ctx.translate(p.x, p.y)
                ctx.scale(p.facing, 1)
                // #5211: solid hull + cockpit glass so the fighter reads as a
                // ship at a glance, not an arrow outline.
                // #7954: the hull was #242b38 — under the white outline it read
                // as a faint grey arrow while the mutants glowed orange. The
                // fighter is the loudest sprite on the cabinet screen (this
                // file's own header says so): a steel hull that separates from
                // the sky, a soft cool glow, and a brighter glass.
                ctx.fillStyle = '#5a6a92'
                ctx.shadowColor = 'rgba(140,200,255,0.55)'
                ctx.shadowBlur = 10
                ctx.beginPath()
                ctx.moveTo(14, 0); ctx.lineTo(-12, -6); ctx.lineTo(-12, 6); ctx.closePath()
                ctx.moveTo(-12, -6); ctx.lineTo(-18, 0); ctx.lineTo(-12, 6); ctx.closePath()
                ctx.fill()
                ctx.shadowBlur = 0
                ctx.beginPath()
                ctx.moveTo(14, 0); ctx.lineTo(-12, -6); ctx.lineTo(-12, 6); ctx.lineTo(14, 0)
                ctx.moveTo(-12, -6); ctx.lineTo(-18, 0); ctx.lineTo(-12, 6)
                ctx.moveTo(2, -4); ctx.lineTo(2, -10)
                ctx.stroke()
                ctx.fillStyle = '#aef0ff'
                ctx.beginPath()
                ctx.arc(3, 0, 2.5, 0, Math.PI * 2)
                ctx.fill()
                // #8752: the stern is machinery, not a point. An engine block
                // gives the silhouette mass — the scale tell at 1x the bare
                // arrow lacked — and its nozzle is where the plume speaks.
                ctx.fillStyle = '#38445f'
                ctx.strokeStyle = '#8fa3cc'
                ctx.lineWidth = 1
                ctx.beginPath()
                ctx.moveTo(-12, -4.5); ctx.lineTo(-19, -2.5); ctx.lineTo(-19, 2.5); ctx.lineTo(-12, 4.5)
                ctx.closePath()
                ctx.fill()
                ctx.stroke()
                if (thrustFacing === p.facing && thrustFacing !== 0) {
                    // #8752: the plume is the speedometer — its core grows with
                    // |vx| (the flight clamp is 8), and three layers (white-hot
                    // core, blue body, cool halo) read thrust at a glance where
                    // the old single white/gray flicker line did not.
                    const sp = Math.min(1, Math.abs(p.vx) / 8)
                    const L = 7 + sp * 13 + (tickN % 3)
                    ctx.save()
                    ctx.lineCap = 'round'
                    ctx.shadowColor = 'rgba(120,190,255,0.9)'
                    ctx.shadowBlur = 9
                    ctx.strokeStyle = 'rgba(130,195,255,0.35)'
                    ctx.lineWidth = 5
                    ctx.beginPath(); ctx.moveTo(-20, 0); ctx.lineTo(-20 - L, 0); ctx.stroke()
                    ctx.strokeStyle = 'rgba(175,225,255,0.75)'
                    ctx.lineWidth = 3
                    ctx.beginPath(); ctx.moveTo(-20, 0); ctx.lineTo(-20 - L * 0.72, 0); ctx.stroke()
                    ctx.shadowBlur = 0
                    ctx.strokeStyle = 'white'
                    ctx.lineWidth = 1.5
                    ctx.beginPath(); ctx.moveTo(-20, 0); ctx.lineTo(-20 - L * 0.45, 0); ctx.stroke()
                    ctx.restore()
                    // #8752: two faint streaks trail only at genuine speed —
                    // motion read off the silhouette, not guessed from position.
                    if (sp > 0.55) {
                        ctx.strokeStyle = `rgba(200,225,255,${(0.15 + 0.3 * sp).toFixed(2)})`
                        ctx.lineWidth = 1
                        ctx.beginPath()
                        ctx.moveTo(-24, -4); ctx.lineTo(-28 - 10 * sp, -4)
                        ctx.moveTo(-24, 4); ctx.lineTo(-28 - 10 * sp, 4)
                        ctx.stroke()
                    }
                } else {
                    // #8752 idle: a pilot-light nozzle dot — the engine is lit
                    // but quiet. The #7954 4px shimmer line read as a stub tail
                    // on the hull; a dot reads as a machine at rest.
                    const f = 0.4 + 0.25 * Math.sin(tickN * 0.3)
                    ctx.fillStyle = `rgba(160,210,255,${f.toFixed(2)})`
                    ctx.beginPath()
                    ctx.arc(-20, 0, 1.8, 0, Math.PI * 2)
                    ctx.fill()
                }
                ctx.restore()
                if (sim.carrying !== null) {
                    const h = sim.humans[sim.carrying]
                    // #1907: harness + kicking legs — the rescue is visibly ALIVE.
                    ctx.strokeStyle = '#ffd23f'
                    ctx.lineWidth = 1
                    ctx.beginPath()
                    ctx.moveTo(p.x, p.y + 6); ctx.lineTo(h.x, h.y - 5)
                    ctx.stroke()
                    drawHuman(h, true)
                }
            }

            // #1907: the patrol's held trigger — a yellow bracket off the nose
            // says WHY the guns stayed quiet (a friend is in the laser line).
            if (holdTell && (tickN >> 3) % 2 === 0) {
                ctx.strokeStyle = '#ffd23f'
                ctx.lineWidth = 2
                ctx.beginPath()
                const bx = p.x + p.facing * 24
                ctx.moveTo(bx, p.y - 7); ctx.lineTo(bx + p.facing * 5, p.y - 7)
                ctx.moveTo(bx, p.y + 7); ctx.lineTo(bx + p.facing * 5, p.y + 7)
                ctx.moveTo(bx, p.y - 7); ctx.lineTo(bx, p.y + 7)
                ctx.stroke()
            }

            ctx.restore()

            // #1907 + #7085: score beats drift up where they happened — but
            // they are PLACED in view space. A bomb volley resolves ±500 world
            // px while the phone slice is ~283, so the glyph is clamped fully
            // inside the view (no more "50" where "+250" meant) and an
            // off-view kill still confirms the payout at the edge, faded:
            // the score never lands silently on any device.
            ctx.textAlign = 'center'
            ctx.font = 'bold 11px monospace'
            popups.forEach((pp) => {
                const glyphW = ctx.measureText(pp.text).width
                const v = placePopup(pp, cameraX, viewWidth, glyphW)
                pp.viewX = v.cx // #7085: DEV probe reads where the glyph landed
                pp.viewFaded = v.faded
                pp.glyphW = glyphW
                ctx.globalAlpha = v.faded ? 0.55 : 1
                ctx.fillStyle = pp.life % 10 < 5 ? '#ffd23f' : '#ffffff'
                ctx.fillText(pp.text, v.cx, pp.y)
                ctx.globalAlpha = 1
            })

            // #3443: the smart-bomb detonation — the cabinet washed the whole
            // screen white for a beat; the HUD drawn after stays legible.
            if (sim.bombFlash > 0) {
                ctx.fillStyle = `rgba(255,255,255,${(sim.bombFlash / 18 * 0.75).toFixed(3)})`
                ctx.fillRect(0, 0, viewWidth, viewHeight)
            }

            // --- SCANNER (radar): the whole planet compressed up top ---
            const sc = viewWidth / WORLD_WIDTH
            ctx.fillStyle = 'black'
            ctx.fillRect(0, 0, viewWidth, MINIMAP_HEIGHT)
            ctx.strokeStyle = '#444444'
            ctx.lineWidth = 1
            ctx.strokeRect(1, 1, viewWidth - 2, MINIMAP_HEIGHT - 2)
            // #4714 terrain echo on the radar — the scanner speaks the same band
            // language as the main view (#4699 critique item 3). Reuses the cached
            // bandRuns (valley-floor edges from terrainBandBounds, sim.js), so
            // radar seams ARE the main-view seams by construction; the run that
            // wraps the planet seam continues at the radar's left edge. Pure read
            // of the same cache — zero new bounds work, no RNG, physics untouched.
            ctx.lineWidth = 2 // #11368 fix #4: the scanline read as a hairline at
            // cabinet size; two pixels and the bands carry the planet at a glance.
            for (let k = 0; k < bandRuns.length; k++) {
                const r = bandRuns[k]
                ctx.strokeStyle = RADAR_BANDS[k % RADAR_BANDS.length]
                ctx.beginPath()
                const head = Math.min(r.e, nPts)
                for (let i = r.s; i <= head; i++) {
                    const x = i * 10 * sc
                    const y = MINIMAP_HEIGHT - 4 - (viewHeight - sim.terrain[i]) * 0.06
                    if (i === r.s) ctx.moveTo(x, y); else ctx.lineTo(x, y)
                }
                ctx.stroke()
                if (r.e > nPts) { // seam run: tail at the right edge, head at the left
                    ctx.beginPath()
                    for (let i = nPts; i <= r.e; i++) {
                        const x = (i - nPts) * 10 * sc
                        const y = MINIMAP_HEIGHT - 4 - (viewHeight - sim.terrain[i - nPts]) * 0.06
                        if (i === nPts) ctx.moveTo(x, y); else ctx.lineTo(x, y)
                    }
                    ctx.stroke()
                }
            }
            // #11368 fix #4: the CRT sweep — a beam with a short decaying trail
            // crosses the planet on the scanner's own clock. Tied to sim.tick:
            // pure render, no RNG, the seed stream and every flicker above and
            // below keep their exact cadence.
            const sweepPx = ((sim.tick * 6) % WORLD_WIDTH) * sc
            for (let s = 0; s < 10; s++) {
                let x = sweepPx - s * 2
                if (x < 0) x += viewWidth // the trail wraps the seam like the bands
                ctx.fillStyle = `rgba(159,227,159,${(0.13 * (1 - s / 10)).toFixed(3)})`
                ctx.fillRect(x, 1.5, 2, MINIMAP_HEIGHT - 3)
            }
            ctx.fillStyle = 'rgba(223,255,223,0.5)'
            ctx.fillRect(sweepPx, 1.5, 1.5, MINIMAP_HEIGHT - 3)
            // radar dots flicker like the CRT scanner (#1531)
            sim.humans.forEach((h, i) => { if (h.state !== 'dead' && (tickN + i * 7) % 24 > 3) { ctx.fillStyle = '#ffd23f'; ctx.fillRect(h.x * sc - 1, MINIMAP_HEIGHT - 8, 2, 2) } })
            // #9649: the roster's four hunters get their own scanner colours —
            // the whole planet reads on one band language (main view + radar).
            const radarCol = (t) => t === 'meteor' ? '#9ad8ff'
                : t === 'mutant' ? (sim.speedMode ? '#ff9d3c' : '#ff5555')
                : t === 'baiter' ? '#ff5ea8'
                : t === 'bomber' ? '#7b8cff'
                : t === 'pod' ? '#8affd4'
                : t === 'swarmer' ? '#c77dff'
                : '#aaaaaa'
            sim.enemies.forEach((e, i) => { if (!isBorn(e, sim.tick)) return; if ((tickN + i * 5) % 18 > 2) { ctx.fillStyle = radarCol(e.type); ctx.fillRect(e.x * sc - 1, Math.max(3, Math.min(MINIMAP_HEIGHT - 3, e.y * 0.05 + 3)), 2, 2) } }) // #9669: the scanner reads the level as it stands — pending members are not on it
            // the mines read on the scanner too — the hazard is part of the picture
            sim.mines.forEach((m, i) => { if ((tickN + i * 3) % 12 > 2) { ctx.fillStyle = '#ffcf5c'; ctx.fillRect(m.x * sc - 1, Math.max(3, Math.min(MINIMAP_HEIGHT - 3, m.y * 0.05 + 3)), 2, 2) } })
            ctx.fillStyle = '#ffffff'
            // #1907: player priority — when the camera window is split by the
            // seam, the dot blinks big so you can find yourself on the far side.
            const wrapBlink = cameraX + viewWidth > WORLD_WIDTH && (tickN >> 2) % 2 === 0
            ctx.fillRect(p.x * sc - (wrapBlink ? 3 : 2), Math.max(3, Math.min(MINIMAP_HEIGHT - 3, p.y * 0.05 + 3)), wrapBlink ? 6 : 4, wrapBlink ? 4 : 3)
            // camera window (may split across the seam) — #11368 fix #4: the
            // stroked rectangle read as an empty white box at 1x; corner
            // brackets and a faint fill say "viewport", the way the HUD says
            // machine. Same geometry, same seam split — render only.
            ctx.fillStyle = 'rgba(255,255,255,0.06)'
            ctx.strokeStyle = '#9fe39f'
            ctx.lineWidth = 1.5
            const winH = MINIMAP_HEIGHT - 4
            const win = (wx, ww) => {
                if (ww <= 2) return
                ctx.fillRect(wx, 2, ww, winH)
                const a = Math.min(7, ww / 2 - 1) // bracket arm shrinks on the seam stub
                const t0 = 2.75, b0 = 2 + winH - 0.75
                ctx.beginPath()
                ctx.moveTo(wx + 0.75, t0 + a); ctx.lineTo(wx + 0.75, t0); ctx.lineTo(wx + a, t0)
                ctx.moveTo(wx + ww - a, t0); ctx.lineTo(wx + ww - 0.75, t0); ctx.lineTo(wx + ww - 0.75, t0 + a)
                ctx.moveTo(wx + 0.75, b0 - a); ctx.lineTo(wx + 0.75, b0); ctx.lineTo(wx + a, b0)
                ctx.moveTo(wx + ww - a, b0); ctx.lineTo(wx + ww - 0.75, b0); ctx.lineTo(wx + ww - 0.75, b0 - a)
                ctx.stroke()
            }
            win(cameraX * sc, Math.min(viewWidth, WORLD_WIDTH - cameraX) * sc)
            if (cameraX + viewWidth > WORLD_WIDTH) win(0, (cameraX + viewWidth - WORLD_WIDTH) * sc)

            // --- HUD: score sheet under the radar, arcade-style ---
            // #7969: on the attract screen the score sheet fades back — the
            // reflowed title keeps its glyphs out of the row, and the fade keeps
            // anything that peeks through from reading as a collision. The radar
            // stays crisp; save/restore keeps the alpha local to this block.
            ctx.save()
            if (isAttractMode) ctx.globalAlpha = 0.3
            ctx.textAlign = 'left'
            ctx.font = '14px monospace'
            if (sim.twoPlayer) {
                // 2P hot-seat: P1 left, P2 right — the active player bright, the
                // inactive one dimmed. Wave/humans/bombs are shared; each player's
                // spare-ships row shows their own count.
                const p1 = sim.players[0], p2 = sim.players[1]
                const fP = (pl) => String(pl.score).padStart(6, '0')
                ctx.textAlign = 'left'
                ctx.fillStyle = sim.active === 0 ? '#ff5555' : 'rgba(255,85,85,0.4)'
                ctx.fillText(`P1 ${fP(p1)}`, 8, MINIMAP_HEIGHT + 16)
                ctx.textAlign = 'right'
                ctx.fillStyle = sim.active === 1 ? '#ffd23f' : 'rgba(255,210,63,0.4)'
                ctx.fillText(`P2 ${fP(p2)}`, viewWidth - 8, MINIMAP_HEIGHT + 16)
                ctx.textAlign = 'center'
                const secsLeft2 = Math.max(0, Math.ceil(sim.waveClock / 60))
                ctx.fillStyle = sim.urgent ? ((sim.tick >> 3) % 2 ? '#ff5555' : '#ffd23f') : '#9fe39f'
                ctx.fillText(`WAVE ${sim.wave}  ${String(secsLeft2).padStart(2, '0')}`, viewWidth / 2, MINIMAP_HEIGHT + 16)
                ctx.fillStyle = (sim.overrun || sim.planetDead) ? ((sim.tick >> 3) % 2 ? '#ff5555' : '#7a1f1f') : '#ffffff'
                ctx.fillText(`${sim.humans.filter((h) => h.state !== 'dead').length}/${HUMAN_COUNT}`, viewWidth / 2, MINIMAP_HEIGHT + 32)
                // shared bomb stock, centered
                for (let i = 0; i < sim.bombs; i++) {
                    const bx = viewWidth / 2 - ((sim.bombs - 1) * 16) / 2 + i * 16
                    const by = MINIMAP_HEIGHT + 44
                    ctx.strokeStyle = '#9fd8ff'
                    ctx.lineWidth = 1
                    ctx.beginPath()
                    ctx.arc(bx, by + 1, 4, 0, Math.PI * 2)
                    ctx.moveTo(bx + 3, by - 2); ctx.lineTo(bx + 5, by - 5)
                    ctx.stroke()
                }
                // per-player spare ships: P1 left, P2 right
                for (let i = 0; i < p1.lives - 1; i++) {
                    const bx = 14 + i * 18, by = MINIMAP_HEIGHT + 44
                    ctx.strokeStyle = sim.active === 0 ? '#ffffff' : 'rgba(255,255,255,0.4)'
                    ctx.lineWidth = 1
                    ctx.beginPath()
                    ctx.moveTo(bx, by); ctx.lineTo(bx - 10, by + 4); ctx.lineTo(bx - 10, by - 4); ctx.closePath()
                    ctx.stroke()
                }
                for (let i = 0; i < p2.lives - 1; i++) {
                    const bx = viewWidth - 14 - i * 18, by = MINIMAP_HEIGHT + 44
                    ctx.strokeStyle = sim.active === 1 ? '#ffffff' : 'rgba(255,255,255,0.4)'
                    ctx.lineWidth = 1
                    ctx.beginPath()
                    ctx.moveTo(bx, by); ctx.lineTo(bx + 10, by + 4); ctx.lineTo(bx + 10, by - 4); ctx.closePath()
                    ctx.stroke()
                }
            } else {
                ctx.fillStyle = '#ff5555'
                ctx.fillText(String(sim.score).padStart(6, '0'), 8, MINIMAP_HEIGHT + 16)
                ctx.fillStyle = '#ffd23f'
                ctx.fillText(String(hiScore).padStart(6, '0'), 8, MINIMAP_HEIGHT + 32)
                ctx.textAlign = 'right'
                // #3453: the per-wave clock rides the WAVE row; once it hits zero and
                // the landers go urgent it blinks red — pressure you can read at a glance.
                const secsLeft = Math.max(0, Math.ceil(sim.waveClock / 60))
                ctx.fillStyle = sim.urgent ? ((sim.tick >> 3) % 2 ? '#ff5555' : '#ffd23f') : '#9fe39f'
                ctx.fillText(`WAVE ${sim.wave}  ${String(secsLeft).padStart(2, '0')}`, viewWidth - 8, MINIMAP_HEIGHT + 16)
                ctx.fillStyle = (sim.overrun || sim.planetDead) ? ((sim.tick >> 3) % 2 ? '#ff5555' : '#7a1f1f') : '#ffffff'
                ctx.fillText(`${sim.humans.filter((h) => h.state !== 'dead').length}/${HUMAN_COUNT}`, viewWidth - 8, MINIMAP_HEIGHT + 32)
                // remaining ships
                for (let i = 0; i < sim.lives - 1; i++) {
                    ctx.strokeStyle = '#ffffff'
                    ctx.lineWidth = 1
                    ctx.beginPath()
                    const bx = viewWidth - 16 - i * 18
                    const by = MINIMAP_HEIGHT + 44
                    ctx.moveTo(bx, by); ctx.lineTo(bx - 10, by + 4); ctx.lineTo(bx - 10, by - 4); ctx.closePath()
                    ctx.stroke()
                }
                // #3443: smart-bomb stock — icons under the radar on the left, mirroring
                // the spare-ships row (the cabinet's bomb readout).
                for (let i = 0; i < sim.bombs; i++) {
                    const bx = 14 + i * 16
                    const by = MINIMAP_HEIGHT + 44
                    ctx.strokeStyle = '#9fd8ff'
                    ctx.lineWidth = 1
                    ctx.beginPath()
                    ctx.arc(bx, by + 1, 4, 0, Math.PI * 2)
                    ctx.moveTo(bx + 3, by - 2); ctx.lineTo(bx + 5, by - 5)
                    ctx.stroke()
                }
            }
            ctx.restore()

            // #1907: wave-clear celebration — an expanding shock ring over the
            // planet plus a flashing banner, then the new-wave countdown tell.
            if (!isAttractMode && sim.celebrate > 0) {
                const c = sim.celebrate
                ctx.save()
                ctx.strokeStyle = c % 8 < 4 ? 'rgba(120,220,255,0.8)' : 'rgba(255,255,255,0.45)'
                ctx.lineWidth = 2
                ctx.beginPath()
                ctx.arc(viewWidth / 2, viewHeight / 2, (100 - c) * 3.4, 0, Math.PI * 2)
                ctx.stroke()
                ctx.textAlign = 'center'
                ctx.font = 'bold 26px monospace'
                ctx.fillStyle = c % 10 < 6 ? '#3dff5e' : '#ffffff'
                ctx.fillText('WAVE CLEARED', viewWidth / 2, viewHeight / 2 - 16)
                if (c <= 40 && (tickN >> 3) % 2 === 0) {
                    ctx.fillStyle = '#ffffff'
                    ctx.font = 'bold 16px monospace'
                    ctx.fillText(`GET READY — WAVE ${sim.wave}`, viewWidth / 2, viewHeight / 2 + 12)
                }
                ctx.restore()
            }

            if (isAttractMode) {
                attractTick++
                ctx.fillStyle = DIM
                ctx.fillRect(0, 0, viewWidth, viewHeight)
                ctx.textAlign = 'center'
                // #7969: the WATCH pill is DOM (bottom-anchored), so its top edge is
                // measured, not guessed: hand attractFrame the pill top and the HUD
                // row's bottom and the attract lines reflow above both. The canvas
                // maps 1:1 to the container, so the rect delta is already canvas units.
                let bands
                const pillEl = attractBoxRef.current
                if (pillEl) {
                    const cRect = canvas.getBoundingClientRect()
                    const pRect = pillEl.getBoundingClientRect()
                    if (pRect.height > 0) bands = { pillTop: pRect.top - cRect.top, topLimit: MINIMAP_HEIGHT + 62 }
                }
                for (const l of attractFrame(attractTick, viewWidth, viewHeight, bands)) {
                    ctx.font = `${l.size}px monospace`
                    ctx.fillStyle = l.col
                    ctx.fillText(l.text, l.x, l.y)
                }
            }

            // 2P: the turn banner — the fresh-spawn tell after a hot-seat pass.
            if (banner) {
                ctx.save()
                ctx.globalAlpha = Math.min(1, banner.life / 30)
                ctx.textAlign = 'center'
                ctx.font = 'bold 22px monospace'
                ctx.fillStyle = '#ffffff'
                ctx.fillText(`PLAYER ${banner.player} — GO!`, viewWidth / 2, viewHeight * 0.32)
                ctx.restore()
            }

            if (!isAttractMode && sim.over) {
                ctx.fillStyle = 'rgba(0,0,0,0.6)'
                ctx.fillRect(0, 0, viewWidth, viewHeight)
                ctx.textAlign = 'center'
                ctx.fillStyle = '#ff5555'
                ctx.font = `bold ${Math.max(22, Math.floor(viewWidth * 0.09))}px monospace`
                ctx.fillText('GAME OVER', viewWidth / 2, viewHeight / 2 - 10)
                ctx.fillStyle = '#ffffff'
                ctx.font = '14px monospace'
                if (sim.twoPlayer) {
                    const s1 = sim.players[0].score, s2 = sim.players[1].score
                    ctx.fillText(`P1  ${String(s1).padStart(6, '0')}      P2  ${String(s2).padStart(6, '0')}`, viewWidth / 2, viewHeight / 2 + 16)
                    ctx.fillStyle = '#ffd23f'
                    ctx.fillText(s1 > s2 ? 'PLAYER 1 WINS' : s2 > s1 ? 'PLAYER 2 WINS' : 'DEAD EVEN', viewWidth / 2, viewHeight / 2 + 40)
                    ctx.fillStyle = '#ffffff'
                    ctx.font = '13px monospace'
                    ctx.fillText('ANY KEY / TAP TO RESTART', viewWidth / 2, viewHeight / 2 + 64)
                    ctx.fillStyle = '#8fa8b0'
                    ctx.font = '11px monospace'
                    ctx.fillText('1 / 2 — SWITCH MODE', viewWidth / 2, viewHeight / 2 + 86)
                } else {
                    ctx.fillText(`SCORE ${sim.score}  WAVE ${sim.wave}`, viewWidth / 2, viewHeight / 2 + 16)
                    ctx.fillStyle = '#ffd23f'
                    ctx.fillText('ANY KEY / TAP TO RESTART', viewWidth / 2, viewHeight / 2 + 40)
                }
            }
        }

        const init = () => {
            resize()
            startRun()
            isAttractMode = true // the first run demos itself until a key or tap
            setAttractUi(true) // #1637: startRun() flipped the mirror — the pill belongs on the attract screen

            window.addEventListener('keydown', handleKeyDown)
            window.addEventListener('keyup', handleKeyUp)
            window.addEventListener('resize', resize)
            canvas.addEventListener('pointerdown', handleCanvasTap)
            canvas.focus()

            // The footer band can change size after mount (the game-label row
            // lands, safe-area insets apply) — re-fit when it does, so the
            // reserved strip on a landscape phone always matches the chrome
            // actually on screen. resize() never touches the footer, so this
            // cannot loop.
            if (typeof ResizeObserver !== 'undefined') {
                const footer = document.querySelector('[data-footer="1"]')
                if (footer) {
                    footerRO = new ResizeObserver(() => resize())
                    footerRO.observe(footer)
                }
            }

            animationFrameId = requestAnimationFrame(loop)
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
        init()

        // QA contract (#377)
        exposeGame({
            id: 'defender',
            buttons: ['left', 'right', 'up', 'down', 'a', 'b'], // #3443: b = smart bomb
            reset: (s) => {
                tickN = 0
                startRun(s >>> 0)
            },
            tick: (pad) => {
                if (sim.over) { tickN += 1; return }
                if (isAttractMode) startRun()
                keys.ArrowLeft = !!pad.left
                keys.ArrowRight = !!pad.right
                keys.ArrowUp = !!pad.up
                keys.ArrowDown = !!pad.down
                keys.Space = !!pad.a
                keys.ShiftLeft = !!pad.b // #3443
                update()
            },
            state: () => ({
                tick: tickN,
                score: sim ? sim.score : 0,
                done: sim ? sim.over : false,
                seed,
                lives: sim ? sim.lives : START_LIVES,
                wave: sim ? sim.wave : 1,
                humans: sim ? sim.humans.filter((h) => h.state !== 'dead').length : 0,
                enemies: sim ? sim.enemies.length : 0,
                incoming: sim ? sim.enemies.filter((e) => !isBorn(e, sim.tick)).length : 0, // #9669: additive — wave members pending their arrival tick
                playerX: sim ? Math.round(sim.player.x) : 0,
                bombs: sim ? sim.bombs : BOMBS_PER_WAVE, // #3443 (additive)
                urgent: sim ? sim.urgent : false, // #3453: wave clock expired — landers hot
                clock: sim ? sim.waveClock : 0,
                // #3533: additive hot-seat fields (1P reports twoPlayer:false, active:0)
                twoPlayer: sim ? sim.twoPlayer : false,
                active: sim ? sim.active : 0,
                players: sim ? sim.players.map((p) => ({ score: p.score, lives: p.lives })) : undefined,
            }),
            canvas: () => canvas,
            // snapshot/restore omitted: the seeded rand closure is not JSON-serializable (#391).
        })

        // production report carries the seed (#1473)
        exposeFeedbackState(() => ({
            tick: tickN,
            score: sim ? sim.score : 0,
            done: sim ? sim.over : false,
            seed: seed,
            lives: sim ? sim.lives : START_LIVES,
            wave: sim ? sim.wave : 1,
        }))

        if (import.meta.env.DEV) {
            // #1637 watchcheck probes: is the prover patrolling, did it blip,
            // and a serializable slice of the world for the advance predicates.
            window.__defenderTest = {
                watching: () => watchingRef.current && !isAttractMode && !(sim && sim.over),
                watchSfx: watchSfxLog,
                probe: () => ({
                    screen: isAttractMode ? 'attract' : sim && sim.over ? 'over' : 'play',
                    tick: tickN, score: sim ? sim.score : 0, lives: sim ? sim.lives : START_LIVES,
                    wave: sim ? sim.wave : 1, enemies: sim ? sim.enemies.length : 0,
                    humans: sim ? sim.humans.filter((h) => h.state !== 'dead').length : 0,
                    playerX: sim ? Math.round(sim.player.x) : 0, playerY: sim ? Math.round(sim.player.y) : 0,
                    bombs: sim ? sim.bombs : BOMBS_PER_WAVE, bombFlash: sim ? sim.bombFlash : 0, // #3443
                    // #3533: additive hot-seat fields (1P reports twoPlayer:false, active:0)
                    twoPlayer: sim ? sim.twoPlayer : false,
                    active: sim ? sim.active : 0,
                    players: sim ? sim.players.map((p) => ({ score: p.score, lives: p.lives })) : undefined,
                    overrun: sim ? sim.overrun : false, // #4305: desperation law has fired
                    planetDead: sim ? sim.planetDead : false, // #9626: the planet blew — open space until the fifth wave
                    // #7053: drive surface — the floating score beats as drawn and
                    // the storm's rock count, so a browser drive can assert the
                    // +250 popup at a meteor kill instead of guessing from pixels.
                    // #7085: plus where each glyph was actually PLACED (view space),
                    // whether it was clamped/faded, the view slice and the rock
                    // band's x's — the phone-volley repro is now probe-able.
                    popups: popups.map((pp) => ({ x: Math.round(pp.x), y: Math.round(pp.y), text: pp.text, viewX: pp.viewX == null ? null : Math.round(pp.viewX), faded: !!pp.viewFaded, glyphW: pp.glyphW == null ? null : Math.round(pp.glyphW) })),
                    viewWidth: Math.round(viewWidth),
                    meteorXs: sim ? sim.enemies.filter((e) => e.type === 'meteor').map((e) => Math.round(e.x)) : [],
                    meteors: sim ? sim.enemies.filter((e) => e.type === 'meteor').length : 0,
                }),
                // #4305: DEV-only — extinction script for the desperation leg
                killHumans: () => { if (sim) sim.humans.forEach((h) => { if (h.state !== 'carried') h.state = 'dead' }) },
                // #9626: DEV-only — field wipe for the planet-destruction leg
                // (the wave beat needs an empty field; same precedent as killHumans)
                clearField: () => { if (sim) sim.enemies.length = 0 },
            }
        }

        return () => {
            window.removeEventListener('keydown', handleKeyDown)
            window.removeEventListener('keyup', handleKeyUp)
            window.removeEventListener('resize', resize)
            canvas.removeEventListener('pointerdown', handleCanvasTap)
            cancelAnimationFrame(animationFrameId)
            if (footerRO) footerRO.disconnect()
            if (import.meta.env.DEV && window.__defenderTest) delete window.__defenderTest
            unexposeGame()
            unexposeFeedbackState()
        }
    }, [])

    return (
        <div className="fixed inset-0 bg-black flex items-center justify-center p-4">
            <div ref={containerRef} className="relative w-full max-w-[600px] max-h-full aspect-[3/4] border-2 border-neutral-800 rounded-lg overflow-hidden shadow-2xl shadow-neutral-900 bg-black">
                <canvas ref={canvasRef} className="block w-full h-full" />
                {paused && <PauseOverlay game={GAMES.find(g => g.label === 'DEFENDER')} onResume={handleResume} />}
                {/* #1654: the discoverable WATCH line, before the first Y press. */}
                {/* #3533: the solo demo gets no seat in 2P hot-seat; the line says how to take it. */}
                {attractUi && !paused && (
                    <div ref={attractBoxRef} className="absolute inset-x-0 z-[70] flex flex-col items-center gap-1.5 rounded-2xl bg-black/75 border border-emerald-900/80 px-5 py-2.5 pointer-events-none" style={{ bottom: '24%' }}>
                        <AttractWatchButton />
                        <div className="text-neutral-200/80 font-mono text-[11px] tracking-widest">PRESS 2 — 2 PLAYER HOT-SEAT (DESKTOP KEYBOARD)</div>
                        <div className="text-emerald-200/80 font-mono text-[11px] tracking-widest">{WATCH_ATTRACT_HINT}</div>
                    </div>
                )}
                {/* #1637 WATCH — the proven patrol flies; any key, pad push or tap takes over.
                    #3533: the seat is 1P-only — phones get the 1P pad, so no WATCH in 2P. */}
                {!attractUi && !twoPlayer && watching && <WatchToast className="fixed z-50" />}
                {!attractUi && !twoPlayer && !paused && (
                    <div className="fixed z-50 pointer-events-auto" style={{ top: 'calc(4.75rem + var(--sat, 0px))', right: 'calc(0.75rem + var(--sar, 0px) + var(--rail-w, 0px))' }}>
                        <WatchButton on={watching} />
                    </div>
                )}
            </div>
            <VirtualControls secondAction={{ label: 'BOMB', code: 'ShiftLeft' }} />
        </div>
    )
}

export default DefenderGame
