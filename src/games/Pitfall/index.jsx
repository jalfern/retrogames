import React, { useEffect, useRef } from 'react'
import { audioController } from '../../utils/AudioController'
import PauseOverlay from '../../components/PauseOverlay'
import VirtualControls from '../../components/VirtualControls'
import { GAMES } from '../../config/games'
import { exposeFeedbackState, unexposeFeedbackState, exposeGame, unexposeGame, contractHoldsLoop } from '../../utils/gameContract'
import { attractFrame, DIM } from './attract.js'
import { pickMount } from './river.js'

const PitfallGame = () => {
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

        // CONSTANTS
        const SCREEN_WIDTH = 800 // Virtual Width
        const SCREEN_HEIGHT = 600
        const GROUND_Y = 450
        const UNDERGROUND_Y = 550
        // #5230 — the walk-through dip: a tunnel crossing dips the frame dark for
        // a beat instead of snapping at the edge. Purely visual — the crossing's
        // law (tunnelAt, step) is untouched.
        const TUNNEL_DIP = 12
        // #5818 — the ROM's scorpion move law (Jentzsch v0.9, moveScorpion:
        // "move the scorpion towards harry"). The scorpion tracks Harry's x at
        // one ROM pixel per eight frames — ×5 scale: SCORP_STEP px per
        // SCORP_GATE ticks — and stops when it arrives. The ROM's arrive check
        // is `beq` on a zero difference: 1px steps always land exactly on
        // Harry's x, but 5px steps can't, so at this scale "gap under one
        // step" is the arrival. No edge pause, no reversal — those were #5230's
        // invention; the ROM has neither. When Harry moves away it re-tracks.
        const SCORP_STEP = 5
        const SCORP_GATE = 8
        // #5230 item 6 — the cave token: a rare bonus gem deep in the tunnels.
        // Purely additive: it never touches the 32-treasure escape law.
        const CAVE_TOKEN_VALUE = 250
        const PLAYER_SPEED = 4
        const JUMP_FORCE = -10
        const GRAVITY = 0.65
        // #5817 — ROM-scale hole fall-bounds. The ROM's HoleBoundsTab (Jentzsch
        // v0.9) lists each hole scene's fall zones in 160px-screen units; ×5 to
        // our 800px width. loopBounds drops Harry when low < x <= high (anchor
        // 0): single 72/79 → (360,395]; triple 44/55, 72/79, 96/107 →
        // (220,275], (360,395], (480,535]. These narrow cracks are the ONLY
        // zones a pit-room floor is missing — the old wide bands (300–500 /
        // 180–300 / 340–460 / 500–620) were an invention, now retired.
        const HOLE_BANDS = {
            single: [[360, 395]],
            triple: [[220, 275], [360, 395], [480, 535]],
        }
        const holeBandAt = (x, pattern) =>
            (HOLE_BANDS[pattern] || []).some(([a, b]) => x > a && x <= b)
        // #5052 — the honest vine grab. The box is a hand's reach at the tip
        // (was 40×60 of thin air), so a crossing must MEET the vine: run to
        // the bank, watch the swing, jump as it comes to you. VINE_REACH_* is
        // the wider near-miss window that draws the arms-up pose and blips
        // once — close-but-missed must read as a miss, not as silent air.
        // VINE_LEAD_* is how far east (px) an inbound tip sits when a bank
        // jump will meet it at the apex; the reel and the offer wink share it.
        const VINE_GRAB_DX = 20, VINE_GRAB_DY = 40
        const VINE_REACH_DX = 64, VINE_REACH_DY = 80
        const VINE_LEAD_LO = 130, VINE_LEAD_HI = 210, VINE_OFFER_Y = 315
        const VINE_BANK_X = 292 // solid ground west of the hole (hole starts at 300)
        const TOTAL_TREASURES = 32
        // #4894 — the way out. Screen 0 is the home screen; the original's
        // screen 1 is plain jungle with the ladder up at its left edge.
        const ESCAPE_X = 30 // ladder x on screen 0
        const CANOPY_Y = 140 // top of the escape ladder; reaching it ends the run
        // #4915 — the timed river swim (Activision 1982 law). Crocs cycle on the
        // existing 180-tick clock: rideable at the surface, visibly SINKING for a
        // warning window, then submerged (and fatal). In water Harry strokes slow
        // and the current drags him downstream — the crossing is timing, not speed.
        const WATER_Y = 476 // feet line while swimming (head stays above the surface)
        const SWIM_SPEED = 2.5 // ~60% of a run — the river is not a road
        const CURRENT_DRIFT = 0.35 // downstream pull while in the water
        const CROC_SINKING = 110 // phase where the back starts to go down (warning)
        const CROC_SUNK = 140 // phase where the croc is under — riders are taken
        // #4943 — the deep tier: wide rivers (>= 280px, the big-back class #4927
        // already draws) run deep, and the water does not carry you. In deep
        // water without a mount Harry sinks; when the timer runs out, the river
        // takes him. Gator backs are the only dry ground — the mercy verdict
        // still rules, so a surfaced back catches a sinking swimmer.
        const DEEP_WIDTH = 280 // the width at which a river goes deep
        const SINK_TICKS = 60 // how long deep water holds a swimmer: one second
        // #4930 — the Alligator Cavern: screen 0's underground, the escape the
        // endings implied. The cave floor opens on a pool whose only dry ground
        // is gator backs (same surfacing + mercy laws as the surface rivers,
        // #4915/#4921), and the far bank carries the quick-climb — a ladder up
        // through the canopy, faster than any other ladder in the jungle.
        const CAVE_POOL = { left: 240, right: 520 } // the trench cut into the cave floor
        const CAVE_SWIM_Y = 578 // feet line in the cavern water (28px below the bank)
        const CLIMB_X = 130 // the quick-climb, on the west bank
        const QUICK_CLIMB_SPEED = 3 // px/tick against the normal 2 — quick, it is
        const GOAL_CARD_TICKS = 360 // #4964 — the first-screen goal card lives six seconds
        // #4995 — the per-screen fuse: the original's per-screen timer paid the
        // moment Harry set foot on the next screen. Ours: thirty seconds of
        // window per screen; the crossing pays the whole seconds left × 10,
        // once per screen — first visit only, so pacing back and forth over a
        // border can never farm the fuse.
        const SCREEN_FUSE_TICKS = 30 * 60
        // #5035 — the trip speed-ramp (Activision 1982 law): the original's
        // jungle is a 26-screen circuit, and every trip around it raises the
        // pace — logs roll faster, gators snap faster, the bonus timer
        // tightens. Ours: every 26 DISTINCT screens walked is a trip, and the
        // pace steps up 12.5% per trip to a cap of 1.5×. Capped on purpose:
        // a rhythm the player learned on trip 1 stays learnable on trip 9 —
        // faster, but the same game. Screen fixes (#4921/#5027) are untouched:
        // the ramp scales clocks, never layouts.
        const TRIP_CROSSINGS = 26 // the original's circuit length, in screens
        const PACE_MAX_LEVEL = 4 // 1 + 4 × 0.125 = 1.5× — the cap
        const PACE_STEP = 0.125

        // GAME STATE
        let currentScreen = 0
        let roomType = 'ground'
        let gameTime = 0
        let score = 2000
        let scoreFlash = 0 // #4964 — ticks the score readout flashes after a drain
        let scorePops = [] // #4964 — floating "-N" deductions where the loss happened
        let goalCardT = 0 // #4964 — ticks since the run started; the goal card's window
        let timeLeft = 20 * 60
        let lives = 3
        let gameOver = false
        let escaped = false // #4894 — run ended by the canopy ladder, not by clock or lives
        let escapeBonus = 0
        let escapeRoute = null // #4930 — 'canopy' (screen 0's ladder) or 'cavern' (the quick-climb)
        let contractSeed = 0 // contract honesty: the jungle is fixed, the seed picks the entry screen
        let isAttractMode = true
        let attractTick = 0
        let roomTreeBits = 0
        let holePattern = 'none'
        let undergroundWallSide = 'left'
        let hasUndergroundWall = false
        let tarPitPhase = 0
        // #5193 — the quicksand's color, per the ROM's GroundTypeTab: black
        // (scenes 5/6) or blue (scene 7). Read only on quicksand rooms.
        let quicksandColor = 'black'
        // #4921 — the river of THIS screen: varied crossings (Activision 1982
        // law). The original changed the pool's width and its croc count from
        // screen to screen; here the layout is a designed river ROM keyed by
        // the screen's place in the 3-screen crossing cycle (#5027) — same
        // screen, same river, every run. Default matches the old uniform 200px
        // pool so non-croc screens are unaffected.
        let river = { left: 300, right: 500, width: 200, deep: false }
        let collectedTreasures = new Set()
        // #5230 item 6 — the cave tokens have their own ledger, deliberately:
        // the escape bonus counts collectedTreasures.size only, so a gem never
        // shades the 32-treasure law. Persisted across deaths and screen
        // reloads, exactly like the treasure guard below.
        let collectedCaveTokens = new Set()
        // #4995 — the fuse state: ticks spent on the current screen, the
        // screens whose crossing bonus this run has already claimed, and what
        // the last crossing paid (0 when it paid nothing — gates read it right
        // after the crossing, before the next one overwrites it).
        let screenTicks = 0
        let screensPaid = new Set()
        let crossings = 0 // #5035 — borders crossed this run; TRIP_CROSSINGS make a trip
        let trip = 0 // #5035 — completed trips around the jungle; drives the pace ramp
        let crossBonus = 0

        // INPUT
        const keys = {
            ArrowUp: false,
            ArrowDown: false,
            ArrowLeft: false,
            ArrowRight: false,
            Space: false
        }

        // PLAYER
        let player = {
            x: 50,
            y: GROUND_Y,
            w: 16,
            h: 32,
            vx: 0,
            vy: 0,
            state: 'idle', // idle, run, jump, climb, swing, swim, ride, spin, stun, dead
            onGround: true,
            onLadder: false,
            climbOn: null, // #5194 — which ladder-kind holds the climb (shaft vs ladder)
            wallTouch: false, // #5817 — Harry is against the underground wall this tick (thud onset gate)
            vine: null,
            climbRiser: null, // #4995 — the cave riser Harry is climbing (terrain, not an object)
            rideOn: null, // the croc Harry is riding across the river (#4915)
            sinkT: 0, // #4943 — ticks spent sinking in deep water (>= DEEP_WIDTH)
            paddleT: 0, // #4927 — paddle-off strokes right after hopping a mount
            vineCooldown: 0,
            reachT: 0, // #5052 — ticks left of the arms-up reach pose (near-miss)
            reachBlip: true, // #5052 — one blip per airborne episode: armed on the jump
            reachFires: 0, // #5052 — near-miss cues fired (harness counts them)
            spinT: 0, // #4985 — the late-release tumble's rotation clock
            stunT: 0, // #4985 — ticks of dizziness left after a spin-out landing
            knockbackCooldown: 0,
            deathTimer: 0,
            deathFlash: false,
            isFalling: false
        }

        // #4964 — the one drain path: a point loss is faithful (the original is
        // a drumbeat of small losses), but the player has to SEE it. Every
        // deduction flashes the score readout and floats the amount where the
        // loss happened. Any raw Math.max clamp of the score anywhere else is
        // a silent drain — pitfallcheck's source gate keeps the path single.
        const drainScore = (amount, px, py) => {
            if (amount <= 0) return
            score = score > amount ? score - amount : 0
            scoreFlash = 30
            if (scorePops.length < 8) scorePops.push({ x: px, y: py, text: `-${amount}`, t: 45 })
        }

        // #5035 — the pace the jungle runs at: one step up per completed trip
        // (#TRIP_CROSSINGS borders), capped. Every moving clock reads this:
        // croc snap, log roll, and the fuse burn (a faster fuse pays less —
        // the original's tightening bonus timer). Pure function of crossings,
        // so the ramp is deterministic: same script, same pace history.
        const paceLevel = () => Math.min(trip, PACE_MAX_LEVEL)
        const paceMul = () => 1 + PACE_STEP * paceLevel()
        // #5035 — every TRIP_CROSSINGS DISTINCT screens under your boots is a
        // trip around the jungle and the pace steps up (capped). Derived from
        // screensPaid, not raw borders: ping-ponging one border can't farm the
        // ramp any more than it can farm the fuse (#4995 honesty). A rising
        // sweep marks the bump — the player hears the jungle speed up on the
        // trip it happens.
        const bumpTrip = () => {
            crossings++
            const t = Math.floor((screensPaid.size - 1) / TRIP_CROSSINGS)
            if (t <= trip) return
            trip = t
            // the sweep rings only when the pace actually stepped — past the
            // cap the jungle keeps its word, and promises silence, not lies
            if (trip <= PACE_MAX_LEVEL) audioController.playSweep(420, 980, 0.18, 'triangle', 0.05)
        }

        // #4995 — the per-screen fuse: every screen is a 30-second countdown,
        // and crossing its border pays what is left of it (×10). The law is
        // FIRST-VISIT-ONLY — the original charges you once per screen, and a
        // set of visited screens makes the border ping-pong unfarmable. Death
        // does not refund a screen; only a fresh run does.
        const payCrossing = (dest) => {
            dest = ((dest % 255) + 255) % 255
            crossBonus = 0
            if (screensPaid.has(dest)) return
            screensPaid.add(dest)
            const secsLeft = Math.max(0, Math.floor((SCREEN_FUSE_TICKS - screenTicks) / 60))
            if (secsLeft <= 0) return
            crossBonus = secsLeft * 10
            score += crossBonus
            if (scorePops.length < 8) {
                scorePops.push({
                    x: Math.max(50, Math.min(player.x, SCREEN_WIDTH - 50)),
                    y: player.y - 40,
                    text: `+${crossBonus}`,
                    t: 45,
                    good: true
                })
            }
            audioController.playTone(880, 0.07, 'square', 0.05)
        }

        // #4985 — the spin-out's landing, both floors: a late vine release
        // tumbles Harry into the ground; he stays down dizzy for half a
        // second (~30 ticks), takes no input, then stands back up.
        const spinLand = () => {
            player.state = 'stun'
            player.stunT = 30
            player.spinT = 0
            player.vx = 0
            audioController.playNoise(0.16, 0.12) // the face-first thud
            audioController.playTone(90, 0.14, 'square')
        }

        // #4964 item 4 — the near-miss invitation's light: a soft column behind
        // a ladder Harry can reach but has not lined up with, breathing on a
        // half-hertz sine so it reads as an offer, not an alarm. The grab law
        // itself is untouched — this only shows what the Up he is already
        // holding is waiting for.
        const drawLadderHint = (ctx, x, topY, height) => {
            ctx.fillStyle = `rgba(252,252,104,${(0.14 + 0.06 * Math.sin(gameTime / 5)).toFixed(3)})`
            ctx.fillRect(x - 16, topY, 32, height)
        }

        // #5062 — the 2600's cues. The shorthand set (Tarzan yell, treasure
        // fanfare, Dragnet death) is replaced by recreations of Activision's
        // Pitfall! (Atari 2600, 1982) voices on our synth primitives: tone
        // shapes are approximations from memory of the originals — no assets,
        // same as everything else here. The counters ride the state wire so
        // gates can PROVE each named event speaks: headless ears count cues,
        // not hertz. A cue that fires silently is a cue that never happened.
        const cues = { ping: 0, yodel: 0, glug: 0, bloop: 0, splash: 0, wail: 0 }
        const resetCues = () => { for (const k in cues) cues[k] = 0 }
        const cuePing = () => { // vine caught: the bright rising ping
            cues.ping++
            audioController.playTone(988, 0.05, 'square', 0.08)
            audioController.playTone(1319, 0.09, 'square', 0.07, 0.07)
        }
        const cueBloop = () => { // bonus item: the short falling blip
            cues.bloop++
            audioController.playTone(880, 0.05, 'square', 0.08)
            audioController.playTone(660, 0.08, 'square', 0.08, 0.06)
        }
        const cueYodel = () => { // into the pit: the long falling whistle
            cues.yodel++
            audioController.playSweep(880, 110, 0.5, 'sawtooth', 0.08)
            audioController.playSweep(440, 60, 0.5, 'triangle', 0.05)
        }
        const cueGlug = () => { // into the tar: three low rising blips
            cues.glug++
            audioController.playTone(300, 0.07, 'square', 0.10)
            audioController.playTone(230, 0.07, 'square', 0.09, 0.09)
            audioController.playTone(170, 0.10, 'square', 0.08, 0.18)
        }
        const cueWail = (delay = 0) => { // the death: the two-part falling wail
            cues.wail++
            audioController.playSweep(560, 170, 0.34, 'sawtooth', 0.09, null, delay)
            audioController.playSweep(240, 80, 0.32, 'sawtooth', 0.08, null, delay + 0.3)
        }

        const killPlayer = (penalty = 100, wailDelay = 0) => {
            if (player.state === 'dead') return
            player.state = 'dead'
            player.deathTimer = 90
            player.vx = 0
            player.vy = 0
            // #4915 — the river resets its mounts when it takes a life: a respawn
            // must never face a half-sunk gang (the drag that killed you could
            // chain into a second unfair death).
            player.rideOn = null
            player.sinkT = 0 // #4943 — the next plunge starts fresh
            player.spinT = 0 // #4985 — the death takes the tumble and the dizzy with it
            player.stunT = 0
            if (roomType === 'croc_pit' || currentScreen === 0) { // #4930 — the cavern resets too
                activeObjects.forEach(o => {
                    if (o.type === 'croc') { o.mouthTimer = o.spawnPhase; o.sinking = false; o.submerged = false; o.squash = 0 }
                })
            }
            drainScore(penalty, player.x, player.y - 40) // #4964 — the death's cost, seen
            // #5062 — the original's dying wail: a two-part falling glide,
            // replacing the Dragnet-style descending shorthand. wailDelay lets
            // the tar's glug finish before the cry (the original's order).
            cueWail(wailDelay)
        }

        // PALETTE — Atari 2600 TIA NTSC colors
        const PALETTE = {
            g: '#74B474', // $C8 Yellow-green (Harry's shirt)
            w: '#E08888', // $4A Pink/skin (Harry's legs)
            s: '#FFCCAA', // Skin tone (face/arms)
            b: '#000000', // $00 Black
            r: '#9C2020', // $42 Dark red (ring, accents)
            l: '#646410', // $12 Olive-brown (logs, trunks)
            y: '#FCFC68', // $1E Bright yellow
            e: '#6C9850', // $D6 Green (general)
            h: '#ECECEC', // $0E Near-white
            n: '#444400', // $10 Dark olive (BROWN-2)
            d: '#143800', // $D0 Very dark green (crocs)
            v: '#909090', // $06 Grey
            o: '#FCBC94', // $3E Peach-orange (fire)
            k: '#848424', // $14 Lighter olive (BROWN+2)
            t: '#345C1C', // $D2 Dark yellow-green (Harry's hat)
            u: '#386890'  // $A4 Blue/teal (sky, water)
        }

        const SPRITES = {
            harry_reach: [ // #5052 — arms-up near-miss: fists thrown, vine just out of the box
                "s      s",
                " s    s ",
                "  tttt  ",
                " tttttt ",
                "  ssss  ",
                " sb  bs ",
                "  ssss  ",
                "  gggg  ",
                " gggggg ",
                "sggggggs",
                "sggggggs",
                " gggggg ",
                "  gggg  ",
                "  gggg  ",
                "  wwww  ",
                " ww  ww ",
                " ww  ww ",
                " ww  ww ",
                " bb  bb ",
                " bb  bb ",
                "bb    bb"
            ],
            harry_idle: [
                "  tttt  ",
                " tttttt ",
                "  ssss  ",
                " sb  bs ",
                "  ssss  ",
                "  gggg  ",
                " gggggg ",
                "sggggggs",
                "sggggggs",
                " gggggg ",
                "  gggg  ",
                "  gggg  ",
                "  wwww  ",
                " ww  ww ",
                " ww  ww ",
                " ww  ww ",
                " ww  ww ",
                " bb  bb ",
                " bb  bb ",
                "bb    bb"
            ],
            harry_run_0: [
                "  tttt  ",
                " tttttt ",
                "  ssss  ",
                " sb  bs ",
                "  ssss  ",
                "  gggg  ",
                " gggggg ",
                "sggggggs",
                "sggggggs",
                " gggggg ",
                "  gggg  ",
                "  gggg  ",
                "  wwww  ",
                " ww  ww ",
                " ww  ww ",
                " ww  ww ",
                " bb  bb ",
                " bb  bb ",
                "bb    bb",
                "bb    bb"
            ],
            harry_run_1: [
                "  tttt  ",
                " tttttt ",
                "  ssss  ",
                " sb  bs ",
                "  ssss  ",
                "  gggg  ",
                " gggggg ",
                "sggggggs",
                "sggggggs",
                " gggggg ",
                "  gggg  ",
                "  gggg  ",
                " wwwwww ",
                " ww  ww ",
                "ww    ww",
                "ww    ww",
                "bb    bb",
                "b      b",
                "b      b",
                "b      b"
            ],
            harry_run_2: [
                "  tttt  ",
                " tttttt ",
                "  ssss  ",
                " sb  bs ",
                "  ssss  ",
                "  gggg  ",
                " gggggg ",
                "sggggggs",
                "sggggggs",
                " gggggg ",
                "  gggg  ",
                "  gggg  ",
                "  wwww  ",
                " wwwwww ",
                "ww    ww",
                "w      w",
                "b      b",
                "        ",
                "        ",
                "        "
            ],
            harry_run_3: [
                "  tttt  ",
                " tttttt ",
                "  ssss  ",
                " sb  bs ",
                "  ssss  ",
                "  gggg  ",
                " gggggg ",
                "sggggggs",
                "sggggggs",
                " gggggg ",
                "  gggg  ",
                "  gggg  ",
                " wwwwww ",
                " ww  ww ",
                "ww    ww",
                "ww    ww",
                "bb    bb",
                "b      b",
                "b      b",
                "b      b"
            ],
            harry_jump: [
                "  tttt  ",
                " tttttt ",
                "  ssss  ",
                " sb  bs ",
                "  ssss  ",
                " sggggs ",
                "ssggggss",
                "sggggggs",
                "sggggggs",
                " gggggg ",
                "  gggg  ",
                "  gggg  ",
                "  wwww  ",
                " ww  ww ",
                "ww    ww",
                "w      w",
                "b      b",
                "        ",
                "        ",
                "        "
            ],
            harry_climb: [
                " ss     ",
                " sstt   ",
                "  tttt  ",
                "  ssss  ",
                " sb  bs ",
                "  ssss  ",
                "  gggg  ",
                " gggggg ",
                " ggggggs",
                " ggggggs",
                " gggggg ",
                "  gggg  ",
                "  gggg  ",
                "  wwww  ",
                " ww  ww ",
                " ww  ww ",
                " ww  ww ",
                " bb  bb ",
                " bb  bb ",
                "bb    bb"
            ],
            harry_swing: [
                "     ss ",
                "   ssss ",
                "  ttttss",
                " tttttt ",
                "  ssss  ",
                " sb  bs ",
                "  ssss  ",
                "  gggg  ",
                " gggggg ",
                "sgggggg ",
                "sggggg  ",
                " gggg   ",
                "  gggg  ",
                "  wwww  ",
                "  ww    ",
                " ww     ",
                " ww     ",
                " bb     ",
                "bb      ",
                "bb      "
            ],
            log: [
                "   lllll   ",
                "  lllllll  ",
                " lklllllkl ",
                "lkkllllllkl",
                "lklllllllkl",
                " lklllllkl ",
                "  lllllll  "
            ],
            log_1: [
                "   lllll   ",
                "  lllllll  ",
                " llllllkll ",
                "lllllllkkll",
                "llllllllkll",
                " llllllkll ",
                "  lllllll  "
            ],
            // #5865 — the ROM's scorpion is a side-view arachnid: pincer
            // forward, tail arcing over the back with a hooked stinger. The
            // old symmetric prongs read as a fox's ears; this silhouette
            // carries the creature. Dark-end palette so the cave dim (0.35)
            // leaves a chitin mass, not a ghost: l tail and pincers (the lit
            // edge), n carapace and vesicle, b stinger tip and legs. The two
            // run frames shuffle three legs
            // on the SCORP_GATE cadence; scorpion_stop plants them, stinger
            // held level, on arrival.
            scorpion: [
                "  llll        ",
                " ll   nn      ",
                "l       b lll ",
                "lnlnlnlnlnnn  ",
                "nnnnnnnnnn lll",
                "  b  b  b     ",
                " b  b  b      "
            ],
            scorpion_1: [
                "  llll        ",
                " ll   nn      ",
                "l       b lll ",
                "lnlnlnlnlnnn  ",
                "nnnnnnnnnn lll",
                "   b  b  b    ",
                "  b  b  b     "
            ],
            scorpion_stop: [
                "  llll        ",
                " ll   nnb     ",
                "l         lll ",
                "lnlnlnlnlnnn  ",
                "nnnnnnnnnn lll",
                "  b  b  b     ",
                "  b  b  b     "
            ],
            snake: [
                "    rr      ",
                "   vvvv     ",
                "   vb bv    ",
                "    vvvv    ",
                "   vv  vv   ",
                "   bb  bb   ",
                "  bbbbbbbb  ",
                " bb bb bb bb",
                "bb  bb  bb  "
            ],
            snake_1: [
                "   rr       ",
                "  vvvv      ",
                "  vb bv     ",
                "   vvvv     ",
                "    vv vv   ",
                "   bb  bb   ",
                "  bbbbbbbb  ",
                " bb bb bb bb",
                "  bb  bb  bb"
            ],
            fire: [
                "    o    ",
                "   ooo   ",
                "   ror   ",
                "  rrrrr  ",
                "  orror  ",
                " orrrrro ",
                " rrrrrrr ",
                "orrrrrrro",
                " rrrrrrr ",
                "  rrrrr  "
            ],
            fire_1: [
                "   o     ",
                "   oo    ",
                "  oror   ",
                "  rrrro  ",
                " orrror  ",
                " orrrrro ",
                "orrrrrrr ",
                "orrrrrrro",
                " rrrrrrr ",
                "  rrrrr  "
            ],
            moneybag: [
                "   bbbb  ",
                "  bblbb  ",
                " vvvvvvv ",
                "vvvvvvvvv",
                "vvvvvvvvv",
                "vvvvvvvvv",
                " vvvvvvv ",
                "  vvvvv  "
            ],
            bar: [
                " yyyyyyyy ",
                "yyyyyyyyyy",
                "yyyyyyyyyy",
                "yyyyyyyyyy",
                " yyyyyyyy "
            ],
            ring: [
                "   rrr   ",
                "  r   r  ",
                " r  h  r ",
                " r hhh r ",
                " r  h  r ",
                "  r   r  ",
                "   rrr   "
            ],
            silver_bar: [
                " vvvvvvvv ",
                "vvvvvvvvvv",
                "vvvvvvvvvv",
                "vvvvvvvvvv",
                " vvvvvvvv "
            ],
            // #4927 — the gang reads as individuals, not a row of clones: three
            // original lengths (short/mid/long), each with its own ridge run,
            // eye and mouth line. All drawn from the era's dark greens ($D0/$D2)
            // with one bright eye pixel — never a traced sprite.
            croc_s: [
                "    dddd      ",
                "  ddttttdd    ",
                " ddeeeeeedyd  ",
                " dbbbbbbbbbd  ",
                "  dd      dd  "
            ],
            croc_m: [
                "    ddddddd     ",
                "  ddtttttttdd   ",
                " ddeeeeeeeeddy  ",
                " dbbbbbbbbbbbd  ",
                "  dd       dd   "
            ],
            croc_l: [
                "     dddddddd       ",
                "  ddttttttttttdd    ",
                " dddeeeeeeeeeeeddy  ",
                " dddeeeeeeeeeeeebd  ",
                "  dd           dd   "
            ],
            // #4915 — the river poses. Swim: waist-deep, arms alternating the
            // stroke; ride: the standing-balance pose on a surfaced croc's back.
            // (croc_open went with the retired bite law — crocs now kill by
            // sinking, like the 1982 original.)
            harry_swim_0: [
                "  tttt  ",
                " tttttt ",
                "  ssss  ",
                " sb  bs ",
                "  ssss  ",
                "sggggggs",
                "sggggggs",
                " gggggg ",
            ],
            harry_swim_1: [
                "  tttt  ",
                " tttttt ",
                "  ssss  ",
                " sb  bs ",
                "  ssss  ",
                " sggggs ",
                "ssggggss",
                " gggggg ",
            ],
            harry_ride: [
                "  tttt  ",
                " tttttt ",
                "  ssss  ",
                " sb  bs ",
                "  ssss  ",
                "sggggggs",
                " gggggg ",
                " gggggg ",
                "  gggg  ",
                "  gggg  ",
                "  wwww  ",
                " ww  ww ",
                " ww  ww ",
                " bb  bb ",
            ],
            harry_head: [
                "  tttt  ",
                " tttttt ",
                "  ssss  ",
                " sb  bs ",
                "  ssss  "
            ]
        }

        // #4936 — the cave drinks the light: shadeCave pulls a palette colour
        // toward the cavern's dark blue-black so underground sprites sit in the
        // pool's shadow instead of floating at surface brightness. k is the
        // drink depth (0 = untouched); blue is kept longest, so a dimmed gator
        // still reads green against blue water.
        const shadeCave = (hex, k) => {
            const r = parseInt(hex.slice(1, 3), 16)
            const g = parseInt(hex.slice(3, 5), 16)
            const b = parseInt(hex.slice(5, 7), 16)
            const f = 1 - k
            return `rgb(${Math.round(r * (f + 0.06))},${Math.round(g * (f + 0.02))},${Math.round(b * (f + 0.22))})`
        }

        const drawSprite = (ctx, spriteKey, x, y, scale = 2, flipX = false, dim = 0) => {
            const sprite = SPRITES[spriteKey]
            if (!sprite) return

            const rows = sprite.length
            const cols = sprite[0].length

            ctx.save()
            // If flipX, translate to center of sprite position, scale -1, 1, then translate back?
            // Easier: iterate columns backwards

            for (let r = 0; r < rows; r++) {
                const rowStr = sprite[r]
                for (let c = 0; c < cols; c++) {
                    const char = rowStr[c]
                    if (char !== ' ' && char !== '.') {
                        const color = dim > 0 ? shadeCave(PALETTE[char] || '#FF00FF', dim) : (PALETTE[char] || '#FF00FF')
                        ctx.fillStyle = color

                        let drawX
                        if (flipX) {
                            // Flip around center. 
                            // If x is left edge, x + (cols - 1 - c) * scale ?
                            drawX = x + (cols - 1 - c) * scale
                        } else {
                            drawX = x + c * scale
                        }

                        ctx.fillRect(drawX, y + r * scale, scale, scale)
                    }
                }
            }
            ctx.restore()
        }

        // WORLD DEFINITION (LFSR)
        // Authentic Pitfall LFSR to generate 255 rooms
        // Seed: 0xC4 (196)

        const rightLFSR = (byte) => {
            // b0 = b3 + b4 + b5 + b7
            const bit = ((byte >> 3) & 1) ^ ((byte >> 4) & 1) ^ ((byte >> 5) & 1) ^ ((byte >> 7) & 1)
            return ((byte << 1) & 0xFF) | bit
        }

        // Cache for performance/lookup (optional, but good for debugging)
        const getRoomByte = (index) => {
            let byte = 0xC4 // Start Seed
            for (let i = 0; i < index; i++) {
                byte = rightLFSR(byte)
            }
            return byte
        }

        // #4921 — varied crossings (Activision 1982 law): the original varied
        // each river's width and its crocodile count. Deterministic per screen
        // (no Math.random on the shelf), and the count is COUPLED to the width:
        // backs keep centers ≥40px apart with a 28px bank margin, so a narrow
        // stream never strands its banks behind an unavoidable wall of thrashing
        // backs. Phases stay on the #4915 180-tick surfacing clock, staggered
        // i·(180/count).
        // #5027 — the variety is now the original's per-level ROM. Pitfall!
        // carries THREE jungle screens that loop forever: every third river is
        // the same designed crossing — authored data, learned once and known
        // always — never a roll of the screen index. Three river ROMs cycle
        // period-3 over the shelf's crocodile screens, keyed by the river's
        // ordinal in the crossing cycle: A teaches the easy rhythm, B puts it
        // under pressure, C is the deep gauntlet; the fourth river repeats the
        // first, forever. (The #4995 tuned four-screen chain retires into the
        // cycle — its crescendo is now the cycle's own first lap.) The ROM
        // values sit in the #4921 family (width step 40, counts coupled to
        // width, deep ≥ 280, staggered phases), so every fairness pin holds
        // screen for screen — and determinism survives untouched: the ordinal
        // is a pure function of the index, so the same screen carries the same
        // river on every lap the LFSR takes it back to.
        const RIVER_ROM = [
            { width: 160, count: 2 }, // A — the easy rhythm (#4915 safe-swim class)
            { width: 240, count: 4 }, // B — that rhythm under pressure (still wadeable)
            { width: 320, count: 7 }, // C — the deep gauntlet (#4943 tier, full gang)
        ]
        // The crossing cycle, pre-fired: each scene-4 screen's ordinal
        // (1-based) in the shelf's visit order — one walk of the LFSR shelf.
        const CROC_ORDINAL = (() => {
            const ord = new Array(255).fill(0)
            let k = 0
            for (let i = 0; i < 255; i++) {
                if (((getRoomByte(i) >> 3) & 0x07) === 4) ord[i] = ++k
            }
            return ord
        })()

        const crocLayout = (index) => {
            const rom = RIVER_ROM[(CROC_ORDINAL[index] - 1 + 3) % 3]
            const width = rom.width // authored, not rolled — 160/240/320 px
            const maxCount = 1 + Math.floor((width - 56) / 40) // step ≥ 40px
            const count = Math.min(rom.count, 7, maxCount)
            const left = 400 - width / 2
            const right = 400 + width / 2
            // #4943 — the depth tier: big rivers run deep. Player math says every
            // deep river is still crossable: the banks are reachable (retreat is
            // always alive), and on the 180-tick staggered gang a surfaced back
            // is always within stroke range of the sink timer (SINK_TICKS × the
            // swim reach beats the longest gap between backs).
            const deep = width >= DEEP_WIDTH
            const step = count > 1 ? (width - 56) / (count - 1) : 0
            const crocs = []
            for (let i = 0; i < count; i++) {
                const phase = Math.round((i * 180) / count) % 180
                // #4927 — per-index identity: the gang rotates through the three
                // silhouettes and each back bobs on its own amplitude/speed, so a
                // crowded river reads as individuals. Wide (>=280px) rivers carry
                // bigger, slower backs — mass you can see from the bank.
                const variant = (i + index) % 3
                const big = deep
                crocs.push({
                    type: 'croc',
                    x: count > 1 ? Math.round(left + 28 + i * step) : 400,
                    mouthTimer: phase, spawnPhase: phase,
                    sinking: phase >= CROC_SINKING && phase < CROC_SUNK,
                    submerged: phase >= CROC_SUNK,
                    variant,
                    scale: big ? 4 : 3,
                    bobAmp: 1 + ((i * 7 + index) % 3) * 0.75,
                    bobSpd: (big ? 0.055 : 0.08) + (i % 2) * 0.012,
                    squash: 0,
                })
            }
            return { left, right, width, deep, crocs }
        }

        // #4995 — cave shelves: one-way rock ledges cut into the cave at two
        // tiers, 60px and 40px above the cave floor. Both tiers sit above the
        // scorpion kill line (which needs y >= 540), so a shelf is always a
        // safe perch. Deterministic per screen — the same no-dice discipline as
        // the river ROM lookup (#5027) — so the same room always carries the
        // same shelves.
        // Screen 0 keeps its own laws (#4930), and croc rooms stay floor-flat:
        // the river's fall zone owns the mid-screen there, and a shelf over
        // water would hand the swim law a player standing on rock.
        const CAVE_LEDGE_TIERS = [UNDERGROUND_Y - 60, UNDERGROUND_Y - 40] // 490 / 510
        // Non-wall rooms: hand-built layouts, every span clear of the screen
        // edges and of each other. Wall rooms compute theirs from the wall
        // side so no shelf ever spans the wall band, a fall hole or the ladder.
        const CAVE_LEDGE_LAYOUTS = [
            [{ x: 80, w: 130, tier: 0 }],
            [{ x: 590, w: 130, tier: 1 }],
            [{ x: 100, w: 110, tier: 1 }, { x: 560, w: 120, tier: 0 }],
            [{ x: 200, w: 150, tier: 0 }],
            [{ x: 520, w: 160, tier: 0 }, { x: 120, w: 100, tier: 1 }],
            [{ x: 60, w: 120, tier: 0 }, { x: 620, w: 110, tier: 1 }],
        ]
        const caveLedges = (index) => {
            if (index === 0) return [] // the Alligator Cavern keeps its own laws (#4930)
            const roomByte = getRoomByte(index)
            const sceneBits = (roomByte >> 3) & 0x07
            if (sceneBits === 4) return [] // croc rooms: the river's fall zone owns the mid-screen
            const h = (Math.imul(index + 1, 2654435761) >>> 0)
            const ledges = []
            const push = (x, w, tier, riser) => ledges.push({ x, w, y: CAVE_LEDGE_TIERS[tier], tier, riser })
            if (sceneBits === 0 || sceneBits === 1) {
                // Wall rooms — the walls stand at the screen edges (#5817,
                // the ROM's 17/136 ×5 = 85/680), so the shelves keep clear
                // of the wall bands (±20) as well as the holes: every shelf
                // edge stays outside every fall zone — the ±12 landing reach
                // included — and ≥12px from a band, so a falling player
                // always reaches the cave floor and a shelf-standing player
                // is never over a hole (which would re-trigger the fall and
                // its toll). #5817 — the holes are now the ROM's narrow bands
                // (HOLE_BANDS): single (360,395], triple (220,275] / (360,395]
                // / (480,535]. These spans were derived against the old wider
                // bands and stay clear of the narrower ones — the single hole
                // leaves the mid-screen free; the triple holes still push the
                // shelves to the edges, and past hole 3's band (535) the
                // right-wall window keeps [633,648] / [644,760] legal.
                const wallLeft = !(roomByte & 0x80)
                const west = sceneBits === 0 ? [117, 276] : [117, 156]
                const east = sceneBits === 0 ? [524, 648] : wallLeft ? [644, 760] : [633, 648]
                push(west[0], west[1] - west[0], h & 1, (h >> 2) & 1 ? 'e' : 'w')
                if (h & 2) push(east[0], east[1] - east[0], (h >> 1) & 1, (h >> 3) & 1 ? 'e' : 'w')
            } else {
                const layout = CAVE_LEDGE_LAYOUTS[h % CAVE_LEDGE_LAYOUTS.length]
                layout.forEach((l, i) => push(l.x, l.w, l.tier, ((h >> (4 + i)) & 1) ? 'e' : 'w'))
            }
            ledges.sort((a, b) => a.y - b.y)
            return ledges
        }

        // #5198 — CAVE SHAFTS (connected cave network, slice 1). The original's
        // cave rooms each carried a ladder up: falling in was a toll, not a trap.
        // Ours connected the layers only at the pit ladders (x=400, sceneBits
        // 0/1), so every other cave room — the scorpion rooms — ended at its
        // floor: the only way up was walking the ±3 shortcut to another pit
        // screen. Those rooms now carry a shaft: a ladder column from the cave
        // floor to the ground line. Its law mirrors the quick-climb above it
        // (#4930): AN EXIT, NEVER AN ENTRANCE — grabbable from the cave floor
        // only, never from the surface. Determinism untouched — x is a pure
        // hash of this room's byte plus its shelves, banned clear of every
        // surface hazard (tar/quicksand bands at their widest, the river pool,
        // the room's own log/fire/snake spawns), this room's risers and the
        // screen edges. No shaft on screen 0 (the Alligator Cavern keeps its
        // #4930 laws) and none in pit rooms (their ladder is the connection).
        const shaftX = (index) => {
            const i = ((index % 255) + 255) % 255
            if (i === 0) return null
            const roomByte = getRoomByte(i)
            const sceneBits = (roomByte >> 3) & 0x07
            // #5194 — pit rooms used to return null here ("their ladder is the
            // connection"). But the wall band seals its pocket from BOTH sides,
            // so a pit room's cave floor is two pockets and the ladder stands in
            // only one of them; falls and ±3 hops land in the other, and hops
            // between pit rooms could cycle (246↔249) with the ladder forever
            // behind a wall — a soft-lock. The original kept its promise that
            // every drop has a way up, so the ladder-less pocket gets a shaft:
            // same hash family, same exit-never-entrance law (#5198 intact),
            // placed inside the pocket, banned clear of the hole patterns, the
            // room's surface spawns and its risers, with an edge slot as the
            // last resort so a pit-room pocket is never without an exit.
            if (sceneBits < 2) {
                const wallLeft = !(roomByte & 0x80) // wall at 85 → ladder sits east
                // #5817 — the wall stands at the screen edge (ROM 17/136),
                // so the ladder-less pocket is the narrow strip beyond it:
                // the west strip [40,56] holds one slot (the rails' ±12 stay
                // clear of the band at 65; the next 20-step would not), the
                // east strip [713,760] three (rails' ±12 clear of the band
                // at 700, screen-edge law keeps ≤760).
                const lo = wallLeft ? 40 : 713
                const hi = wallLeft ? 56 : 760
                const pBans = []
                // #5817 — the ROM's narrow hole bands (HoleBoundsTab ×5), ±20.
                const holes = sceneBits === 1 ? HOLE_BANDS.triple : HOLE_BANDS.single
                holes.forEach(([a, b]) => pBans.push([a - 20, b + 20]))
                // #5193 — one ground object per screen at xPosObject (620),
                // whatever its type: rolling/stationary log, fire or cobra.
                pBans.push([585, 655])
                for (const l of caveLedges(i)) {
                    const rx = l.riser === 'w' ? l.x : l.x + l.w
                    pBans.push([rx - 30, rx + 30])
                }
                const cols = Math.floor((hi - lo) / 20) + 1
                const pPh = (Math.imul(i + 1, 2654435761) >>> 0) % cols
                for (let k = 0; k < cols; k++) {
                    const x = lo + ((pPh + k) % cols) * 20
                    if (pBans.every(([a, b]) => x < a || x > b)) return x
                }
                return wallLeft ? 40 : 760 // the last-resort slot is clear of every ban by construction
            }
            const ban = (x, m) => bans.push([x - m, x + m])
            const bans = []
            if (sceneBits === 2) ban(400, 140) // tar 300–500 +40
            if (sceneBits === 3 || sceneBits >= 5) ban(400, 110) // swamp/quicksand 330–470 +40
            if (sceneBits === 4) {
                const r = crocLayout(i)
                bans.push([r.left - 40, r.right + 40])
            }
            // #5193 — one surface object (or the scene-5 treasure) at 620 on
            // every non-croc screen; the croc river's fall zone owns scene 4.
            if (sceneBits !== 4) ban(620, 35)
            for (const l of caveLedges(i)) ban(l.riser === 'w' ? l.x : l.x + l.w, 30)
            const h = Math.imul(i + 1, 2654435761) >>> 0
            const p = h % 14 // hashed start phase…
            for (let k = 0; k < 14; k++) { // …then the whole 140..660 grid
                const x = 140 + ((p + k) % 14) * 40
                if (bans.every(([a, b]) => x < a || x > b)) return x
            }
            return null
        }

        // #5213 — CAVE TUNNELS (connected cave network, slice 2). The original's
        // cave map was a screen-by-screen walk: an edge step reached the NEXT
        // cave, never a distant one. Ours hopped every underground edge ±3
        // (#4930's shortcut). Now edges where BOTH neighbours are wall-free
        // (sceneBits ≥ 2 on both sides) stand open: walking an open edge
        // carries exactly ONE screen — the original's cave walk, signed at the
        // floor. Edges touching a pit room (either side) keep the 3-screen hop:
        // pit rooms carry the walls, and the hop is what carries riders over
        // them, so the #4930 landing chain (12→9→6→3→0, screen 0 included)
        // survives untouched. Pure LFSR derivation — same circuit, same
        // tunnels, every lap; no hash, no dice.
        const sceneOpen = (index) => ((getRoomByte(((index % 255) + 255) % 255) >> 3) & 0x07) >= 2
        const tunnelAt = (index) => {
            const i = ((index % 255) + 255) % 255
            return { west: sceneOpen(i) && sceneOpen(i - 1), east: sceneOpen(i) && sceneOpen(i + 1) }
        }
        // #5230 — the dip's alpha curve: t counts down from TUNNEL_DIP; a quick
        // rise to full dark, a short hold, then a fade. 0 = no dip.
        const tunnelDipAlpha = (t) => {
            if (t <= 0) return 0
            if (t >= 10) return 0.75 + (TUNNEL_DIP - t) * 0.125 // 12→0.75, 11→0.875, 10→1
            if (t >= 7) return 1
            return (t / 7) * 0.9
        }
        // #5230 item 6 — the CAVE TOKEN: one rare bonus gem per tunnel screen,
        // a reason to walk the open edges instead of only crossing them. The
        // law is a pure function of the screen index — deterministic, and it
        // never touches the 32-treasure escape law (its own Set, its own value).
        // A gem lives on a screen only when BOTH hold: the screen has a tunnel
        // mouth (an open west or east edge — tunnelAt), and the screen is one
        // of every fourth (i % 4 === 1) — a sparse, findable rhythm, never on
        // screen 0. The x is the first candidate clear of
        // every riser column and this room's shaft — same 30px margin the
        // shaft law uses for its own risers (#5198).
        const CAVE_TOKEN_XS = [140, 220, 300, 380, 460, 540, 620, 700]
        const caveTokenAt = (index) => {
            const i = ((index % 255) + 255) % 255
            if (i === 0) return null
            const { west, east } = tunnelAt(i)
            if (!west && !east) return null
            if (i % 4 !== 1) return null
            const bans = []
            for (const l of caveLedges(i)) bans.push(l.riser === 'w' ? l.x : l.x + l.w)
            const sx = shaftX(i)
            if (sx !== null) bans.push(sx)
            // #5193 — the scorpion's anchor is the dead centre (380) on every
            // scorpion room now; a gem never sits ON the anchor (same 30px
            // margin as risers and shafts). The patrol still crosses the gem —
            // that is the drama — but the take is never a spawn-on-top kill.
            if (((getRoomByte(i) >> 3) & 0x07) >= 2) bans.push(380)
            for (const x of CAVE_TOKEN_XS) {
                if (bans.every((b) => Math.abs(x - b) > 30)) return x
            }
            return null
        }

        // ENTITIES (Active per screen)
        let activeObjects = []
        let caveLedgesArr = [] // #4995 — this screen's cave shelves (empty on screen 0 and croc rooms)
        let tunnelDip = 0 // #5230 — frames left in the tunnel-crossing dark dip (0 = off)

        const loadScreen = (index) => {
            // Wrap around 255-screen LFSR cycle
            index = ((index % 255) + 255) % 255
            currentScreen = index
            screenTicks = 0 // #4995 — the new screen's fuse starts at full
            const roomByte = getRoomByte(index)

            const objBits = roomByte & 0x07
            const sceneBits = (roomByte >> 3) & 0x07
            roomTreeBits = (roomByte >> 6) & 0x03
            undergroundWallSide = (roomByte & 0x80) ? 'right' : 'left'
            hasUndergroundWall = false

            let objects = []

            // Scene type (bits 5-3) — the ROM's GroundTypeTab (#5193):
            // 0 one hole, 1 three holes, 2 tar pit, 3 swamp, 4 swamp w/ crocs,
            // 5 black quicksand + treasure, 6 black quicksand, 7 blue quicksand.
            switch (sceneBits) {
                case 0: // one hole + ladder (wall)
                    roomType = 'pit'
                    holePattern = 'single'
                    hasUndergroundWall = true
                    objects.push({ type: 'ladder', x: 400 })
                    break
                case 1: // three holes + ladder (wall)
                    roomType = 'pit'
                    holePattern = 'triple'
                    hasUndergroundWall = true
                    objects.push({ type: 'ladder', x: 400 })
                    break
                case 2: // tar pit — black, pulses on the tar clock
                    roomType = 'tar_pit'
                    holePattern = 'none'
                    tarPitPhase = 0
                    break
                case 3: // swamp (#5193) — static blue water; a bog on contact,
                    // not a timing puzzle (GroundTypeTab's "swamp", drawn as the
                    // ROM's BLUEPIT). No pulse: it is always dangerous, like a hole.
                    roomType = 'swamp'
                    holePattern = 'none'
                    tarPitPhase = 0
                    break
                case 4: { // swamp with crocodiles — the timed river swim (#4915)
                    roomType = 'croc_pit'
                    holePattern = 'single'
                    // #4921 — this screen's own river: varied width + gang size
                    river = crocLayout(index)
                    objects.push(...river.crocs)
                    break
                }
                case 5: { // black quicksand WITH treasure (#5193 — GroundTypeTab)
                    roomType = 'quicksand'
                    holePattern = 'none'
                    tarPitPhase = 0
                    quicksandColor = 'black'
                    // Treasure type from bits 1-0 of room byte (authentic mapping)
                    const treasureTypes = [
                        { sprite: 'moneybag', value: 2000 },
                        { sprite: 'silver_bar', value: 3000 },
                        { sprite: 'bar', value: 4000 },
                        { sprite: 'ring', value: 5000 }
                    ]
                    const tt = treasureTypes[objBits & 0x03]
                    // #5193 — the ROM's xPosObject (124 → 620 scaled): the prize
                    // stands clear of the sands (330–470), east of them.
                    if (!collectedTreasures.has(index)) {
                        objects.push({ type: 'treasure', x: 620, value: tt.value, treasureSprite: tt.sprite })
                    }
                    break
                }
                case 6: // black quicksand (#5193)
                    roomType = 'quicksand'
                    holePattern = 'none'
                    tarPitPhase = 0
                    quicksandColor = 'black'
                    break
                case 7: // blue quicksand (#5193)
                    roomType = 'quicksand'
                    holePattern = 'none'
                    tarPitPhase = 0
                    quicksandColor = 'blue'
                    break
            }

            // Ground objects (bits 2-0) — suppressed for croc (4) and treasure (5)
            // scenes (the croc river and the quicksand+treasure carry their own).
            if (sceneBits !== 4 && sceneBits !== 5) {
                // #5193 — the ROM's ONE ground object per screen, at xPosObject
                // (124 → 620 scaled ×5). objectType 0–5 are log types
                // (ID_STATIONARY = 4: types 4–5 stand still, 0–3 roll toward
                // Harry), 6 = fire, 7 = cobra. The invented multi-log spreads
                // retire — the original hung a single object on every screen.
                // #5107 — the log still stamps its fixed spawn for the death-drop.
                const logAt = (x, roll) => objects.push({ type: 'log', x, spawnX: x, vx: roll ? -3 : 0, rolling: roll })
                switch (objBits) {
                    case 0: case 1: case 2: case 3: logAt(620, true); break // rolling log
                    case 4: case 5: logAt(620, false); break               // stationary log
                    case 6: objects.push({ type: 'fire', x: 620 }); break
                    case 7: objects.push({ type: 'snake', x: 620 }); break
                }
            }

            // Vines — the ROM's LianaTab (#5193): ENABLE on scenes 2 (tar),
            // 3 (swamp), 4 (croc river) and 6 (black quicksand), DISABLE on
            // 0/1/5/7 — one bit per scene, unconditional. The old objBits
            // bit-1 gate on croc scenes was invented; the table knows nothing
            // of the ground object.
            // #4985 — the vine hangs to GRAB height: the tip bottoms out at
            // y=360, inside the jump apex's reach (≈373), so the swing is a
            // real route over the hazard and not canopy scenery. At the old
            // 170 the tip never dropped below y=250 — 123px above the apex,
            // outside the 60px grab box: canopy scenery you could never take.
            if (sceneBits === 2 || sceneBits === 3 || sceneBits === 4 || sceneBits === 6) {
                objects.push({ type: 'vine', x: 400, pivotX: 400, pivotY: 80, length: 280, angle: Math.PI / 4, vAngle: 0 })
            }

            // Underground: rooms WITH ladders (0, 1) get a wall; rooms WITHOUT get a scorpion
            if (sceneBits >= 2) {
                // #5107 — the scorpion stamps its anchor too: the death-drop
                // restores the whole scene, not just the gang.
                // #5193 — the ROM's ContRandom seeds xPosScorpion at
                // SCREENWIDTH/2−4 (76 → 380 scaled): dead centre of every
                // scorpion room, not a per-screen hash.
                // #5818 — the ROM's move law now ships (moveScorpion, Jentzsch
                // v0.9): the scorpion tracks Harry, SCORP_STEP px per
                // SCORP_GATE ticks, facing him, stopping on arrival — no edge
                // bounce, no pause (those were #5230's invention). face: 1 is
                // the ROM's default (NOREFLECT — facing right) until Harry
                // pulls it the other way.
                objects.push({ type: 'scorpion', x: 380, spawnX: 380, face: 1, underground: true })
            }

            // #5230 item 6 — the cave token: one gem on a tunnel screen, under
            // the same persistence law the treasure wears (a collected gem stays
            // collected across deaths and screen reloads). Screen 0 is safe twice
            // over: the law itself excludes it, and the override below reassigns
            // objects anyway.
            const tokenX = caveTokenAt(index)
            if (tokenX !== null && !collectedCaveTokens.has(index)) {
                objects.push({ type: 'cavetoken', x: tokenX, underground: true })
            }

            // #4894 — screen 0 is the way home. The original's screen 1 is plain
            // jungle (no pit beside the ladder out), so the LFSR room is overridden
            // here: no hazard, hazard-object, vine or scorpion next to the escape —
            // just the canopy ladder at the left edge.
            if (index === 0) {
                roomType = 'ground'
                holePattern = 'none'
                tarPitPhase = 0
                hasUndergroundWall = false
                objects = [{ type: 'escape', x: ESCAPE_X }]
                // #4930 — screen 0's UNDERGROUND is the Alligator Cavern: a cave
                // river cut into the floor (bank flush, backs flush) and the
                // quick-climb ladder on the far bank. The route into it is the
                // authentic LFSR's own: screen 12 is a pit+ladder room whose
                // underground wall sits RIGHT of the fall zone (the ladder lands
                // at x=400, west of it), and rooms 9/6/3 are wall-free — a
                // westbound caver rides the 3-screen shortcut home. pitfallcheck
                // pins that chain from the LFSR, so a jungle that changes the
                // route says so. Crocs ride the #4915 clock, staggered thirdwise;
                // 44px spacing overlaps their reach zones, so the #4921 mercy
                // law rules the cave exactly as it rules the crowded rivers.
                objects.push({ type: 'quickclimb', x: CLIMB_X })
                const CAVE_CROCS = [
                    { x: 336, phase: 0 },
                    { x: 380, phase: 60 },
                    { x: 424, phase: 120 },
                ]
                // #4936 — the pool is 280px wide, so the surface law rules the
                // cave too: big slow backs (scale 4, the wide-river bob) carry
                // mass you can read from the bank, and the draw dims them into
                // the pool's shadow below.
                CAVE_CROCS.forEach((c, i) => objects.push({
                    type: 'croc', cave: true, x: c.x,
                    mouthTimer: c.phase, spawnPhase: c.phase,
                    sinking: false, submerged: false,
                    variant: i % 3, scale: 4,
                    bobAmp: 1 + (i % 3) * 0.75, bobSpd: 0.055 + (i % 2) * 0.012,
                    squash: 0,
                }))
            }

            caveLedgesArr = caveLedges(index) // #4995 — the new screen's shelves
            player.climbRiser = null // #4995 — a riser never carries across screens
            player.climbOn = null // #5194 — with new objects, no climb carries over
            const sx = shaftX(index) // #5198 — this screen's shaft up to the jungle
            if (sx !== null) objects.push({ type: 'shaft', x: sx })
            activeObjects = objects
        }

        // #4930 — which water Harry is in: the surface river of a croc screen,
        // or the Alligator Cavern pool under screen 0. `bank` is where feet land
        // (bank edge and croc backs flush); `deep` is the feet line while
        // swimming. Same laws read both — pickMount is the single verdict.
        const caverMode = () => currentScreen === 0 && player.y > UNDERGROUND_Y - 20
        const riverWater = () => (roomType === 'croc_pit'
            ? { bank: GROUND_Y, deep: WATER_Y, left: river.left, right: river.right, deepWater: river.deep }
            : { bank: UNDERGROUND_Y, deep: CAVE_SWIM_Y, left: CAVE_POOL.left, right: CAVE_POOL.right, deepWater: false })

        // #4930 — the run ends the same way on either ladder: the prize rides
        // the treasure count (all 32 → +20,000; 10 or more → +10,000; fewer →
        // a finish, no bonus), and the route the escape took is recorded so
        // gates can tell the canopy ladder from the cavern's quick-climb.
        const finishEscape = (route) => {
            escaped = true
            escapeRoute = route
            const n = collectedTreasures.size
            escapeBonus = n >= TOTAL_TREASURES ? 20000 : n >= 10 ? 10000 : 0
            score += escapeBonus
            gameOver = true
            // Victory fanfare — ascending triad into a high hold,
            // the run's own prize sound, no assets.
            audioController.playTone(523, 0.12, 'square')
            setTimeout(() => audioController.playTone(659, 0.12, 'square'), 120)
            setTimeout(() => audioController.playTone(784, 0.12, 'square'), 240)
            setTimeout(() => audioController.playTone(1047, 0.3, 'square'), 360)
        }

        // INIT
        const init = () => {
            try {
                loadScreen(0)
                window.addEventListener('keydown', handleKeyDown)
                window.addEventListener('keyup', handleKeyUp)
                window.addEventListener('resize', resize)
                resize()
                // canvas.focus() // Removing focus() as it might scroll or cause unexpected behavior on load
                animationFrameId = requestAnimationFrame(loop)
            } catch (e) {
                console.error("Pitfall Init Failed:", e)
                // Fallback Error Display
                ctx.fillStyle = '#000000'
                ctx.fillRect(0, 0, canvas.width, canvas.height)
                ctx.fillStyle = '#FF0000'
                ctx.font = '16px monospace'
                ctx.textAlign = 'left'
                ctx.fillText(`ERROR: ${e.message}`, 20, 100)

                // Try to show stack trace line
                const stackLine = e.stack ? e.stack.split('\n')[1] : ''
                ctx.fillText(stackLine, 20, 130)
            }
        }

        const resize = () => {
            if (!canvas || !ctx || !containerRef.current) return
            const { width, height } = containerRef.current.getBoundingClientRect()
            const dpr = window.devicePixelRatio || 1
            if (width === 0 || height === 0) {
                setTimeout(resize, 100)
                return
            }
            canvas.width = width * dpr
            canvas.height = height * dpr
            canvas.style.width = `${width}px`
            canvas.style.height = `${height}px`
            ctx.setTransform(dpr, 0, 0, dpr, 0, 0)

            ctx.imageSmoothingEnabled = false
        }

        // #4894 — one restart path for every way a run ends or is ordered:
        // keypress on the game-over screen, the QA contract's reset, and the
        // DEV hook. Clears the escape flags so the next run can win again.
        // The jungle is fixed (authentic LFSR, zero Math.random), so a run is
        // pinned by its entry screen: humans always drop at 0, the contract's
        // seed picks seed % 255 — that is what makes reset(7) ≠ reset(9)
        // honestly (the BoulderDash law for fixed worlds: the seed picks the
        // drop-in, never the layout).
        const restartRun = (startScreen = 0) => {
            resetCues() // #5062 — a fresh run starts silent: gates count from zero
            gameOver = false
            escaped = false
            escapeBonus = 0
            escapeRoute = null // #4930
            contractSeed = startScreen
            lives = 3
            score = 2000
            scoreFlash = 0 // #4964 — a fresh run starts with a clean readout
            tunnelDip = 0 // #5230 — a stale dip never leaks across a reset
            scorePops = []
            goalCardT = 0 // #4964 — the goal card window restarts with the run
            timeLeft = 20 * 60
            gameTime = 0
            collectedTreasures = new Set()
            collectedCaveTokens = new Set() // #5230 — a fresh run owes no cave tokens
            // #4995 — a fresh run marks the START screen as visited (you're
            // already on it, so crossing into it pays nothing), and the bonus
            // readout clears with the rest of the score.
            screensPaid = new Set([((startScreen % 255) + 255) % 255])
            crossBonus = 0
            crossings = 0 // #5035 — a fresh run walks the jungle at its own pace again
            trip = 0
            player.x = 50
            player.y = GROUND_Y
            player.vy = 0
            player.vx = 0
            player.onGround = true
            player.onLadder = false
            player.state = 'idle'
            player.vine = null
            player.rideOn = null
            player.climbRiser = null // #4995 — a fresh run never starts on a riser
            player.climbOn = null // #5194 — same for climb ownership
            player.sinkT = 0 // #4943 — new run, dry feet
            player.reachT = 0 // #5069 — fresh run, arms down (a stale pose could
            //                        outlive the reset and flash on the first jump)
            player.reachBlip = true // #5069 — the new run's first near-miss may speak
            player.reachFires = 0 // #5069 — the counter belongs to the run
            loadScreen(startScreen)
            Object.keys(keys).forEach(k => keys[k] = false)
        }

        const handleKeyDown = (e) => {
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
            if (isAttractMode) {
                // #4964 — a key starts a FRESH run, not the attract demo's
                // mid-run: the AI's Harry is wherever the demo left him (the
                // cavern from tick 1, the clock burning a tick per second), so
                // joining him is not starting. restartRun() drops a new player
                // on screen 0, on the surface, with a full clock, and clears
                // the held keys; the starting keypress still counts as input
                // below (the demo's own key writes die with the branch).
                isAttractMode = false
                restartRun()
            }
            if (gameOver) {
                restartRun()
                return
            }
            if (e.code === 'Space') keys.Space = true
            if (e.code === 'ArrowUp') keys.ArrowUp = true
            if (e.code === 'ArrowDown') keys.ArrowDown = true
            if (e.code === 'ArrowLeft') keys.ArrowLeft = true
            if (e.code === 'ArrowRight') keys.ArrowRight = true
        }

        const handleKeyUp = (e) => {
            if (e.code === 'Space') keys.Space = false
            if (e.code === 'ArrowUp') keys.ArrowUp = false
            if (e.code === 'ArrowDown') keys.ArrowDown = false
            if (e.code === 'ArrowLeft') keys.ArrowLeft = false
            if (e.code === 'ArrowRight') keys.ArrowRight = false
        }

        const update = () => {
            if (pausedRef.current) return
            if (gameOver) return

            // #4964 — drain feedback runs every frame, death included: the
            // flash expires and the floating deductions rise and fade.
            if (scoreFlash > 0) scoreFlash--
            // #5230 — the dip decays every frame, death included: it's a passage
            // cue, not a state gate.
            if (tunnelDip > 0) tunnelDip--
            if (scorePops.length) {
                scorePops.forEach(p => p.t--)
                scorePops = scorePops.filter(p => p.t > 0)
            }

            // #4964 — the first-screen goal card counts its window down; the
            // attract demo does not burn it (a run's card starts with the run).
            if (!isAttractMode) goalCardT++

            // Death animation
            if (player.state === 'dead') {
                player.deathTimer--
                player.deathFlash = Math.floor(player.deathTimer / 4) % 2 === 0
                if (player.deathTimer <= 0) {
                    lives--
                    if (lives <= 0) { gameOver = true; return }
                    // Respawn dropping from trees (left side of screen)
                    player.x = 80
                    player.y = 150 // Start from canopy height
                    player.vy = 0; player.vx = 0
                    player.onGround = false
                    player.state = 'jump' // Falling state
                    player.vine = null
                    player.rideOn = null
                    player.deathFlash = false
                    player.isFalling = false
                    // #4951 — the gang reset must ride the LANDING, not the death
                    // (#4915 planted it at kill time): the 90-tick death animation
                    // advanced the clock, so at the drop the retry faced the spawn
                    // stagger + 90 — crocs sliding back toward the very sink that
                    // took the life. Refreshed here, the landing sees the stagger
                    // from its top: croc 0 (the west handhold, x = left+28) is
                    // fresh-surfaced, and the drop spot (x=80) sits ≥160px west of
                    // every pool (pool left ≥ 240 by the layout law) — the respawn
                    // can never be above a submerged gang.
                    if (roomType === 'croc_pit' || currentScreen === 0) {
                        activeObjects.forEach(o => {
                            if (o.type === 'croc') { o.mouthTimer = o.spawnPhase; o.sinking = false; o.submerged = false; o.squash = 0 }
                        })
                    }
                    // #5107 — the whole scene resumes fixed, not just the gang:
                    // rolling logs and the scorpion's anchor return to their
                    // stamped spawns at the landing. The death freezes the
                    // physics but the walk-up had already rolled the logs west
                    // of their fixes, and #4951's law — the retry must not face
                    // the drag that took the life, the scene reads as it was
                    // first learned (de.WP: the drop "so the scene is easier to
                    // run afterwards") — belongs to every hazard, not crocs only.
                    activeObjects.forEach(o => {
                        if ((o.type === 'log' || o.type === 'scorpion') && o.spawnX !== undefined) o.x = o.spawnX
                        // #5818 — a buried scorpion also gets its fresh face:
                        // the ROM re-centers xPosScorpion at the restart (line
                        // 1350, "when Harry restarts at underground"), and the
                        // retry's chase starts from the ROM's default facing,
                        // never a stale one from the life that ended.
                        if (o.type === 'scorpion') o.face = 1
                    })
                }
                gameTime++
                if (gameTime % 60 === 0) timeLeft--
                if (timeLeft <= 0) gameOver = true
                return
            }

            // --- AI LOGIC (ATTRACT MODE) ---
            if (isAttractMode) {
                // #4936 — the attract opens in the cavern: the shelf's first
                // frame is the feature itself, gator backs rising and sinking
                // under home, and the AI's first crossing is the cave crossing.
                if (gameTime === 1 && currentScreen === 0 && !caverMode()) {
                    player.x = CAVE_POOL.left - 60
                    player.y = UNDERGROUND_Y
                    player.vx = 0; player.vy = 0
                    player.onGround = true; player.state = 'idle'
                    player.vine = null; player.rideOn = null; player.onLadder = false
                }
                keys.ArrowRight = true
                keys.ArrowLeft = false
                keys.ArrowUp = false
                keys.ArrowDown = false
                keys.Space = false

                const isUnderground = player.y >= UNDERGROUND_Y - 15

                if (isUnderground) {
                    // Underground: navigate in the direction not blocked by the wall
                    // Wall on right = go left, wall on left = go right (3-screen shortcut)
                    const goRight = undergroundWallSide === 'left'
                    keys.ArrowRight = goRight
                    keys.ArrowLeft = !goRight

                    // Jump over scorpions
                    activeObjects.forEach(obj => {
                        if (obj.type === 'scorpion' && obj.underground) {
                            const dist = obj.x - player.x
                            if (goRight && dist > 0 && dist < 80 && player.onGround) {
                                keys.Space = true
                            }
                            if (!goRight && dist < 0 && dist > -80 && player.onGround) {
                                keys.Space = true
                            }
                        }
                    })
                } else {
                    // Surface: jump hazards, grab vines, navigate forward
                    // (hasPit retired with #5052 — the blind hop is gone; rooms
                    // with no vine keep running right by default and fall through)
                    const hasVine = activeObjects.some(o => o.type === 'vine')

                    // If near a pit with no vine, just run right and fall through
                    // (underground is a shortcut anyway)
                    if (player.onGround) {
                        let hazard = false
                        let hazardDist = 999

                        // Objects ahead
                        activeObjects.forEach(obj => {
                            if (['log', 'fire', 'snake'].includes(obj.type)) {
                                const dist = obj.x - player.x
                                if (dist > 0 && dist < 100) {
                                    hazard = true
                                    hazardDist = Math.min(hazardDist, dist)
                                }
                            }
                        })

                        // Jump over surface hazards
                        if (hazard && hazardDist < 80) keys.Space = true

                        // #5052 — the reel learns the vine: stop at the bank, watch
                        // the swing, jump when an inbound tip is at the lead that
                        // meets Harry at his apex. The old blind hop at x 250–350
                        // leaned on the 40×60 net; with the honest box it whiffs.
                        // (Croc rivers keep their swim law — the vine over water is
                        // a human bonus route, not the reel's road.)
                        if (hasVine && roomType !== 'croc_pit' && player.vineCooldown <= 0 &&
                            player.x < VINE_BANK_X + 8) { // #5052 — governs the approach only;
                            // past the hole's west edge the reel runs on (a rule that
                            // can never be satisfied there would freeze it mid-screen)
                            const v = activeObjects.find(o => o.type === 'vine')
                            if (v) {
                                const vtx = v.pivotX + Math.sin(v.angle) * v.length
                                const vty = v.pivotY + Math.cos(v.angle) * v.length
                                if (player.x >= VINE_BANK_X &&
                                    vtx - player.x > VINE_LEAD_LO && vtx - player.x < VINE_LEAD_HI &&
                                    vty > VINE_OFFER_Y && v.vAngle < 0) keys.Space = true
                                else if (player.x >= VINE_BANK_X) keys.ArrowRight = false
                            }
                        }
                    }
                }

                // Release from vine near the bottom of the arc, swinging east:
                // the clean release throws Harry across the tar. #4985 — the
                // old `angle < -0.2 && x > 450` could never be true at once
                // (x IS the tip's x), and now that the vine is grabbable the
                // reel would hang on it forever; the law's clean window is
                // the bottom of the swing, so that's where the bot lets go.
                // #5052 — the window moved to the speed crest east of the bottom
                // (a 0.04..0.18, fast eastward): released west of the bottom the
                // flight died ~15px short of the far bank; here it lands ~540-580
                // whatever the catch phase was. Still inside the #4985 clean
                // branch — sin(0.18)=0.18 < the law's 0.19.
                if (player.state === 'swing' && player.vine) {
                    const v = player.vine
                    if (v.angle > 0.04 && v.angle < 0.18 && v.vAngle > 0.02) keys.Space = true
                }

                // #4915 — the attract crossing: stroke for the far bank, and hop
                // off a mount before it sinks. The demo rides its own timing.
                // #4930 — the same law in the cavern: if the demo ever finds the
                // pool, it strokes east (the way it came in) and never rides a
                // sinking back; Up stays pinned, so the quick-climb's top is
                // unreachable for the reel.
                if (roomType === 'croc_pit' || caverMode()) {
                    if (player.state === 'swim') { keys.ArrowRight = true; keys.ArrowLeft = false }
                    if (player.state === 'ride' && player.rideOn && player.rideOn.mouthTimer >= 100) keys.Space = true
                }
                // #4943 — the reel learns the deep: on a deep river the demo
                // waits at the bank while every back is down, rather than
                // paddling into water that will not carry it. The wait is
                // bounded (the gang rides the 180-tick clock — a back is up
                // within 180 ticks), and once one surfaces the step-in let the
                // mercy law mount it.
                if (roomType === 'croc_pit' && river.deep &&
                    (player.state === 'idle' || player.state === 'run') &&
                    player.x > river.left - 40 && player.x < river.left + 2 &&
                    !activeObjects.some(o => o.type === 'croc' && !o.sinking && !o.submerged)) {
                    keys.ArrowRight = false
                    // #4951 — a statue at the waterline reads as a stuck frame on
                    // crowded deep rivers. The reel takes one pace back from the
                    // edge and holds there while the gang is down: watching the
                    // water from a breath's distance, then stepping in, reads as
                    // a decision — the wait has a shape.
                    if (player.x > river.left - 26) keys.ArrowLeft = true
                }
            }

            // --- PRE-PASS: Update timers ---
            if (player.knockbackCooldown > 0) player.knockbackCooldown--
            if (player.paddleT > 0) player.paddleT--
            activeObjects.forEach(obj => {
                if (obj.type === 'croc') {
                    obj.mouthTimer = (obj.mouthTimer + paceMul()) % 180 // #5035 — the jungle's clock, pace-scaled
                    obj.sinking = obj.mouthTimer >= CROC_SINKING && obj.mouthTimer < CROC_SUNK
                    obj.submerged = obj.mouthTimer >= CROC_SUNK
                    if (obj.squash > 0) obj.squash--
                }
                if (obj.type === 'scorpion' && obj.underground) {
                    // #5818 — the ROM's law (moveScorpion, Jentzsch v0.9):
                    // track Harry's x, one ROM px per eight frames, face him
                    // every evaluation, stop on arrival (`beq` on a zero
                    // difference). ×5 scale: SCORP_STEP px per SCORP_GATE
                    // ticks; the arrive check is "gap under one step" — 5px
                    // steps can't land exactly on Harry's x the way 1px steps
                    // do, so closing within one step is arrival here. The
                    // global gate (gameTime % SCORP_GATE) mirrors the ROM's
                    // frameCnt & $07: one rhythm for the whole jungle. Facing
                    // freezes on arrival (the beq skips the reflect store).
                    // No edge pause, no reversal — #5230's invention, not the
                    // ROM's; when Harry moves away the scorpion re-tracks.
                    const d = player.x - obj.x
                    if (Math.abs(d) >= SCORP_STEP) {
                        obj.face = d >= 0 ? 1 : -1 // face Harry (stx reflectScorpion)
                        if (gameTime % SCORP_GATE === 0) obj.x += obj.face * SCORP_STEP
                    }
                }
            })
            if (roomType === 'tar_pit' || roomType === 'quicksand') {
                // Asymmetric cycle: ~3s expand, ~2s retract, clear safe window
                const cyclePos = (gameTime % 300) / 300
                if (cyclePos < 0.6) {
                    tarPitPhase = cyclePos / 0.6
                } else {
                    tarPitPhase = 1.0 - (cyclePos - 0.6) / 0.4
                }
            }

            // --- RIVER: the timed crossing (#4915) — ride, sink, swim ---
            // A surfaced croc is a moving platform; its sink drags the rider
            // toward the water as a warning; submersion takes the life. In the
            // water Harry strokes at ~60% run speed against a downstream current
            // — the crossing is timing, and the banks are always reachable.
            if (player.state === 'ride' && player.rideOn) {
                const c = player.rideOn
                const w = riverWater()
                if (c.submerged) {
                    killPlayer(100) // your mount went down — the river takes you
                } else {
                    player.x = c.x
                    player.vx = 0
                    player.vy = 0
                    if (c.sinking) {
                        player.onGround = false
                        player.y = w.bank + ((c.mouthTimer - CROC_SINKING) / (CROC_SUNK - CROC_SINKING)) * (w.deep - w.bank)
                    } else {
                        player.y = w.bank
                        player.onGround = true
                    }
                }
            } else if (player.state === 'swim') {
                const w = riverWater()
                const stroke = keys.ArrowLeft ? -SWIM_SPEED : keys.ArrowRight ? SWIM_SPEED : 0
                // #4943 honesty fix (found by the deep law): the old block
                // added stroke + current to x AND set vx for the velocity
                // integrator — two applications. The river ran at ~5.3px/t,
                // faster than a run, and the README's 2.5 + 0.35 was a lie.
                // One application now (the integrator owns x); the verdicts
                // below read the PROSPECTIVE position nx — the tick's earned
                // spot — exactly what the old double-add's checks saw.
                player.vx = stroke + CURRENT_DRIFT
                player.vy = 0
                player.y = w.deep
                player.onGround = false
                const nx = player.x + player.vx
                // #4921 mercy law (river.js): crowded gangs overlap their reach
                // zones — mount the nearest surfaced back, drown only when none
                // is up. Same function the harness audits.
                const verdict = pickMount(activeObjects.filter(o => o.type === 'croc'), nx)
                if (verdict.mount) { // a surfaced back is a handhold
                    player.x = verdict.mount.x
                    player.vx = 0 // the back holds: no drift under the haul-out
                    player.y = w.bank
                    player.state = 'ride'
                    player.rideOn = verdict.mount
                    player.onGround = true
                    player.sinkT = 0 // #4943 — dry at last
                    verdict.mount.squash = 10 // #4927 — the back takes the weight: a squash on boarding
                    audioController.playTone(240, 0.08, 'square') // hauling out onto the back
                } else if (verdict.fatal) {
                    killPlayer(100) // pulled down beside a sunk croc
                }
                if (player.state === 'swim') {
                    // #4943 — release thresholds sit ON the bank edges (the hole
                    // is open for left < x < right): the old -4/+4 inset let the
                    // ground collision take a swimmer out 4px early, still
                    // carrying a live sink count. The swim block owns leaving the
                    // water, and clears the count.
                    if (nx <= w.left) { // back on the near bank
                        player.x = w.left - 6
                        player.vx = 0
                        player.y = w.bank
                        player.onGround = true
                        player.sinkT = 0 // #4943 — the bank holds: retreat is always alive
                        player.state = stroke ? 'run' : 'idle'
                    } else if (nx >= w.right) { // the far bank
                        player.x = w.right + 6
                        player.vx = 0
                        player.y = w.bank
                        player.onGround = true
                        player.sinkT = 0 // #4943 — banked it
                        player.state = stroke ? 'run' : 'idle'
                    } else if (w.deepWater) {
                        player.sinkT++
                        player.y = w.bank + (player.sinkT / SINK_TICKS) * (w.deep - w.bank)
                        // #4951 — the drown must read as DEATH at phone volume.
                        // Low-passed mud vanishes on a phone speaker, so the
                        // close-over gurgle climbs and shortens, and the bubble
                        // tail runs brief and starts a beat after the plunge —
                        // under the death motif's first note instead of masking
                        // it (the old 0.4s 180→55 rumble swallowed the 440).
                        if (player.sinkT === SINK_TICKS - 20) audioController.playFilteredNoise(0.28, 0.09, 340, 0.04) // the surface closes over, heard as well as seen
                        if (player.sinkT >= SINK_TICKS) {
                            audioController.playSweep(200, 70, 0.22, 'sine', 0.09, null, 0.08) // under — a short bubble tail beneath the motif
                            killPlayer(100) // the deep took him: gator backs are the only dry ground
                        }
                    }
                }
            }

            // #4927 — the river is never silent: a soft lapping bed runs under
            // Harry while he is in the water, deeper and fuller on the wide
            // rivers, lighter on the narrow streams. #4930 — the cavern pool has
            // its own voice: wide, and the ceiling carries it.
            if (player.state === 'swim' || player.state === 'ride') {
                const w = riverWater()
                const wd = w.right - w.left
                const deep = Math.min(1, Math.max(0, (wd - 160) / 160))
                if (gameTime % 26 === 0) audioController.playFilteredNoise(0.4, 0.03 + deep * 0.02, 400 - deep * 150)
            }

            // #4936 — the cavern is never dry-silent: while Harry is under the
            // jungle a slow drip falls in the cave band, on a 211-tick interval
            // (prime, so it never marches with the lap bed), and the ceiling
            // answers it a beat later, quieter.
            if (currentScreen === 0 && player.y > UNDERGROUND_Y - 40) {
                if (gameTime % 211 === 40) {
                    audioController.playSweep(1500, 420, 0.09, 'sine', 0.05)
                    audioController.playSweep(1100, 360, 0.12, 'sine', 0.028, null, 0.26)
                }
            }

            // --- PLAYER MOVEMENT ---
            if (player.vineCooldown > 0) player.vineCooldown--
            if (player.reachT > 0) player.reachT-- // #5052 — the reach pose fades on its own

            // #4985 — the spin-out's two clocks: the tumble counts its
            // rotation, the stun counts its dizziness; when the dizzy runs
            // out Harry stands back up with a small come-down chirp.
            if (player.state === 'spin') player.spinT++
            if (player.state === 'stun' && --player.stunT <= 0) {
                player.state = 'idle'
                audioController.playSweep(300, 620, 0.1, 'sine', 0.05)
            }

            // #4985 — a spin-out has no steering (the arc it was flung on
            // is the arc it lands on), and a dizzy Harry takes no input.
            if (player.state !== 'swing' && player.state !== 'swim' && player.state !== 'ride' &&
                player.state !== 'spin' && player.state !== 'stun') {
                if (keys.ArrowLeft) player.vx = -PLAYER_SPEED
                else if (keys.ArrowRight) player.vx = PLAYER_SPEED
                else player.vx = 0
            }

            // Jump (not allowed underground - must use ladder). #4915: the
            // crossing's escapes — leap off a mount (even a sinking one) or
            // hop clear of the water from a swim.
            const inWater = player.state === 'swim' || player.state === 'ride'
            if (keys.Space && player.state !== 'climb' &&
                player.state !== 'spin' && player.state !== 'stun' && // #4985 — not mid-tumble, not mid-dizzy
                ((player.onGround && player.y <= GROUND_Y) || // #5213 — the cave floor
                    player.onGround && player.y >= UNDERGROUND_Y || // opens its own hop
                    inWater)) {
                const wasRide = player.state === 'ride'
                player.vy = player.state === 'swim' ? JUMP_FORCE * 0.85 : JUMP_FORCE
                player.onGround = false
                player.rideOn = null
                player.state = 'jump'
                player.reachBlip = true // #5052 — a new airborne episode may reach once
                // #4927 — paddle-off: the strokes that sell leaving a back
                if (wasRide) player.paddleT = 16
                audioController.playTone(200, 0.1, 'square')
            }

            // Gravity
            if (!player.onGround && player.state !== 'climb' && player.state !== 'swing' && player.state !== 'swim') {
                player.vy += GRAVITY
            }

            // Apply Velocity
            const prevY = player.y // #4995 — the shelf-crossing test needs the pre-move line
            player.x += player.vx
            player.y += player.vy

            // --- COLLISIONS & INTERACTIONS ---

            // Ground/Floor
            const isHole = ['pit', 'croc_pit'].includes(roomType)
            let inHoleZone = false
            if (holePattern === 'single') {
                // #4921 — a croc screen's hole is its own pool; the banks move with it.
                // #5817 — the pit room's hole is the ROM's narrow band, not a wide one.
                inHoleZone = roomType === 'croc_pit'
                    ? (player.x > river.left && player.x < river.right)
                    : holeBandAt(player.x, 'single')
            } else if (holePattern === 'triple') {
                inHoleZone = holeBandAt(player.x, 'triple')
            }
            const groundMissing = isHole && inHoleZone

            if (!player.onLadder && player.state !== 'climb') {
                if (groundMissing) {
                    if (roomType === 'croc_pit' && player.state !== 'ride' &&
                        player.state !== 'swim' && player.state !== 'dead') {
                        // #4915 — the river replaces the cave fall: a surfaced croc
                        // catches a falling player; anything else lands in water.
                        // (Ride and swim states manage their own croc contact above.)
                        let handled = false
                        // #4921 mercy law (river.js, same verdict as the swim
                        // block): nearest surfaced back wins; only an all-under
                        // reach drags you down.
                        if (player.y >= GROUND_Y - 12 && player.vy >= 0) {
                            const verdict = pickMount(activeObjects.filter(o => o.type === 'croc'), player.x)
                            if (verdict.mount) {
                                player.x = verdict.mount.x
                                player.y = GROUND_Y; player.vy = 0; player.onGround = true
                                player.state = 'ride'; player.rideOn = verdict.mount
                                verdict.mount.squash = 10 // #4927 — weight lands: the back squashes
                                audioController.playTone(240, 0.08, 'square')
                                handled = true
                            } else if (verdict.fatal) {
                                killPlayer(100); handled = true
                            }
                        }
                        if (!handled && player.y >= GROUND_Y) {
                            player.state = 'swim'
                            player.rideOn = null
                            player.vy = 0
                            player.onGround = false
                            player.sinkT = 0 // #4943 — a fresh plunge: the deep starts its count
                            // #4927 — the splash has a depth: the wide rivers
                            // take a fuller, lower entry; the streams a quicker,
                            // brighter one.
                            const deep = Math.min(1, Math.max(0, (river.width - 160) / 160))
                            cues.splash++ // #5062 — the plunge is one of the shelf's five voices
                            audioController.playNoise(0.12 + deep * 0.14, 0.2 + deep * 0.12)
                            if (deep > 0.4) audioController.playFilteredNoise(0.3, 0.1 + deep * 0.08, 320 - deep * 120, 0.03)
                            if (river.deep) audioController.playSweep(200, 90, 0.3, 'triangle', 0.12) // #4943 — deep water swallows the entry whole
                        }
                    } else if (player.y >= GROUND_Y && player.onGround) {
                        // Falling into pit — drop to underground
                        player.onGround = false
                        player.isFalling = true
                        player.vx = 0
                        player.vy = 2
                        drainScore(100, player.x, player.y - 20) // #4964 — the pit's toll, floated
                        // #5062 — the original's pitfall whistle: long, falling,
                        // heard the whole way down (was a 0.2s stub).
                        cueYodel()
                    }
                } else if (roomType === 'tar_pit' && tarPitPhase > 0.5 &&
                           player.x > 300 && player.x < 500 &&
                           Math.abs(player.y - GROUND_Y) < 10 &&
                           player.state !== 'jump' && player.state !== 'swing') {
                    // Tar pit kills when expanded. #5062 — the glug-glug first,
                    // the wail after the blips finish: the original's order.
                    cueGlug()
                    killPlayer(100, 0.24)
                } else if (roomType === 'quicksand' && tarPitPhase > 0.5 &&
                           player.x > 330 && player.x < 470 &&
                           Math.abs(player.y - GROUND_Y) < 10 &&
                           player.state !== 'jump' && player.state !== 'swing') {
                    // Quicksand kills when expanded (#5062 — same glug/wail order)
                    cueGlug()
                    killPlayer(100, 0.24)
                } else if (roomType === 'swamp' &&
                           player.x > 330 && player.x < 470 &&
                           Math.abs(player.y - GROUND_Y) < 10 &&
                           player.state !== 'jump' && player.state !== 'swing') {
                    // Swamp (#5193) — NO pulse window: a bog is always
                    // dangerous, like a hole. Contact kills; the scene-3 vine
                    // (LianaTab) is the swing over, the banks are the run-up.
                    cueGlug()
                    killPlayer(100, 0.24)
                } else {
                    // Normal surface ground
                    // #4995 — a player standing on a cave shelf (490/510) sits
                    // inside this landing band; the cave layer must not teleport
                    // them to the surface. Swimmers and riders keep the old
                    // pop-to-bank law (the surface river's swim line, 476, is
                    // inside the band by design) — hence the state exclusions.
                    const inCaveLayer = currentScreen !== 0 && player.y > GROUND_Y + 20 &&
                        player.y < UNDERGROUND_Y && player.state !== 'swim' && player.state !== 'ride'
                    if (player.y > GROUND_Y && player.y < UNDERGROUND_Y - 10 && player.vy >= 0 && !inCaveLayer) {
                        player.y = GROUND_Y; player.vy = 0; player.onGround = true
                        // #4985 — a spin-out lands on its face; everything
                        // else lands into run or idle as before.
                        if (player.state === 'spin') spinLand()
                        else player.state = player.vx !== 0 ? 'run' : 'idle'
                    }

                    // #4995 — cave shelves: one-way rock ledges. Only outside
                    // hole zones (this branch), and only a crossing counts —
                    // prevY above the shelf line, y at or below it — so walking
                    // under a shelf is never blocked and standing on one never
                    // re-triggers. Sorted y-ascending: the highest shelf crossed
                    // wins, then break.
                    if (player.vy >= 0 && player.y > GROUND_Y + 20 && currentScreen !== 0) {
                        for (const l of caveLedgesArr) {
                            if (l.y > player.y) break
                            if (prevY < l.y && player.y >= l.y &&
                                player.x > l.x - 12 && player.x < l.x + l.w + 12) {
                                player.y = l.y; player.vy = 0; player.onGround = true
                                player.isFalling = false
                                if (player.state === 'spin') spinLand()
                                else player.state = player.vx !== 0 ? 'run' : 'idle'
                                break
                            }
                        }
                    }

                    // #4995 — shelf support: standing on a shelf, the rock must
                    // still be under your feet. Step past the edge and gravity
                    // takes the fall down to the cave floor. The 548 ceiling
                    // keeps cave-floor standers (550) out of the test.
                    if (player.onGround && player.y > 470 && player.y < 548 && currentScreen !== 0) {
                        const supported = caveLedgesArr.some(l =>
                            Math.abs(player.y - l.y) < 3 &&
                            player.x > l.x - 12 && player.x < l.x + l.w + 12)
                        if (!supported) { player.onGround = false; player.vy = 0 }
                    }
                }

                // Underground floor — #4930: in the cavern the floor is OPEN
                // over the pool. Walking off either bank, the same verdict as
                // the surface river rules: a surfaced back catches you, an
                // all-sunk reach takes your life, otherwise you splash in.
                const overCavePool = caverMode() &&
                    player.x > CAVE_POOL.left && player.x < CAVE_POOL.right
                if (!overCavePool && player.y > UNDERGROUND_Y && player.vy >= 0) {
                    if (player.vy > 1.5) audioController.playTone(300, 0.035, 'square', 0.045) // #5230 — the cave floor's dry landing tick, gated on impact
                    player.y = UNDERGROUND_Y; player.vy = 0; player.onGround = true
                    if (player.state === 'spin') spinLand() // #4985 — the cave floor takes the tumble too
                    else player.state = player.vx !== 0 ? 'run' : 'idle'
                    player.isFalling = false
                }
                if (overCavePool && player.state !== 'ride' && player.state !== 'swim' &&
                    player.state !== 'dead' && !player.onLadder) {
                    player.onGround = false
                    let handled = false
                    if (player.y >= UNDERGROUND_Y - 12 && player.vy >= 0) {
                        const verdict = pickMount(activeObjects.filter(o => o.type === 'croc'), player.x)
                        if (verdict.mount) {
                            player.x = verdict.mount.x
                            player.y = UNDERGROUND_Y; player.vy = 0; player.onGround = true
                            player.state = 'ride'; player.rideOn = verdict.mount
                            verdict.mount.squash = 10
                            audioController.playTone(240, 0.08, 'square')
                            handled = true
                        } else if (verdict.fatal) {
                            killPlayer(100); handled = true
                        }
                    }
                    if (!handled && player.y >= CAVE_SWIM_Y) {
                        player.state = 'swim'
                        player.rideOn = null
                        player.vy = 0
                        player.sinkT = 0 // #4943 — the cavern keeps its safe swim: no sink, but a fresh entry hygiene all the same
                        player.y = CAVE_SWIM_Y
                        audioController.playNoise(0.2, 0.26) // the cavern takes its landings whole
                        cues.splash++ // #5062 — the cave pool splash counts too
                        audioController.playFilteredNoise(0.3, 0.14, 260, 0.03)
                    } else if (!handled) {
                        player.vy = Math.max(player.vy, 0.5)
                    }
                }
            }

            if (player.y > 700) {
                killPlayer(100)
            }


            // Objects
            activeObjects.forEach(obj => {
                // #4964 item 4 — the near-miss invitation. Every ladder grabs
                // only inside 15px, and a player standing beside one holding Up
                // got silence: no hint that lining up was the missing move. A
                // ladder Harry can reach from the floor he stands on, but has
                // not lined up with (15px <= dx < 45px), lights a soft column
                // and names itself — the same 15px boundary the grab uses.
                if (obj.type === 'ladder' || obj.type === 'escape' || obj.type === 'quickclimb' || obj.type === 'shaft') {
                    const dx = Math.abs(player.x - obj.x)
                    const reachable = obj.type === 'quickclimb' || obj.type === 'shaft'
                        ? player.y >= UNDERGROUND_Y - 20 // the cavern ladder and the #5198 shaft grab from the cave floor
                        : player.onGround // the way out and the pit ladders: the floor Harry stands on
                    obj.hint = dx >= 15 && dx < 45 && reachable && !player.onLadder &&
                        player.state !== 'climb' && player.state !== 'dead'
                } else {
                    obj.hint = false
                }

                // LOGS — rolling or stationary, knockback on collision
                if (obj.type === 'log') {
                    if (obj.rolling) {
                        obj.x += obj.vx * paceMul() // #5035 — the trip ramp rolls the logs faster
                        if (obj.x < -20) obj.x = SCREEN_WIDTH + 20
                    }
                    // #5819 — per-object sound identity: a rolling log rumbles.
                    // One low thud per full two-frame roll cycle (12 ticks — the
                    // sprite flips at 6), gated to the near half-screen, so the
                    // log announces its weight as it comes. Deterministic: the
                    // beat is the game clock's modulo, never a coin flip.
                    if (obj.rolling && gameTime % 12 === 0 && Math.abs(player.x - obj.x) < 360) {
                        audioController.playTone(58, 0.06, 'sine', 0.035)
                    }
                    // Continuous contact damage like original — drain points while touching
                    if (Math.abs(player.x - obj.x) < 18 &&
                        Math.abs(player.y - GROUND_Y) < 10 && player.state !== 'jump') {
                        if (gameTime % 8 === 0) {
                            drainScore(10, player.x, player.y - 20) // #4964 — the log's grind, seen tick by tick
                        }
                        // Slight push but not hard knockback
                        if (player.knockbackCooldown <= 0) {
                            player.x += (player.x > obj.x) ? 8 : -8
                            player.knockbackCooldown = 10
                            audioController.playTone(120, 0.05, 'square')
                        }
                    }
                }

                // FATAL SURFACE HAZARDS — fire and snake only
                if (['fire', 'snake'].includes(obj.type)) {
                    if (Math.abs(player.x - obj.x) < 15 && Math.abs(player.y - GROUND_Y) < 10 && player.state !== 'jump') {
                        killPlayer(100)
                    }
                }

                // #5819 — per-object sound identity: the fire crackles. Short
                // high-cutoff noise pops on a 9-tick beat — deliberately off the
                // 6-tick flicker, so the crackle never marches with the flame.
                if (obj.type === 'fire' && gameTime % 9 === 0 && Math.abs(player.x - obj.x) < 360) {
                    audioController.playFilteredNoise(0.03, 0.016, 2400)
                }
                // #5819 — and the cobra hisses on its own beat: a long breath of
                // noise with a quieter tail a beat later, 1.6s apart, never on
                // the sprite's 12-tick sway.
                if (obj.type === 'snake' && gameTime % 96 === 24 && Math.abs(player.x - obj.x) < 360) {
                    audioController.playFilteredNoise(0.26, 0.026, 3000)
                    audioController.playFilteredNoise(0.14, 0.012, 2200, 0.22)
                }

                // UNDERGROUND SCORPIONS
                if (obj.type === 'scorpion' && obj.underground) {
                    if (player.y >= UNDERGROUND_Y - 10 && Math.abs(player.x - obj.x) < 15) {
                        killPlayer(100)
                    }
                    // #5819 — per-object sound identity: the scorpion skitters.
                    // A dry high tick on each leg flip (the sprite flips at 8),
                    // only while it tracks — the #5818 arrival is silence, as
                    // the #5230 pause once was — and only for Harry under the
                    // jungle. The gate tick IS the move tick (gameTime % 8 is
                    // the ROM's frameCnt & $07), so the skitter rides the steps.
                    if (gameTime % SCORP_GATE === 0 && Math.abs(player.x - obj.x) >= SCORP_STEP &&
                        player.y > UNDERGROUND_Y - 40 && Math.abs(player.x - obj.x) < 320) {
                        audioController.playTone(2100, 0.012, 'square', 0.011)
                    }
                }

                // ESCAPE LADDER (#4894) — screen 0's way out. Climbing to the
                // canopy ends the run; the bonus rides the treasure count the way
                // the original's ending screens scored it: all 32 → +20,000
                // ("all treasure" tier), 10 or more → +10,000, fewer → an escape
                // with no bonus (a finish, not a win-tier; README records the
                // reading). The ladder only goes up from the ground; its bottom
                // IS the ground, so Down just steps off.
                if (obj.type === 'escape') {
                    if (Math.abs(player.x - obj.x) < 15 && (keys.ArrowUp || keys.ArrowDown || player.onLadder)) {
                        player.state = 'climb'
                        player.onLadder = true
                        player.climbOn = obj // #5194 — this kind owns the climb now
                        player.onGround = false
                        player.vx = 0; player.vy = 0
                        player.x = obj.x
                        if (keys.ArrowUp) player.y -= 2
                        if (keys.ArrowDown) player.y += 2

                        // Step off sideways (left can carry Harry off-screen, as walking does)
                        if (keys.ArrowLeft || keys.ArrowRight) {
                            const dir = keys.ArrowLeft ? -1 : 1
                            player.x = obj.x + dir * 50
                            player.onLadder = false
                            player.onGround = false
                            player.state = 'jump'
                            player.vy = 0
                        }

                        // Reached the bottom — stand on the surface beside the ladder
                        if (player.onLadder && player.y >= GROUND_Y) {
                            player.y = GROUND_Y; player.onLadder = false
                            player.onGround = true; player.state = 'idle'
                        }

                        // Reached the canopy — out of the jungle.
                        if (player.onLadder && player.y <= CANOPY_Y) {
                            finishEscape('canopy') // #4930 — the casual way; the cavern's
                            // quick-climb (#4930) is the deep way, same prize law.
                        }
                    }
                }

                // QUICK-CLIMB (#4930) — the cavern's ladder up through the
                // canopy. Grab from the west bank only (its shaft starts at the
                // cave floor — the surface keeps screen 0's cream ladder as the
                // casual way out); climbs at QUICK_CLIMB_SPEED, faster than any
                // other ladder, and the top of it ends the run escaped.
                if (obj.type === 'quickclimb') {
                    const grabbable = player.onLadder ||
                        (player.y >= UNDERGROUND_Y - 20 && (keys.ArrowUp || keys.ArrowDown))
                    if (Math.abs(player.x - obj.x) < 15 && grabbable) {
                        player.state = 'climb'
                        player.onLadder = true
                        player.climbOn = obj // #5194 — this kind owns the climb now
                        player.onGround = false
                        player.vx = 0; player.vy = 0
                        player.x = obj.x
                        if (keys.ArrowUp) player.y -= QUICK_CLIMB_SPEED
                        if (keys.ArrowDown) player.y += 2

                        // Step off sideways — off the bank into the pool is a
                        // swim's problem, and the ladder let you down.
                        if (keys.ArrowLeft || keys.ArrowRight) {
                            const dir = keys.ArrowLeft ? -1 : 1
                            player.x = obj.x + dir * 50
                            player.onLadder = false
                            player.onGround = false
                            player.state = 'jump'
                            player.vy = 0
                        }

                        // Reached the bottom — stand on the west bank.
                        if (player.onLadder && player.y >= UNDERGROUND_Y) {
                            player.y = UNDERGROUND_Y; player.onLadder = false
                            player.onGround = true; player.state = 'idle'
                        }

                        // Reached the canopy the deep way — the cavern let you out.
                        if (player.onLadder && player.y <= CANOPY_Y) {
                            finishEscape('cavern')
                        }
                    }
                }

                // CAVE SHAFT (#5198) — the scorpion rooms' ladder up to the
                // jungle. The law follows the quick-climb it sits above:
                // grabbable only from the cave floor — an exit, never an
                // entrance (getting DOWN is the pits' job). Its climb is the
                // normal 2px/t: this way out is earned, and the scorpion
                // tracks the floor it leaves (#5818). At the ground line Harry stands
                // back on the jungle surface, the SAME screen he fell under.
                if (obj.type === 'shaft') {
                    const grabbable = player.onLadder ||
                        (player.y >= UNDERGROUND_Y - 20 && (keys.ArrowUp || keys.ArrowDown))
                    if (Math.abs(player.x - obj.x) < 15 && grabbable) {
                        player.state = 'climb'
                        player.onLadder = true
                        player.climbOn = obj // #5194 — this kind owns the climb now
                        player.onGround = false
                        player.vx = 0; player.vy = 0
                        player.x = obj.x
                        if (keys.ArrowUp) player.y -= 2
                        if (keys.ArrowDown) player.y += 2

                        // Step off sideways — onto the cave floor's problem,
                        // and gravity takes it from there.
                        if (keys.ArrowLeft || keys.ArrowRight) {
                            const dir = keys.ArrowLeft ? -1 : 1
                            player.x = obj.x + dir * 50
                            player.onLadder = false
                            player.onGround = false
                            player.state = 'jump'
                            player.vy = 0
                        }

                        // Reached the bottom — stand again on the cave floor.
                        if (player.onLadder && player.y >= UNDERGROUND_Y) {
                            player.y = UNDERGROUND_Y; player.onLadder = false
                            player.onGround = true; player.state = 'idle'
                        }

                        // Reached the surface — the shaft did its one job.
                        if (player.onLadder && player.y <= GROUND_Y) {
                            player.y = GROUND_Y; player.onLadder = false
                            player.onGround = true; player.state = 'idle'
                        }
                    }
                }

                // LADDERS
                if (obj.type === 'ladder') {
                    if (Math.abs(player.x - obj.x) < 15) {
                        if (keys.ArrowDown || keys.ArrowUp || player.onLadder) {
                            player.state = 'climb'
                            player.onLadder = true
                            player.climbOn = obj // #5194 — this kind owns the climb now
                            player.onGround = false
                            player.vx = 0; player.vy = 0
                            player.x = obj.x
                            if (keys.ArrowUp) player.y -= 2
                            if (keys.ArrowDown) player.y += 2

                            // Allow stepping off the ladder with left/right
                            if (keys.ArrowLeft || keys.ArrowRight) {
                                const dir = keys.ArrowLeft ? -1 : 1
                                player.x = obj.x + dir * 50
                                player.onLadder = false
                                player.onGround = false
                                player.state = 'jump'
                                player.vy = 0
                            }

                            // Reached top — step off to solid ground beside the pit
                            if (player.y <= GROUND_Y) {
                                player.y = GROUND_Y; player.onLadder = false
                                player.onGround = true; player.state = 'idle'
                                // Move to solid ground (left side of pit)
                                player.x = 250
                            }
                            // Reached bottom — step off at underground floor
                            if (player.y >= UNDERGROUND_Y) {
                                player.y = UNDERGROUND_Y; player.onLadder = false
                                player.onGround = true; player.state = 'idle'
                            }
                        }
                    } else if (player.onLadder && player.climbOn === obj) {
                        // #5194 — releases only ITS OWN climb: a shaft climber
                        // in this same room (pit rooms now carry both) must not
                        // be knocked off at the shaft's first tick past 530.
                        player.onLadder = false; player.onGround = false; player.state = 'jump'
                    }
                }

                // VINES
                if (obj.type === 'vine') {
                    const g = 0.6
                    const L = obj.length
                    const acc = -g / L * Math.sin(obj.angle)
                    obj.vAngle += acc
                    obj.angle += obj.vAngle
                    obj.vAngle *= 0.995
                    if (Math.abs(obj.angle) < 0.05 && Math.abs(obj.vAngle) < 0.002) obj.vAngle = 0.03

                    const tipX = obj.pivotX + Math.sin(obj.angle) * L
                    const tipY = obj.pivotY + Math.cos(obj.angle) * L

                    if (player.state !== 'swing' && player.vineCooldown <= 0) {
                        // #5052 — the honest grab: contact size, not a 40×60 net
                        if (Math.abs(player.x - tipX) < VINE_GRAB_DX && Math.abs(player.y - tipY) < VINE_GRAB_DY && !player.onGround) {
                            player.state = 'swing'; player.vine = obj
                            player.onGround = false; player.vy = 0; score += 100
                            player.reachT = 0 // #5052 — the catch owns the moment; no reach pose
                            // #5062 — the catch speaks the original's way: the
                            // bright rising ping (was our Tarzan-yell shorthand).
                            cuePing()
                        } else if (Math.abs(player.x - tipX) < VINE_REACH_DX && Math.abs(player.y - tipY) < VINE_REACH_DY && !player.onGround) {
                            // #5052 — near-miss, made legible: arms up, one soft blip
                            // per jump. The wider window only ever draws a reach —
                            // it can never catch, that is the point of the tight box.
                            player.reachT = 6
                            if (player.reachBlip) {
                                player.reachBlip = false
                                player.reachFires++
                                audioController.playTone(880, 0.05, 'triangle', 0.05)
                            }
                        }
                    }
                }

                // TREASURE — track in Set
                if (obj.type === 'treasure' && !obj.collected) {
                    if (Math.abs(player.x - obj.x) < 20 && Math.abs(player.y - GROUND_Y) < 10) {
                        obj.collected = true
                        collectedTreasures.add(currentScreen)
                        score += obj.value
                        // #5062 — the original's bonus voice: one short blip,
                        // replacing the four-note fanfare shorthand. The run's
                        // own escape fanfare stays — that prize is ours.
                        cueBloop()
                    }
                }
                // #5230 item 6 — the CAVE TOKEN is taken on the cave floor. The
                // y-box is intrinsic: the surface line (450) sits 100px off the
                // cave floor (550), so no surface/underground gate is needed.
                // It rides its own ledger — the 32-treasure escape law never
                // sees it — and speaks the treasure's own voice.
                if (obj.type === 'cavetoken' && !obj.collected) {
                    if (Math.abs(player.x - obj.x) < 20 && Math.abs(player.y - UNDERGROUND_Y) < 10) {
                        obj.collected = true
                        collectedCaveTokens.add(currentScreen)
                        score += CAVE_TOKEN_VALUE
                        cueBloop()
                    }
                }
            })

            // #4995 — CAVE RISERS: the quick-climb columns cut into the shelf
            // ends. Terrain, not objects — Up from the cave floor grabs a foot,
            // Down from a shelf drops one, Left/Right steps off into a fall.
            // The climb is 2px/tick with x locked, and state='climb' keeps the
            // gravity and collision blocks gated exactly like the ladders do.
            if (player.climbRiser) {
                const r = player.climbRiser
                if (keys.ArrowLeft || keys.ArrowRight) {
                    // Step off: the riser lets go, gravity does the rest
                    player.climbRiser = null
                    player.onGround = false
                    player.state = 'jump'
                    player.vx = 0; player.vy = 0
                } else if (keys.ArrowUp && player.y > r.topY) {
                    player.x = r.x
                    player.y -= 2
                    if (player.y <= r.topY) {
                        // Reached the shelf top — stand up on the rock
                        player.y = r.topY
                        player.climbRiser = null
                        player.onGround = true
                        player.state = 'idle'
                    }
                } else if (keys.ArrowDown && player.y < r.botY) {
                    player.x = r.x
                    player.y += 2
                    if (player.y >= r.botY) {
                        player.y = r.botY
                        player.climbRiser = null
                        player.onGround = true
                        player.state = 'idle'
                    }
                }
            } else if (currentScreen !== 0 && player.onGround && !player.onLadder &&
                player.state !== 'climb' && player.state !== 'swim' && player.state !== 'ride' &&
                player.state !== 'spin' && player.state !== 'stun' && player.state !== 'dead') {
                if (keys.ArrowUp && player.y >= UNDERGROUND_Y - 4) {
                    // Up from the cave floor: grab a riser's foot
                    for (const l of caveLedgesArr) {
                        const rx = l.riser === 'w' ? l.x : l.x + l.w
                        if (Math.abs(player.x - rx) < 15) {
                            player.climbRiser = { x: rx, topY: l.y, botY: UNDERGROUND_Y, dir: l.riser }
                            player.state = 'climb'
                            player.onGround = false
                            player.vx = 0; player.vy = 0
                            player.x = rx
                            break
                        }
                    }
                } else if (keys.ArrowDown) {
                    // Down from a shelf: drop the riser at your feet
                    for (const l of caveLedgesArr) {
                        if (Math.abs(player.y - l.y) < 4) {
                            const rx = l.riser === 'w' ? l.x : l.x + l.w
                            if (Math.abs(player.x - rx) < 15) {
                                player.climbRiser = { x: rx, topY: l.y, botY: UNDERGROUND_Y, dir: l.riser }
                                player.state = 'climb'
                                player.onGround = false
                                player.vx = 0; player.vy = 0
                                player.x = rx
                                break
                            }
                        }
                    }
                }
            }

            // #4995 hygiene: a climb with neither ladder nor riser is orphaned —
            // drop back to idle rather than freeze (every loadScreen path clears
            // the riser, so this can only ever catch a stale state).
            if (player.state === 'climb' && !player.onLadder && !player.climbRiser) {
                player.state = 'idle'
            }

            // Swinging State
            if (player.state === 'swing' && player.vine) {
                const v = player.vine
                const tipX = v.pivotX + Math.sin(v.angle) * v.length
                const tipY = v.pivotY + Math.cos(v.angle) * v.length
                player.x = tipX
                player.y = tipY

                // Release vine with Down or Space (like original: joystick down to release)
                if (keys.ArrowDown || keys.Space) {
                    const v = player.vine
                    // #4985 — the release-timing law (the original's late-release
                    // spin): let go near the bottom of the arc and the swing
                    // carries you; let go PAST it — the vine now pulling back
                    // against your travel — and the grip slips. Late = the tip
                    // is more than ~0.2 rad past the pivot's vertical, on the
                    // side Harry is still travelling toward (at the swing's
                    // apex the direction falls back to the side he's on).
                    const dir = Math.sign(v.vAngle) || Math.sign(v.angle) || 1
                    const late = Math.sin(v.angle) * dir > 0.19
                    player.state = late ? 'spin' : 'jump'
                    player.spinT = 0
                    player.vx = v.vAngle * 150
                    if (player.vx > 0 && player.vx < 4) player.vx = 4
                    if (player.vx < 0 && player.vx > -4) player.vx = -4
                    if (player.vx > 8) player.vx = 8
                    if (player.vx < -8) player.vx = -8
                    player.vy = -6
                    player.vine = null
                    player.vineCooldown = 45
                    if (late) {
                        // the slip: a falling whistle as the grip lets go
                        audioController.playSweep(680, 140, 0.3, 'sawtooth', 0.1)
                        audioController.playNoise(0.08, 0.2)
                    } else {
                        audioController.playTone(200, 0.1, 'square')
                    }
                }
            }

            // Underground wall collision — only in rooms with ladders.
            // #5817 — the wall stands at the screen edge (the ROM's 17/136
            // ×5 = 85/680, picked by the room byte's bit 7), not mid-screen.
            if (player.y >= UNDERGROUND_Y - 15 && hasUndergroundWall) {
                const wallX = undergroundWallSide === 'left' ? 85 : 680
                const inBand = player.x > wallX - 20 && player.x < wallX + 20
                let bounced = false
                if (inBand) {
                    if (player.vx > 0 && player.x < wallX) { player.x = wallX - 20; player.vx = 0; bounced = true }
                    else if (player.vx < 0 && player.x > wallX) { player.x = wallX + 20; player.vx = 0; bounced = true }
                }
                // The ROM's .checkWallHit answers every hit with a noise —
                // one thud per contact: a held direction re-snaps every tick,
                // which would machine-gun the noise.
                if (bounced && !player.wallTouch) {
                    player.wallTouch = true
                    audioController.playNoise(0.09, 0.16)
                }
                if (!bounced) player.wallTouch = false
            } else {
                player.wallTouch = false
            }

            // Screen Switching
            screenTicks += paceMul() // #4995 fuse burns one tick per frame — #5035: faster each trip
            if (player.x > SCREEN_WIDTH) {
                // Going Right
                let step = 1
                // #5213 — underground, an open edge (both rooms wall-free) walks ONE
                // screen — the original's cave walk; a wall edge keeps the #4930 hop.
                if (player.y > UNDERGROUND_Y - 20) {
                    step = tunnelAt(currentScreen).east ? 1 : 3 // Underground Shortcut
                    if (step === 1) {
                        tunnelDip = TUNNEL_DIP // #5230 — the walk-through dips the frame dark
                        audioController.playSweep(220, 130, 0.12, 'triangle', 0.06) // the tunnel's low breath
                        audioController.playFilteredNoise(0.09, 0.05, 250, 0.02) // #5230 — the cave's muffled answer: shorter, lower, under the breath
                    }
                }
                payCrossing(currentScreen + step) // #4995 — pay the border BEFORE the fuse resets
                loadScreen(currentScreen + step)
                player.x = 10
                bumpTrip() // #5035 — a border crossed
            } else if (player.x < 0) {
                // Going Left
                let step = 1
                if (player.y > UNDERGROUND_Y - 20) { // #5213 — see the east branch
                    step = tunnelAt(currentScreen).west ? 1 : 3 // Underground Shortcut
                    if (step === 1) {
                        tunnelDip = TUNNEL_DIP // #5230 — see the east branch
                        audioController.playSweep(220, 130, 0.12, 'triangle', 0.06)
                        audioController.playFilteredNoise(0.09, 0.05, 250, 0.02) // #5230 — see the east branch
                    }
                }
                payCrossing(currentScreen - step) // #4995 — pay the border BEFORE the fuse resets
                loadScreen(currentScreen - step)
                player.x = SCREEN_WIDTH - 10
                bumpTrip() // #5035 — a border crossed
            }

            gameTime++
            if (gameTime % 60 === 0) timeLeft--
            if (timeLeft <= 0) gameOver = true
        }

        const draw = () => {
            const dpr = window.devicePixelRatio || 1
            // Scaling
            const scaleX = canvas.width / dpr / SCREEN_WIDTH
            const scaleY = canvas.height / dpr / SCREEN_HEIGHT
            const scale = Math.min(scaleX, scaleY) * 0.9

            const transX = (canvas.width / dpr - SCREEN_WIDTH * scale) / 2
            const transY = (canvas.height / dpr - SCREEN_HEIGHT * scale) / 2

            ctx.fillStyle = '#000000'
            ctx.fillRect(0, 0, canvas.width, canvas.height)

            ctx.save()
            ctx.translate(transX, transY)
            ctx.scale(scale, scale)

            // Mask Frame
            ctx.beginPath()
            ctx.rect(0, 0, SCREEN_WIDTH, SCREEN_HEIGHT)
            ctx.clip()

            // --- BACKGROUND (Atari 2600 horizontal bands) ---
            // Sky — stepped gradation, dark zenith to bright horizon (#3724). The 2600
            // read depth as discrete color-RAM bands, not an airbrush: three fixed bands
            // inside the existing $A hue ramp — $A2 zenith, $A4 body, $A6 horizon haze.
            // $A4 and $A6 (#4A7CA8) are already in this file's palette; $A2 is the ramp
            // neighbour one step darker than $A4 by the file's own step deltas. Pure
            // draw-time literals — no gradient objects, no entropy (seedless law holds).
            ctx.fillStyle = '#20486C' // $A2 zenith — mostly behind the canopy, shows in vine gaps
            ctx.fillRect(0, 50, SCREEN_WIDTH, 168)
            ctx.fillStyle = '#386890' // $A4 sky body (the old flat fill, now the middle band)
            ctx.fillRect(0, 218, SCREEN_WIDTH, 66)
            ctx.fillStyle = '#4A7CA8' // $A6 horizon haze — lightens where sky meets the ground
            ctx.fillRect(0, 284, SCREEN_WIDTH, 66)
            // Dithered seams (#7065 critique #1) — the 2600 read depth as color-RAM
            // bands, but a hard band edge is a UI line: a 2px checker tooth of the
            // neighbour hue on each side melts every seam into the next, the same
            // stepped register as the canopy teeth. Draw-time literals only.
            ctx.fillStyle = '#386890' // $A4 teeth reaching up into the $A2 zenith
            for (let x = 0; x < SCREEN_WIDTH; x += 4) ctx.fillRect(x, 214, 2, 4)
            ctx.fillStyle = '#20486C' // $A2 teeth reaching down into the $A4 body
            for (let x = 2; x < SCREEN_WIDTH; x += 4) ctx.fillRect(x, 218, 2, 4)
            ctx.fillStyle = '#4A7CA8' // $A6 teeth reaching up into the $A4 body
            for (let x = 0; x < SCREEN_WIDTH; x += 4) ctx.fillRect(x, 280, 2, 4)
            ctx.fillStyle = '#386890' // $A4 teeth reaching down into the $A6 haze
            for (let x = 2; x < SCREEN_WIDTH; x += 4) ctx.fillRect(x, 284, 2, 4)
            // Cloud wisps — stepped silhouettes in the $A6 haze tone: four stacked
            // tiers with stair offsets, the canopy-tooth register, so a wisp reads
            // as soft cloud and never as a punched UI rect (#7065 critique #1).
            // Sparse and deterministic — no entropy, era flat fills only.
            ctx.fillStyle = '#4A7CA8'
            const wisp = (x, y, w) => {
                ctx.fillRect(x + 10, y - 8, w - 26, 4) // crown tier, inset both ends
                ctx.fillRect(x + 4, y - 4, w - 12, 4) // shoulder tier
                ctx.fillRect(x, y, w, 6) // body tier
                ctx.fillRect(x + 8, y + 6, w - 20, 4) // underside tier, offset right
            }
            wisp(118, 240, 72)
            wisp(228, 262, 62)
            wisp(453, 234, 57)
            wisp(663, 248, 50)

            // Canopy — layered green like original playfield graphics
            // Dark green base ($D2)
            ctx.fillStyle = '#345C1C'
            ctx.fillRect(0, 50, SCREEN_WIDTH, 95)
            // Brighter green overlay ($D6)
            ctx.fillStyle = '#6C9850'
            ctx.fillRect(0, 52, SCREEN_WIDTH, 80)
            // Sky holes in canopy (per roomTreeBits for variety)
            ctx.fillStyle = '#386890'
            const holeSeeds = [
                [[60, 65, 35, 14], [220, 58, 50, 12], [500, 62, 40, 13], [700, 55, 30, 15]],
                [[130, 60, 45, 10], [370, 55, 55, 14], [620, 64, 35, 11]],
                [[80, 58, 28, 12], [260, 66, 40, 11], [460, 60, 60, 13], [710, 56, 25, 10]],
                [[160, 57, 50, 12], [420, 63, 35, 15], [570, 61, 45, 10], [760, 55, 30, 13]]
            ]
            const holes = holeSeeds[roomTreeBits] || holeSeeds[0]
            holes.forEach(([hx, hy, hw, hh]) => {
                ctx.fillRect(hx, hy, hw, hh)
                // Stair-step edges (#7065 critique #1): 4px tabs in the same $A4
                // break the rect silhouette so each hole reads as a gap torn in the
                // foliage, not a punched chip. Deterministic — the tabs ride the
                // hole's own corners, no rng.
                ctx.fillRect(hx + 6, hy - 4, 12, 4)
                ctx.fillRect(hx + hw - 20, hy - 4, 10, 4)
                ctx.fillRect(hx + 12, hy + hh, 14, 4)
                ctx.fillRect(hx + hw - 26, hy + hh, 12, 4)
                ctx.fillRect(hx - 4, hy + 4, 4, 6)
                ctx.fillRect(hx + hw, hy + hh - 10, 4, 6)
            })
            // Irregular canopy bottom edge — hanging leaves/vines.
            // bgT breathes (gameTime while playing, attractTick in attract): the fringe
            // sways with a per-column phase so the canopy reads as foliage alive in the
            // wind, not static scenery. Draw-time only — the swingable vines are separate
            // pendulum game objects and their hitboxes are untouched.
            const bgT = gameTime + attractTick
            for (let cx = 0; cx < SCREEN_WIDTH; cx += 20) {
                const hang = 8 + Math.abs(Math.sin(cx * 0.07 + roomTreeBits) * 25)
                const sway = Math.sin(bgT * 0.045 + cx * 0.31 + roomTreeBits * 1.7)
                const shift = Math.round(sway * 2)
                // Dark green hangings
                ctx.fillStyle = '#345C1C'
                ctx.fillRect(cx, 128, 20, hang + 6)
                // Clumped-leaf tooth: alternating columns hang a narrow dark point lower
                if ((cx / 20) % 2 === 0) ctx.fillRect(cx + 7 + shift, 128 + hang + 6, 6, 4)
                // Brighter green hangings slightly shorter, tips carried by the sway
                ctx.fillStyle = '#6C9850'
                ctx.fillRect(cx + 2, 128, 16, hang)
                ctx.fillRect(cx + 4 + shift, 128 + hang, 12, 3)
            }
            // Extra hanging vines from canopy for depth — anchored at the top,
            // bending toward a swaying tip (a hanging strand leads with its end)
            ctx.fillStyle = '#345C1C'
            for (let vx = 50; vx < SCREEN_WIDTH; vx += 120 + (roomTreeBits * 30)) {
                const vLen = 20 + (vx * 3 + roomTreeBits * 7) % 30
                const tip = Math.round(Math.sin(bgT * 0.04 + vx * 0.21 + roomTreeBits) * 3)
                const seg1 = Math.ceil(vLen / 3)
                const seg2 = Math.ceil((vLen * 2) / 3) - seg1
                ctx.fillRect(vx, 145, 3, seg1)
                ctx.fillRect(vx + Math.round(tip / 3), 145 + seg1, 3, seg2)
                ctx.fillRect(vx + Math.round((tip * 2) / 3), 145 + seg1 + seg2, 3, vLen - seg1 - seg2)
                ctx.fillRect(vx + tip + 1, 145 + vLen - 4, 5, 4)
            }

            // Trunks — mirrored columns, olive-brown ($12)
            let trunkPairs
            switch (roomTreeBits) {
                case 0: trunkPairs = [[140, 660]]; break
                case 1: trunkPairs = [[100, 700], [300, 500]]; break
                case 2: trunkPairs = [[80, 720], [240, 560]]; break
                case 3: trunkPairs = [[200, 600]]; break
                default: trunkPairs = [[140, 660]]
            }
            trunkPairs.forEach(([lx, rx], ti) => {
                // Per-trunk seeded bark rng — stable per room, no entropy (#6502):
                // the same striations every frame, different grain per trunk.
                let barkSeed = ((roomTreeBits + 1) * 2246822519 + (ti + 1) * 3266489917) >>> 0
                const bark = () => {
                    barkSeed = (barkSeed * 1664525 + 1013904223) >>> 0
                    return barkSeed / 4294967296
                }
                const drawTrunk = (tx) => {
                    const cx = tx + 7
                    // Main trunks ($12 brown) with a stepped taper — 10px at the
                    // canopy, 14px at the soil: a trunk widens toward its roots,
                    // a pole does not. Era language: discrete steps, no curves.
                    const segW = [10, 11, 12, 13, 14]
                    for (let s = 0; s < 5; s++) {
                        const w = segW[s]
                        const x = cx - (w >> 1)
                        ctx.fillStyle = '#646410'
                        ctx.fillRect(x, 100 + s * 52, w, 52)
                        // Darker left edge for depth, light right edge as bark catch
                        ctx.fillStyle = '#444400'
                        ctx.fillRect(x, 100 + s * 52, 3, 52)
                        ctx.fillStyle = '#848424'
                        ctx.fillRect(x + w - 2, 100 + s * 52, 2, 52)
                    }
                    // Bark striations — vertical grooves ($10) and raised ridges
                    // ($14) on the trunk face: texture, not flat fill.
                    for (let i = 0; i < 9; i++) {
                        const bx = tx + 3 + Math.floor(bark() * 8)
                        const by = 108 + Math.floor(bark() * 220)
                        const bl = 10 + Math.floor(bark() * 16)
                        ctx.fillStyle = bark() < 0.62 ? '#444400' : '#848424'
                        ctx.fillRect(bx, by, bark() < 0.5 ? 1 : 2, bl)
                    }
                    // Knots — a dark 3px eye with a ridge lip, seeded off the grain
                    for (let i = 0; i < 2; i++) {
                        const kx = tx + 3 + Math.floor(bark() * 7)
                        const ky = 140 + Math.floor(bark() * 170)
                        ctx.fillStyle = '#444400'
                        ctx.fillRect(kx, ky, 3, 3)
                        ctx.fillStyle = '#848424'
                        ctx.fillRect(kx, ky - 1, 3, 1)
                    }
                    // Root flare — two stepped shoulders where the trunk meets the
                    // soil, dark underside so the flare sits on the ground line.
                    ctx.fillStyle = '#646410'
                    ctx.fillRect(tx - 2, 336, 18, 6)
                    ctx.fillRect(tx - 4, 342, 22, 6)
                    ctx.fillStyle = '#444400'
                    ctx.fillRect(tx - 4, 346, 22, 2)
                    // Branches — irregular asymmetric stubs, not a rung grid: one
                    // long arm stepping up on one side, a short stub on the other.
                    const byA = 150 + Math.floor(bark() * 70)
                    const byB = 250 + Math.floor(bark() * 60)
                    ctx.fillStyle = '#646410'
                    ctx.fillRect(tx - 14, byA, 14, 4)
                    ctx.fillRect(tx - 22, byA - 4, 10, 4)
                    ctx.fillRect(tx - 27, byA - 7, 6, 3)
                    ctx.fillRect(tx + 14, byA + 26, 10, 4)
                    ctx.fillRect(tx - 12, byB, 12, 4)
                    ctx.fillRect(tx - 18, byB + 3, 7, 3)
                    ctx.fillRect(tx + 14, byB - 30, 14, 4)
                    ctx.fillRect(tx + 24, byB - 34, 8, 4)
                }
                drawTrunk(lx)
                drawTrunk(rx)
            })

            // Ground surface — thin green strip ($D6) with grass detail
            ctx.fillStyle = '#6C9850'
            ctx.fillRect(0, 348, SCREEN_WIDTH, 6)
            // Grass tufts — the top blades flicker ±1px in the same breeze
            ctx.fillStyle = '#345C1C'
            for (let gx = 0; gx < SCREEN_WIDTH; gx += 24) {
                const gh = 2 + (gx * 7 + roomTreeBits * 13) % 4
                const gsw = Math.round(Math.sin(bgT * 0.06 + gx * 0.17 + roomTreeBits))
                ctx.fillRect(gx + 4, 348 - gh, 3, gh)
                ctx.fillRect(gx + 4 + gsw, 348 - gh - 1, 2, 2)
                ctx.fillRect(gx + 14, 348 - gh + 1, 2, gh - 1)
                ctx.fillRect(gx + 14 + gsw, 348 - gh, 2, 2)
            }
            // Ground body — olive/khaki ($14 BROWN+2)
            ctx.fillStyle = '#848424'
            ctx.fillRect(0, 354, SCREEN_WIDTH, 116)
            // Ground dirt texture stripes
            ctx.fillStyle = '#646410'
            ctx.fillRect(0, 370, SCREEN_WIDTH, 2)
            ctx.fillRect(0, 400, SCREEN_WIDTH, 2)
            ctx.fillRect(0, 435, SCREEN_WIDTH, 2)
            // Ground grain — deterministic seeded speckle and dark pockets, era
            // palette ($12 olive / $10 dark olive), the same stable surface per
            // room (seeded off roomTreeBits, no entropy). Draw-time only — no
            // gameplay change; pits/holes are drawn later and cover it.
            let grainSeed = (roomTreeBits * 2654435761 + 0x1234567) >>> 0
            const grain = () => {
                grainSeed = (grainSeed * 1664525 + 1013904223) >>> 0
                return grainSeed / 4294967296
            }
            // Dark pockets — irregular 5–10px hollows
            for (let i = 0; i < 16; i++) {
                const gx = Math.floor(grain() * SCREEN_WIDTH)
                const gy = 358 + Math.floor(grain() * 104)
                const gw = 5 + Math.floor(grain() * 6)
                const gh = 3 + Math.floor(grain() * 3)
                ctx.fillStyle = grain() < 0.7 ? '#646410' : '#444400'
                ctx.fillRect(gx, gy, gw, gh)
            }
            // Fine speckle — sawdust, biased toward the surface soil band
            for (let i = 0; i < 140; i++) {
                const gx = Math.floor(grain() * SCREEN_WIDTH)
                const gy = 356 + Math.floor(Math.pow(grain(), 0.8) * 110)
                ctx.fillStyle = grain() < 0.68 ? '#646410' : '#444400'
                ctx.fillRect(gx, gy, grain() < 0.82 ? 2 : 3, 2)
            }
            // Contact shadows — where the trunks meet the soil: a dark pool with
            // stepped ends (#6502), so the trunks stand ON the ground line the
            // root flare lands on, not in front of it. Draw-time only.
            trunkPairs.forEach(([lx, rx]) => {
                ctx.fillStyle = '#646410'
                ctx.fillRect(lx - 8, 354, 30, 3)
                ctx.fillRect(rx - 8, 354, 30, 3)
                ctx.fillStyle = '#444400'
                ctx.fillRect(lx - 3, 354, 20, 2)
                ctx.fillRect(rx - 3, 354, 20, 2)
            })

            // Underground — black background ($00)
            ctx.fillStyle = '#000000'
            ctx.fillRect(0, 470, SCREEN_WIDTH, 130)
            // Underground ceiling — dark grey stripe
            ctx.fillStyle = '#404040'
            ctx.fillRect(0, 470, SCREEN_WIDTH, 3)
            // Underground floor — olive/khaki ($14)
            ctx.fillStyle = '#848424'
            ctx.fillRect(0, UNDERGROUND_Y, SCREEN_WIDTH, 6)
            // Floor detail
            ctx.fillStyle = '#646410'
            ctx.fillRect(0, UNDERGROUND_Y + 2, SCREEN_WIDTH, 2)

            // Underground brick pattern — grey ($06) and dark red ($42)
            for (let y = 476; y < UNDERGROUND_Y; y += 8) {
                const isEvenRow = ((y - 476) / 8) % 2 === 0
                for (let x = 0; x < SCREEN_WIDTH; x += 20) {
                    const bx = isEvenRow ? x : x + 10
                    ctx.fillStyle = '#808080'
                    ctx.fillRect(bx, y, 18, 3)
                    ctx.fillStyle = '#803020'
                    ctx.fillRect(bx, y + 3, 18, 3)
                    // Mortar lines
                    ctx.fillStyle = '#404040'
                    ctx.fillRect(bx + 18, y, 2, 6)
                }
            }

            // --- CURRENT SCREEN FEATURES ---

            // Underground wall — only in rooms with ladders (scenes 0, 1).
            // #5817 — at the screen edge (ROM 17/136 ×5), like the original.
            if (hasUndergroundWall) {
                const wallX = undergroundWallSide === 'left' ? 85 : 680
                ctx.fillStyle = '#909090'
                ctx.fillRect(wallX - 20, 472, 40, 78)
                // Brick lines
                ctx.fillStyle = '#9C2020'
                for (let wi = 0; wi < 6; wi++) {
                    const wy = 478 + wi * 12
                    ctx.fillRect(wallX - 18, wy, 36, 5)
                }
            }

            // #5213 — cave tunnels: dark passages punched in the cave side where
            // two wall-free rooms meet. The cut-away speaks the pit-slot's
            // vocabulary — black opening, stone lintel and lip, yellow name — and
            // the rule is exactly what the mouth shows: walk into it and the NEXT
            // cave answers (one screen, the original's walk), while an edge left
            // solid rock still rides the 3-screen hop.
            const tun = tunnelAt(currentScreen)
            const ARCH_H = 58
            // #5230 — mouth art: the opening is a stepped arch, not a flat box.
            // Three ~5px steps recede as the ceiling curves, a stone lip follows
            // each step with two nub pixels on the corners, and a two-band
            // blocky inner gradient (rim #26190e → #120b06 → #000000 core) so
            // the mouth reads as depth into the rock. Deterministic pixels only
            // (no Math.random — README law). Drawn for the west mouth and
            // mirrored for the east; the name is drawn unmirrored after.
            const MOUTH_D = 26
            const mouthSteps = [
                // [yTop, yBottom, depth] — inner edge steps in toward the ceiling
                [UNDERGROUND_Y - ARCH_H, UNDERGROUND_Y - ARCH_H + 18, MOUTH_D - 12],
                [UNDERGROUND_Y - ARCH_H + 18, UNDERGROUND_Y - 20, MOUTH_D - 6],
                [UNDERGROUND_Y - 20, UNDERGROUND_Y + 6, MOUTH_D],
            ]
            const drawTunnelMouth = (mirror) => {
                ctx.save()
                if (mirror) { ctx.translate(SCREEN_WIDTH, 0); ctx.scale(-1, 1) }
                for (const [y0, y1, d] of mouthSteps) {
                    ctx.fillStyle = '#000000'
                    ctx.fillRect(0, y0, d, y1 - y0)
                    // Blocky gradient from the rim inward — depth cue, not
                    // shading: dark earth at the rim, a darker band, black core.
                    ctx.fillStyle = '#26190e'
                    ctx.fillRect(d - 4, y0, 4, y1 - y0)
                    ctx.fillStyle = '#120b06'
                    ctx.fillRect(d - 8, y0, 4, y1 - y0)
                }
                // Stone lip along the stepped inner edge + corner nubs.
                ctx.fillStyle = '#404040'
                for (const [y0, y1, d] of mouthSteps) {
                    ctx.fillRect(d, y0, 4, y1 - y0)
                    ctx.fillRect(d - 3, y0, 3, 2)
                    ctx.fillRect(d - 2, y0 + 5, 2, 2)
                }
                // Lintel beam over the opening (kept from the original mouth).
                ctx.fillStyle = '#404040'
                ctx.fillRect(0, UNDERGROUND_Y - ARCH_H - 3, 30, 3)
                ctx.restore()
            }
            // #5230 — signage: the shelf-card weight WAY UP uses (14px) plus a
            // one-pixel dark backing so the name doesn't shimmer over brick.
            const drawTunnelName = (text, x, align) => {
                ctx.font = '14px monospace'
                ctx.textAlign = align
                ctx.fillStyle = '#000000'
                ctx.fillText(text, x + 1, UNDERGROUND_Y - ARCH_H - 8)
                ctx.fillText(text, x - 1, UNDERGROUND_Y - ARCH_H - 8)
                ctx.fillText(text, x, UNDERGROUND_Y - ARCH_H - 7)
                ctx.fillStyle = '#FCFC68'
                ctx.fillText(text, x, UNDERGROUND_Y - ARCH_H - 8)
                ctx.textAlign = 'left'
            }
            if (tun.west) {
                drawTunnelMouth(false)
                drawTunnelName('TUNNEL W', 36, 'left') // named at cave-ceiling height
            }
            if (tun.east) {
                drawTunnelMouth(true)
                drawTunnelName('TUNNEL E', SCREEN_WIDTH - 36, 'right')
            }

            // #4995 — cave shelves and risers: one-way rock ledges with a
            // climbable end column. Terrain in the cut-away, drawn like the
            // wall's rock: pale slab, lit top edge, dark underside, rung
            // shadows down the riser, a cap where the climb ends.
            for (const l of caveLedgesArr) {
                const rx = l.riser === 'w' ? l.x : l.x + l.w
                // riser column — cave floor to shelf top
                ctx.fillStyle = '#646410'
                ctx.fillRect(rx - 5, l.y, 10, UNDERGROUND_Y - l.y)
                ctx.fillStyle = '#404040'
                for (let ry = l.y + 6; ry < UNDERGROUND_Y - 2; ry += 8) {
                    ctx.fillRect(rx - 4, ry, 8, 2) // rung shadows
                }
                // slab
                ctx.fillStyle = '#808080'
                ctx.fillRect(l.x - 4, l.y, l.w + 8, 6)
                ctx.fillStyle = '#A0A0A0'
                ctx.fillRect(l.x - 4, l.y, l.w + 8, 2) // top light
                ctx.fillStyle = '#404040'
                ctx.fillRect(l.x - 4, l.y + 6, l.w + 8, 2) // underside shadow
                // riser cap — the perch the climb ends on
                ctx.fillStyle = '#909090'
                ctx.fillRect(rx - 6, l.y - 2, 12, 4)
            }

            // #4930 — the Alligator Cavern under screen 0, in cross-section:
            // the cave floor is cut open bank to bank, backs flush with the
            // banks, a slow shimmer under the waterline. Always visible from
            // above — the jungle shows its own way out to anyone who looks.
            if (currentScreen === 0) {
                ctx.fillStyle = '#2C5878' // deep cavern water
                ctx.fillRect(CAVE_POOL.left, UNDERGROUND_Y, CAVE_POOL.right - CAVE_POOL.left, 600 - UNDERGROUND_Y)
                // #4936 — the bottomless band: the pool darkens again toward the
                // floor, the surface rivers' deep slab read one layer deeper.
                ctx.fillStyle = '#204A68'
                ctx.fillRect(CAVE_POOL.left, UNDERGROUND_Y + 28, CAVE_POOL.right - CAVE_POOL.left, 600 - UNDERGROUND_Y - 28)
                ctx.fillStyle = '#386890' // waterline, flush with the bank
                ctx.fillRect(CAVE_POOL.left, UNDERGROUND_Y, CAVE_POOL.right - CAVE_POOL.left, 4)
                // #4936 — the cavern's shimmer rolls slower and wider than the
                // surface's: still, deep water, not a stream. A second, slower
                // row drifts through the bottomless band.
                ctx.fillStyle = '#4A7CA8'
                for (let wx = CAVE_POOL.left + 12; wx < CAVE_POOL.right - 12; wx += 22) {
                    const wy = UNDERGROUND_Y + 10 + Math.sin((wx + gameTime * 0.8) * 0.09) * 3
                    ctx.fillRect(wx, wy, 16, 2)
                }
                ctx.fillStyle = '#42709C'
                for (let wx = CAVE_POOL.left + 20; wx < CAVE_POOL.right - 20; wx += 34) {
                    const wy = UNDERGROUND_Y + 36 + Math.sin((wx + gameTime * 0.5) * 0.07) * 2
                    ctx.fillRect(wx, wy, 18, 2)
                }
                // Cut faces — the floor ends clean at the trench
                ctx.fillStyle = '#848424'
                ctx.fillRect(CAVE_POOL.left - 3, UNDERGROUND_Y, 3, 10)
                ctx.fillRect(CAVE_POOL.right, UNDERGROUND_Y, 3, 10)
            }

            // Holes / Pits / Tar / Crocs / Quicksand
            if (roomType === 'tar_pit') {
                // Tar pit — flat black ($00), like original
                const baseW = 140
                const expandW = baseW + tarPitPhase * 60
                const cx = 400
                ctx.fillStyle = '#000000'
                ctx.fillRect(cx - expandW / 2, 354, expandW, 116)
            } else if (roomType === 'quicksand') {
                // Quicksand (#5193 — GroundTypeTab): the ROM's black pit (scene
                // 5/6) or its blue pit (scene 7); ours keeps the pulse law.
                const baseW = 120
                const expandW = baseW + tarPitPhase * 50
                const cx = 400
                ctx.fillStyle = quicksandColor === 'blue' ? '#386890' : '#101010'
                ctx.fillRect(cx - expandW / 2, 354, expandW, 116)
                // Surface shimmer
                ctx.fillStyle = quicksandColor === 'blue' ? '#4A7CA8' : '#303030'
                ctx.fillRect(cx - expandW / 2 + 5, 356, expandW - 10, 3)
            } else if (roomType === 'swamp') {
                // Swamp (#5193) — the ROM's BLUEPIT: static blue water, no
                // pulse. A bog on contact, drawn wide and calm like the hole
                // it is; the scene-3 vine is the swing over.
                ctx.fillStyle = '#386890'
                ctx.fillRect(330, 354, 140, 116)
                ctx.fillStyle = '#4A7CA8'
                ctx.fillRect(335, 356, 130, 3)
            } else if (holePattern !== 'none') {
                const isCrocWater = roomType === 'croc_pit'
                const holeColor = isCrocWater ? '#386890' : '#000000'

                // Draw pit with rounded elliptical opening
                const drawPit = (cx, w) => {
                    const rx = w / 2
                    // #4927 — the lip reads the river: narrow streams get a
                    // tighter rim (a stream, not a bathtub); wide rivers keep a
                    // rounder basin lip; non-croc pits keep the old dome.
                    const ry = Math.round(w * (roomType === 'croc_pit'
                        ? (w <= 200 ? 0.09 : 0.12)
                        : 0.15))
                    const topY = 352
                    ctx.fillStyle = holeColor
                    // Elliptical opening at top
                    ctx.beginPath()
                    ctx.ellipse(cx, topY + ry, rx, ry, 0, 0, Math.PI * 2)
                    ctx.fill()
                    // Shaft below ellipse to underground
                    ctx.fillRect(cx - rx, topY + ry, w, 470 - topY - ry)
                    // Rim highlight — ground-colored ellipse slightly above to round the lip
                    ctx.fillStyle = '#646410'
                    ctx.beginPath()
                    ctx.ellipse(cx, topY + ry, rx + 3, ry + 3, 0, Math.PI, 0, false)
                    ctx.closePath()
                    ctx.fill()
                }

                if (holePattern === 'single') {
                    // #4921 — croc screens draw their own river, bank to bank.
                    // #5817 — the pit room's hole is the ROM's narrow single band
                    // (360,395]: a 35px crack centred on the band, not a 200px bath.
                    drawPit(isCrocWater ? 400 : 377.5, isCrocWater ? river.width : 35)
                    if (isCrocWater) {
                        // #4927 — water wave shimmer: streams shimmer fast and
                        // fine; wide rivers roll slow and broad over a deep band.
                        const narrow = river.width <= 200
                        ctx.fillStyle = '#4A7CA8'
                        for (let wx = river.left + 8; wx < river.right - 8; wx += narrow ? 10 : 18) {
                            const wy = 400 + Math.sin((wx + gameTime * (narrow ? 3 : 2)) * (narrow ? 0.14 : 0.08)) * (narrow ? 2 : 3)
                            ctx.fillRect(wx, wy, narrow ? 7 : 12, 2)
                        }
                        if (!narrow) {
                            ctx.fillStyle = '#2C5878'
                            ctx.fillRect(river.left, 436, river.width, 34)
                            ctx.fillStyle = '#42709C'
                            for (let wx = river.left + 16; wx < river.right - 16; wx += 26) {
                                const wy = 424 + Math.sin((wx + gameTime) * 0.05) * 2
                                ctx.fillRect(wx, wy, 14, 2)
                            }
                        }
                        if (river.deep) {
                            // #4943 — the deep rivers: no readable bottom. The
                            // band darkens again toward the floor and cold
                            // bubbles rise slow through it — deep water reads
                            // bottomless before Harry ever has to test it.
                            ctx.fillStyle = '#1E4058'
                            ctx.fillRect(river.left, 452, river.width, 18)
                            ctx.fillStyle = '#7FA8C8'
                            for (let b = 0; b < 4; b++) {
                                const bt = (gameTime + b * 53) % 84
                                const bx = river.left + 28 + b * Math.round((river.width - 56) / 3) + Math.round(Math.sin(bt * 0.2) * 2)
                                const by = 468 - Math.round(bt * 0.38)
                                ctx.fillRect(bx, by, 2, 2)
                            }
                        }
                    }
                } else if (holePattern === 'triple') {
                    // #5817 — the ROM's triple bands (HoleBoundsTab ×5):
                    // (220,275] / (360,395] / (480,535], each drawn as the crack it is.
                    drawPit(247.5, 55)
                    drawPit(377.5, 35)
                    drawPit(507.5, 55)
                }
            }

            // Objects
            activeObjects.forEach(obj => {
                if (obj.type === 'log') {
                    const logFrame = obj.rolling ? (Math.floor(gameTime / 6) % 2 === 0 ? 'log' : 'log_1') : 'log'
                    drawSprite(ctx, logFrame, obj.x - 16, GROUND_Y - 24, 3)
                }
                if (obj.type === 'treasure' && !obj.collected) {
                    const tSprite = obj.treasureSprite || 'moneybag'
                    drawSprite(ctx, tSprite, obj.x - 14, GROUND_Y - 28, 3)
                }
                if (obj.type === 'ladder') {
                    // Flat ladder — matches playfield color ($D6)
                    if (obj.hint) drawLadderHint(ctx, obj.x, 350, 200) // #4964 — the near-miss light
                    ctx.fillStyle = '#6C9850'
                    ctx.fillRect(obj.x - 12, 350, 4, 200)
                    ctx.fillRect(obj.x + 8, 350, 4, 200)
                    for (let ly = 360; ly < 550; ly += 20) {
                        ctx.fillRect(obj.x - 12, ly, 24, 3)
                    }
                    if (obj.hint) {
                        // #4964 — the invitation names itself at the floor Harry
                        // stands on: the surface foot or the cave-side foot.
                        // Above his head, not at it: the label is centred on the
                        // ladder and Harry stands 15–45px off it, so at floor
                        // level his sprite hid half the words.
                        ctx.fillStyle = '#FCFC68'
                        ctx.font = '10px monospace'
                        ctx.textAlign = 'center'
                        ctx.fillText('LINE UP ↑', obj.x,
                            Math.abs(player.y - UNDERGROUND_Y) < 30 ? UNDERGROUND_Y - 64 : GROUND_Y - 64)
                        ctx.textAlign = 'left'
                    }
                }
                if (obj.type === 'escape') {
                    // #4894 — the way out: screen 0's ladder up through the
                    // canopy, drawn cream to read distinct from pit ladders,
                    // with a dark opening punched above its top rung.
                    if (obj.hint) drawLadderHint(ctx, obj.x, CANOPY_Y, GROUND_Y - CANOPY_Y + 4) // #4964
                    ctx.fillStyle = '#ECECEC'
                    ctx.fillRect(obj.x - 12, CANOPY_Y, 4, GROUND_Y - CANOPY_Y + 4)
                    ctx.fillRect(obj.x + 8, CANOPY_Y, 4, GROUND_Y - CANOPY_Y + 4)
                    for (let ly = CANOPY_Y + 8; ly < GROUND_Y; ly += 20) {
                        ctx.fillRect(obj.x - 12, ly, 24, 3)
                    }
                    ctx.fillStyle = '#000000'
                    ctx.fillRect(obj.x - 16, CANOPY_Y - 12, 32, 14)
                    // #4964 — the sign was 10px in a playtest's eye a 6px speck:
                    // the way out is named at 14px, the HUD's own size language.
                    ctx.fillStyle = '#FCFC68'
                    ctx.font = '14px monospace'
                    ctx.textAlign = 'center'
                    ctx.fillText('WAY OUT', obj.x + 52, CANOPY_Y - 3)
                    ctx.textAlign = 'left'
                    if (obj.hint) {
                        ctx.fillStyle = '#FCFC68'
                        ctx.font = '10px monospace'
                        ctx.textAlign = 'center'
                        ctx.fillText('LINE UP ↑', obj.x, GROUND_Y - 64) // #4964 — above Harry's head
                        ctx.textAlign = 'left'
                    }
                }
                if (obj.type === 'quickclimb') {
                    // #4930 — the cavern's ladder up through the canopy: cream
                    // like the way out (it IS a way out), tight rungs because
                    // it climbs faster than any other ladder, dark opening
                    // punched at the top, and its name signed at cave height.
                    if (obj.hint) drawLadderHint(ctx, obj.x, CANOPY_Y, UNDERGROUND_Y - CANOPY_Y + 4) // #4964
                    ctx.fillStyle = '#ECECEC'
                    ctx.fillRect(obj.x - 12, CANOPY_Y, 4, UNDERGROUND_Y - CANOPY_Y + 4)
                    ctx.fillRect(obj.x + 8, CANOPY_Y, 4, UNDERGROUND_Y - CANOPY_Y + 4)
                    for (let ly = CANOPY_Y + 8; ly < UNDERGROUND_Y; ly += 16) {
                        ctx.fillRect(obj.x - 12, ly, 24, 3)
                    }
                    ctx.fillStyle = '#000000'
                    ctx.fillRect(obj.x - 16, CANOPY_Y - 12, 32, 14)
                    // #4964 — 14px like the way out's sign: both exits named
                    // at the HUD's own size language.
                    ctx.fillStyle = '#FCFC68'
                    ctx.font = '14px monospace'
                    ctx.textAlign = 'center'
                    // #4936 — the sign hangs at the canopy beside its hole, like
                    // WAY OUT's: the exit reads from the surface, not from the
                    // brick it climbs past. The shaft stays unlabelled and the
                    // grab guard (cave floor only) is untouched.
                    ctx.fillText('QUICK-CLIMB', obj.x + 70, CANOPY_Y - 3)
                    ctx.textAlign = 'left'
                    if (obj.hint) {
                        ctx.fillStyle = '#FCFC68'
                        ctx.font = '10px monospace'
                        ctx.textAlign = 'center'
                        ctx.fillText('LINE UP ↑', obj.x, UNDERGROUND_Y - 64) // #4964 — above Harry's head
                        ctx.textAlign = 'left'
                    }
                }
                if (obj.type === 'shaft') {
                    // #5198 — the cave shaft: a cream ladder from the cave floor
                    // to a dark slot punched in the ground line, the exit-ladder
                    // vocabulary of the quick-climb (cream rails, tight rungs,
                    // punched opening) with its own difference: the hole sits at
                    // GROUND level and the name hangs at the surface — this one
                    // is not a way out of the jungle, it is a way UP to it.
                    const topY = GROUND_Y - 4
                    if (obj.hint) drawLadderHint(ctx, obj.x, topY, UNDERGROUND_Y - topY + 4) // #4964 near-miss light
                    ctx.fillStyle = '#ECECEC'
                    ctx.fillRect(obj.x - 12, topY, 4, UNDERGROUND_Y - topY + 4)
                    ctx.fillRect(obj.x + 8, topY, 4, UNDERGROUND_Y - topY + 4)
                    for (let ly = topY + 4; ly < UNDERGROUND_Y; ly += 16) {
                        ctx.fillRect(obj.x - 12, ly, 24, 3)
                    }
                    ctx.fillStyle = '#000000'
                    ctx.fillRect(obj.x - 16, topY - 8, 32, 12) // the slot in the ground
                    ctx.fillStyle = '#FCFC68'
                    ctx.font = '14px monospace'
                    ctx.textAlign = 'center'
                    ctx.fillText('WAY UP', obj.x + 58, GROUND_Y - 10) // named at the surface, HUD size language
                    ctx.textAlign = 'left'
                    if (obj.hint) {
                        ctx.fillStyle = '#FCFC68'
                        ctx.font = '10px monospace'
                        ctx.textAlign = 'center'
                        ctx.fillText('LINE UP ↑', obj.x, UNDERGROUND_Y - 64) // #4964 — above Harry's head, cave side
                        ctx.textAlign = 'left'
                    }
                }
                if (obj.type === 'fire') {
                    const fireFrame = Math.floor(gameTime / 6) % 2 === 0 ? 'fire' : 'fire_1'
                    drawSprite(ctx, fireFrame, obj.x - 13, GROUND_Y - 33, 3)
                }
                if (obj.type === 'snake') {
                    const snakeFrame = Math.floor(gameTime / 12) % 2 === 0 ? 'snake' : 'snake_1'
                    drawSprite(ctx, snakeFrame, obj.x - 16, GROUND_Y - 30, 3)
                }
                // Scorpion — underground only. #5865: the leg cycle runs only
                // while it actually tracks (the moveScorpion law's own gap
                // test, SCORP_STEP) and plants on arrival — the visual half of
                // the ROM's `beq` on a zero difference. Cave dim 0.35, the
                // shade the cave crocs ride (#4936): the pool's shadow, not
                // the jungle's sun.
                if (obj.type === 'scorpion' && obj.underground) {
                    const tracking = Math.abs(player.x - obj.x) >= SCORP_STEP
                    const scorpFrame = !tracking
                        ? 'scorpion_stop'
                        : (Math.floor(gameTime / SCORP_GATE) % 2 === 0 ? 'scorpion' : 'scorpion_1')
                    drawSprite(ctx, scorpFrame, obj.x - 19, UNDERGROUND_Y - 24, 3, obj.face < 0, 0.35)
                }
                // #5230 item 6 — the cave token, drawn in code: no sprite. This
                // stone is ours, cut from three slabs — crown, body, keel — in
                // the cave's cool blues, sitting on the cave floor with a slow
                // facet glint so it reads as light, not as a blob.
                if (obj.type === 'cavetoken' && !obj.collected) {
                    const gy = UNDERGROUND_Y // the floor line: the gem's bottom
                    ctx.fillStyle = '#0E7C8C' // keel
                    ctx.fillRect(obj.x - 7, gy - 7, 14, 7)
                    ctx.fillRect(obj.x - 3, gy - 3, 6, 3)
                    ctx.fillStyle = '#19B8CE' // body
                    ctx.fillRect(obj.x - 11, gy - 16, 22, 9)
                    ctx.fillStyle = '#5FE3F0' // crown
                    ctx.fillRect(obj.x - 7, gy - 22, 14, 6)
                    const facet = Math.floor(gameTime / 10) % 4
                    const GLINTS = [[-5, -21], [3, -19], [-7, -13], [1, -11]]
                    ctx.fillStyle = '#FFFFFF'
                    ctx.fillRect(obj.x + GLINTS[facet][0], gy + GLINTS[facet][1], 3, 3)
                }
                // Crocs — #4915: surfaced backs bob at the waterline, sink as
                // the warning, then leave only ripple rings where they went down.
                if (obj.type === 'croc') {
                    // #4930 — crocs live at two depths: the surface river and
                    // the cavern pool under screen 0. A cave flag says which
                    // bank line their backs ride.
                    const cBank = obj.cave ? UNDERGROUND_Y : GROUND_Y
                    const cDeep = obj.cave ? CAVE_SWIM_Y : WATER_Y
                    if (obj.submerged) {
                        const wob = (Math.floor(gameTime / 6) % 2) * 5
                        // #4951 — the rings are a sunk croc's ONLY read: the old
                        // 2px mid-blue measured ~4 device px at phone scale,
                        // where "water moved here" is the difference between a
                        // beat and a life. Wider, brighter, with rising bubbles.
                        ctx.strokeStyle = '#6C9CC4'
                        ctx.lineWidth = 3
                        ctx.beginPath()
                        ctx.ellipse(obj.x, cDeep - 14, 20 + wob, 4, 0, 0, Math.PI * 2)
                        ctx.stroke()
                        ctx.beginPath()
                        ctx.ellipse(obj.x, cDeep - 14, 34 + wob, 7, 0, 0, Math.PI * 2)
                        ctx.stroke()
                        ctx.lineWidth = 1
                        ctx.fillStyle = '#9FC4DC'
                        for (let b = 0; b < 3; b++) {
                            const bt = (gameTime + obj.spawnPhase + b * 11) % 22
                            ctx.fillRect(obj.x - 8 + b * 8, cDeep - 18 - bt, 3, 3)
                        }
                    } else {
                        // #4927 — each back bobs on its own amplitude and speed;
                        // the sink slide keeps a wobble so it reads as struggle,
                        // not a conveyor. Wide rivers carry scale-4 backs.
                        const sink = obj.sinking
                            ? Math.round(((obj.mouthTimer - CROC_SINKING) / (CROC_SUNK - CROC_SINKING)) * 16)
                                + Math.round(Math.sin(gameTime * 0.2 + obj.spawnPhase) * 1.5)
                            : Math.round(Math.sin(gameTime * (obj.bobSpd || 0.08) + obj.spawnPhase) * (obj.bobAmp || 1.5))
                        const key = obj.variant === 0 ? 'croc_s' : obj.variant === 1 ? 'croc_m' : 'croc_l'
                        const sc = obj.scale || 3
                        const cols = SPRITES[key][0].length
                        // #4951 — the slide down gets a surface ring and two
                        // bubbles at the waterline: the back slipping under them
                        // is the warning, readable before the drop even at phone
                        // scale (the struggle-wobble alone was tiny pixels on a
                        // flat blue field).
                        if (obj.sinking) {
                            ctx.strokeStyle = 'rgba(159,196,220,0.8)'
                            ctx.lineWidth = 2
                            ctx.beginPath()
                            ctx.ellipse(obj.x, cBank - 6, 20, 4, 0, 0, Math.PI * 2)
                            ctx.stroke()
                            ctx.lineWidth = 1
                            ctx.fillStyle = '#9FC4DC'
                            const bt = (gameTime + obj.spawnPhase) % 18
                            ctx.fillRect(obj.x - 5, cBank - 8 - bt, 3, 3)
                            ctx.fillRect(obj.x + 4, cBank - 4 - ((bt + 9) % 18), 3, 3)
                        }
                        ctx.save()
                        if (obj.squash > 0) {
                            // #4951 — the boarding squash, eased: deepest at the
                            // landing, springing back over the 10 ticks. The old
                            // code held one flat 1.12×0.78 frame for ten ticks
                            // and then snapped — the original's back visibly
                            // submits and recovers; this sells the weight. The
                            // flatten pivots on the waterline; the rider dips
                            // with it (draw side, #4951).
                            const q = obj.squash / 10
                            const ease = q * q
                            const cy = cBank - 4 + sink + (SPRITES[key].length * sc) / 2
                            ctx.translate(obj.x, cy)
                            ctx.scale(1 + 0.14 * ease, 1 - 0.28 * ease)
                            ctx.translate(-obj.x, -cy)
                        }
                        // back rides flush with the waterline — a rider's feet
                        // (bank level) stand ON it, not through it. #4936 — cave
                        // backs ride a shade darker: the pool's shadow, not the
                        // jungle's sun.
                        drawSprite(ctx, key, obj.x - (cols * sc) / 2, cBank - 4 + sink, sc, false,
                            obj.cave ? 0.35 : 0)
                        ctx.restore()
                    }
                }
                if (obj.type === 'vine') {
                    // Vine — thick green rope like original TIA ball sprite
                    const tipX = obj.pivotX + Math.sin(obj.angle) * obj.length
                    const tipY = obj.pivotY + Math.cos(obj.angle) * obj.length
                    // Draw vine as thick segmented rope with slight curve
                    ctx.strokeStyle = '#6C9850' // Green, matching canopy ($D6)
                    ctx.lineWidth = 6
                    ctx.lineCap = 'round'
                    ctx.beginPath()
                    // Slight catenary curve via quadratic bezier
                    const midX = (obj.pivotX + tipX) / 2 + Math.sin(obj.angle) * 12
                    const midY = (obj.pivotY + tipY) / 2 + 8
                    ctx.moveTo(obj.pivotX, obj.pivotY)
                    ctx.quadraticCurveTo(midX, midY, tipX, tipY)
                    ctx.stroke()
                    // Darker vine texture lines
                    ctx.strokeStyle = '#345C1C'
                    ctx.lineWidth = 2
                    ctx.beginPath()
                    ctx.moveTo(obj.pivotX, obj.pivotY)
                    ctx.quadraticCurveTo(midX, midY, tipX, tipY)
                    ctx.stroke()
                    // Knot/grip at the tip where Harry grabs
                    ctx.fillStyle = '#646410'
                    ctx.beginPath()
                    ctx.arc(tipX, tipY, 5, 0, Math.PI * 2)
                    ctx.fill()
                    // #5052 — the offer wink: from the bank, a jump NOW meets the
                    // tip at the apex (the reel's own lead law, shown to the eye).
                    // Only a grounded Harry gets the wink — it teaches the take-off,
                    // not the catch.
                    if (player.state !== 'swing' && player.vineCooldown <= 0 && player.onGround &&
                        tipX - player.x > VINE_LEAD_LO && tipX - player.x < VINE_LEAD_HI &&
                        tipY > VINE_OFFER_Y && obj.vAngle < 0 && (gameTime % 8) < 4) {
                        ctx.fillStyle = '#FFFFFF'
                        ctx.fillRect(tipX - 3, tipY + 5, 6, 2)
                    }
                }
            })

            // --- PLAYER ---
            if (player.state === 'dead') {
                // Flash Harry during death animation
                if (player.deathFlash) {
                    drawSprite(ctx, 'harry_idle', player.x - 12, player.y - 60, 3, false)
                }
            } else {
                let pSprite = 'harry_idle'
                let flip = player.vx < 0

                if (player.state === 'run') {
                    const frame = Math.floor(gameTime / 4) % 4
                    pSprite = `harry_run_${frame}`
                }
                if (player.state === 'jump') pSprite = 'harry_jump'
                if (player.state === 'jump' && player.reachT > 0) pSprite = 'harry_reach' // #5052 — the missed catch, thrown
                if (player.state === 'climb') pSprite = 'harry_climb'
                if (player.state === 'swing') pSprite = 'harry_swing'

                if (player.state === 'swim') {
                    // chest above the blue field, arms stroking, wake each side
                    const strokeFrame = Math.floor(gameTime / 7) % 2
                    // #4943 — in the deep, the water does not carry you: the
                    // swim pose slides lower as the sink counts, a ring and
                    // cold bubbles marking the spot (the cavern's language,
                    // #4930, on the surface).
                    const deepSink = riverWater().deepWater
                    const sinkOff = deepSink
                        ? Math.round((player.sinkT / SINK_TICKS) * (WATER_Y - GROUND_Y)) : 0
                    // #4951 — at phone scale a pose that merely slides reads as
                    // a frozen frame. The sink keeps a struggle-bob (visual only:
                    // the physics sink count is untouched) so the pose moves
                    // every tick of the plunge, and the water is drawn closing
                    // OVER it — a dark mouth punched in the surface, a thick
                    // light ring, and 3px bubbles that still measure at 640×426.
                    // #4995 — amplitude sized to read at phone-portrait scale
                    // (canvas ~0.43): ±5 logical px ≈ ±2 CSS px there, and the
                    // flail stays under the sink rate's pull (5×0.35 < the
                    // 26px/60-tick descent plus the ring's steady advance).
                    const bob = deepSink && sinkOff > 0 ? Math.round(Math.sin(gameTime * 0.35) * 5) : 0
                    if (sinkOff > 0) {
                        ctx.fillStyle = 'rgba(16,42,62,0.5)'
                        ctx.beginPath()
                        ctx.ellipse(player.x, WATER_Y - 4 + sinkOff * 0.5, 14 + sinkOff, 5 + sinkOff * 0.4, 0, 0, Math.PI * 2)
                        ctx.fill()
                    }
                    drawSprite(ctx, `harry_swim_${strokeFrame}`, player.x - 12, WATER_Y - 32 + sinkOff + bob, 3, flip)
                    ctx.fillStyle = '#4A7CA8'
                    ctx.fillRect(player.x - 33, WATER_Y - 26 + sinkOff + bob, 12, 3)
                    ctx.fillRect(player.x + 21, WATER_Y - 26 + sinkOff + bob, 12, 3)
                    if (sinkOff > 0) {
                        ctx.strokeStyle = sinkOff > 13 ? '#C8E0F0' : '#9FC4DC'
                        ctx.lineWidth = 3
                        ctx.beginPath()
                        ctx.ellipse(player.x, WATER_Y - 4 + sinkOff * 0.5, 17 + sinkOff, 5 + sinkOff * 0.5, 0, 0, Math.PI * 2)
                        ctx.stroke()
                        ctx.lineWidth = 1
                        ctx.fillStyle = '#C8E0F0'
                        for (let b = 0; b < 4; b++) {
                            const bt = (gameTime + b * 13) % 26
                            ctx.fillRect(player.x - 12 + b * 8, WATER_Y - 4 - bt + sinkOff * 0.5, 3, 3)
                        }
                    }
                } else if (player.state === 'ride') {
                    // #4951 — weight: when the mount took the boarding, its back
                    // submitted into the eased squash; the rider dips with it.
                    const sq = player.rideOn && player.rideOn.squash > 0 ? player.rideOn.squash / 10 : 0
                    const dip = Math.round(3 * sq * sq)
                    drawSprite(ctx, 'harry_ride', player.x - 12, player.y - 42 + dip, 3, false)
                } else if (player.state === 'spin') {
                    // #4985 — the spin-out: the late grip whip. Harry tumbles
                    // end over end — the jump pose rotating about his middle,
                    // ~2.5 turns across the fall (0.45 rad/tick).
                    ctx.save()
                    ctx.translate(player.x, player.y - 30)
                    ctx.rotate(player.spinT * 0.45)
                    drawSprite(ctx, 'harry_jump', -12, -30, 3, false)
                    ctx.restore()
                } else if (player.state === 'stun') {
                    // #4985 — dizzy: a slow wobble on the feet and three
                    // sparks in orbit above the head until the count runs out.
                    const wob = Math.sin(gameTime * 0.45) * 3
                    drawSprite(ctx, 'harry_idle', player.x - 12 + wob, player.y - 60, 3, false)
                    ctx.fillStyle = '#F8D820'
                    for (let i = 0; i < 3; i++) {
                        const a = gameTime * 0.22 + i * (Math.PI * 2 / 3)
                        ctx.fillRect(player.x + Math.cos(a) * 15 - 2, player.y - 68 + Math.sin(a) * 5 - 2, 4, 4)
                    }
                } else {
                    drawSprite(ctx, pSprite, player.x - 12, player.y - 60, 3, flip)
                }
                if (player.state === 'jump' && player.paddleT > 0) {
                    // #4927 — paddle-off strokes trailing the hop off a back
                    const k = player.paddleT / 16
                    ctx.strokeStyle = '#4A7CA8'
                    ctx.lineWidth = 2
                    ctx.beginPath()
                    ctx.arc(player.x - 18, player.y - 34, 8 + (1 - k) * 6, Math.PI * 0.6, Math.PI * 1.5)
                    ctx.stroke()
                    ctx.beginPath()
                    ctx.arc(player.x + 18, player.y - 34, 8 + (1 - k) * 6, Math.PI * 1.5, Math.PI * 0.4, true)
                    ctx.stroke()
                }
            }

            // #4964 — the floating deductions: rise and fade where the loss
            // happened, in the same red the readout flashes. #4995 — a border
            // crossing's bonus floats up in the escape green instead, so a pay
            // never reads as another bite.
            if (scorePops.length) {
                ctx.font = '16px monospace'
                ctx.textAlign = 'center'
                scorePops.forEach(p => {
                    const age = 45 - p.t
                    ctx.globalAlpha = Math.max(0, Math.min(1, p.t / 30))
                    ctx.fillStyle = p.good ? '#74B474' : '#E05030'
                    ctx.fillText(p.text, p.x, p.y - 10 - age * 0.7)
                })
                ctx.globalAlpha = 1
            }

            // --- UI ---
            // Top Bar
            ctx.fillStyle = '#000000' // Black Bar
            ctx.fillRect(0, 0, SCREEN_WIDTH, 50)

            // #4964 — the score flashes the timer's urgent red when a drain
            // pulls it (same language the clock uses under 1:00), then settles
            // back to Atari white.
            ctx.fillStyle = scoreFlash > 0 && Math.floor(scoreFlash / 4) % 2 === 0 ? '#E05030' : '#ECECEC' // Atari white ($0E)
            ctx.font = '24px monospace'
            ctx.textAlign = 'left'
            ctx.fillText(`${score.toString().padStart(6, '0')}`, 40, 35)
            ctx.textAlign = 'center'
            // Timer — MM:SS countdown; under 1:00 the clock goes red so it bites
            const mins = Math.floor(timeLeft / 60)
            const secs = timeLeft % 60
            const urgent = timeLeft <= 60
            ctx.fillStyle = urgent ? '#E05030' : '#ECECEC'
            ctx.font = '20px monospace'
            ctx.fillText(`${mins}:${secs.toString().padStart(2, '0')}`, SCREEN_WIDTH / 2, 30)

            // Treasure counter — tiers the color by the count (the issue asks for it):
            // <10 yellow, 10–31 amber, all 32 green.
            const treasureCount = collectedTreasures.size
            ctx.fillStyle = treasureCount >= TOTAL_TREASURES ? '#74B474' : treasureCount >= 10 ? '#FFB300' : '#FCFC68'
            ctx.font = '12px monospace'
            ctx.fillText(`${treasureCount}/${TOTAL_TREASURES}`, SCREEN_WIDTH / 2, 45)
            // Room number (subtle)
            ctx.fillStyle = '#404040'
            ctx.font = '10px monospace'
            ctx.textAlign = 'left'
            ctx.fillText(`R${currentScreen}`, 6, 12)

            // Lives — small Harry head icons
            ctx.textAlign = 'right'
            for (let li = 0; li < lives; li++) {
                drawSprite(ctx, 'harry_head', SCREEN_WIDTH - 100 + li * 28, 10, 2)
            }

            // #4995 — the per-screen fuse: a slim bar under the lives that
            // burns down through the screen's 30 seconds. White while there is
            // time to spare, amber as it bites, red at the last second — the
            // same language the clock uses. Crossing the border pays what is
            // left, so the bar is the stake made visible. Off over a finished
            // run.
            if (!gameOver) {
                const fuseLeft = Math.max(0, SCREEN_FUSE_TICKS - screenTicks)
                const fuseRatio = fuseLeft / SCREEN_FUSE_TICKS
                ctx.fillStyle = '#282828' // dark track
                ctx.fillRect(SCREEN_WIDTH - 100, 42, 84, 5)
                ctx.fillStyle = fuseRatio > 0.5 ? '#ECECEC' : fuseRatio > 0.25 ? '#FFB300' : '#E05030'
                ctx.fillRect(SCREEN_WIDTH - 100, 42, Math.round(84 * fuseRatio), 5)
            }

            // #4964 item 2 — the first-screen goal card. A playtester reached
            // screen 3 without ever naming what ends a run: grab treasure, climb
            // the way out. The card lives six seconds of the first screen, off
            // in attract, and never over a finished run — a named goal, not a
            // tutorial wall.
            if (!isAttractMode && !gameOver && goalCardT < GOAL_CARD_TICKS && currentScreen === 0) {
                // #5487 — the goal speaks in the scene's own sign language: shadowed
                // yellow 14px monospace over the $A4 sky band, no translucent panel.
                // The toast slab was the one modern-overlay element on screen; the
                // game's own text (WAY OUT, TUNNEL W/E) is a one-pixel dark backing
                // under #FCFC68 — same family, same shadow offsets as drawTunnelName.
                const goalText = 'GRAB TREASURE, CLIMB THE WAY OUT TO END THE RUN'
                const gx = SCREEN_WIDTH / 2
                const gy = 256 // inside the $A4 body band (218–284)
                ctx.font = '14px monospace'
                ctx.textAlign = 'center'
                ctx.fillStyle = '#000000'
                ctx.fillText(goalText, gx + 1, gy)
                ctx.fillText(goalText, gx - 1, gy)
                ctx.fillText(goalText, gx, gy + 1)
                ctx.fillStyle = '#FCFC68'
                ctx.fillText(goalText, gx, gy)
                ctx.textAlign = 'left'
            }

            if (gameOver) {
                // #5487 — solid, not translucent: an era title card, same family as
                // the goal sign. A 2600 had no alpha blend; the band is the card.
                ctx.fillStyle = '#000000'
                ctx.fillRect(0, SCREEN_HEIGHT / 2 - 80, SCREEN_WIDTH, 160)
                ctx.textAlign = 'center'
                const bonusLine = escaped && escapeBonus > 0
                ctx.font = 'bold 36px monospace'
                if (escaped) {
                    ctx.fillStyle = '#74B474' // Atari $C8 yellow-green — the way out
                    // #4936 — the door is named: the quick-climb's way out reads
                    // as the deep way, the canopy ladder stays the plain ESCAPED!.
                    ctx.fillText(escapeBonus >= 20000 ? 'ESCAPED! ALL TREASURE!'
                        : escapeRoute === 'cavern' ? 'ESCAPED! THE DEEP WAY' : 'ESCAPED!',
                        SCREEN_WIDTH / 2, SCREEN_HEIGHT / 2 - 34)
                } else {
                    ctx.fillStyle = '#9C2020'
                    ctx.fillText("GAME OVER", SCREEN_WIDTH / 2, SCREEN_HEIGHT / 2 - 34)
                }
                if (bonusLine) {
                    ctx.fillStyle = '#FCFC68'
                    ctx.font = 'bold 20px monospace'
                    ctx.fillText(`BONUS +${escapeBonus}`, SCREEN_WIDTH / 2, SCREEN_HEIGHT / 2 - 2)
                }
                ctx.fillStyle = '#FCFC68'
                ctx.font = '18px monospace'
                ctx.fillText(`SCORE: ${score.toString().padStart(6, '0')}`, SCREEN_WIDTH / 2, SCREEN_HEIGHT / 2 + (bonusLine ? 26 : 10))
                ctx.fillStyle = '#6C9850'
                ctx.font = '14px monospace'
                ctx.fillText(`TREASURES: ${collectedTreasures.size} / ${TOTAL_TREASURES}`, SCREEN_WIDTH / 2, SCREEN_HEIGHT / 2 + (bonusLine ? 50 : 35))
                if (Math.floor(gameTime / 30) % 2 === 0) {
                    ctx.fillStyle = '#ECECEC'
                    ctx.font = '14px monospace'
                    ctx.fillText("PRESS ANY KEY TO RESTART", SCREEN_WIDTH / 2, SCREEN_HEIGHT / 2 + 65)
                }
            }

            if (isAttractMode) {
                attractTick++
                ctx.fillStyle = DIM
                ctx.fillRect(0, 0, SCREEN_WIDTH, SCREEN_HEIGHT)
                ctx.textAlign = 'center'
                for (const l of attractFrame(attractTick, SCREEN_WIDTH, SCREEN_HEIGHT)) {
                    ctx.font = `${l.size}px monospace`
                    // Dark outline behind each line -- the faces sit on mid-value
                    // bands (sky/canopy/olive strip) where bare glyphs blur.
                    ctx.fillStyle = 'rgba(0,0,0,0.85)'
                    for (const [ox, oy] of [[-2, -2], [2, -2], [-2, 2], [2, 2], [0, 2]]) {
                        ctx.fillText(l.text, l.x + ox, l.y + oy)
                    }
                    ctx.fillStyle = l.col
                    ctx.fillText(l.text, l.x, l.y)
                }
                ctx.textAlign = 'start'
            }

            // #5230 — the walk-through dip darkens the whole frame (HUD included)
            // for a beat after a tunnel crossing. Virtual coords: the translate/
            // scale and clip are already applied; the letterbox is pre-filled black.
            if (tunnelDip > 0) {
                ctx.fillStyle = `rgba(0,0,0,${tunnelDipAlpha(tunnelDip)})`
                ctx.fillRect(0, 0, SCREEN_WIDTH, SCREEN_HEIGHT)
            }

            ctx.restore()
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
                if (!contractHoldsLoop()) update() // #377: the contract owns the clock while stepping
                accumulator -= FIXED_DT
            }
            draw()
            animationFrameId = requestAnimationFrame(loop)
        }
        init()

        // QA contract (#377): bots, replays and pitfallcheck drive the jungle
        // the same way every other title does. reset ignores the seed — the
        // jungle is fixed by design (authentic LFSR, zero Math.random; see the
        // #1473 note below) — and puts the shell in play by leaving attract.
        // #4894 contract hash — FNV-1a over the sim's canonical fingerprint.
        // The jungle is deterministic by design (#1473 note below: zero
        // Math.random), so equal states hash equal and a nudged world reads
        // different — the spine's standard proof of "state actually moved".
        const fnv = (str) => {
            let h = 0x811c9dc5
            for (let i = 0; i < str.length; i++) {
                h ^= str.charCodeAt(i)
                h = Math.imul(h, 0x01000193) >>> 0
            }
            return h >>> 0
        }
        const simState = () => ({
            tick: gameTime,
            score: score,
            drainFlash: scoreFlash > 0 ? 1 : 0, // #4964 — the readout is flashing
            pops: scorePops.length, // #4964 — floating deductions on screen
            goalCard: !isAttractMode && !gameOver && goalCardT < GOAL_CARD_TICKS && currentScreen === 0, // #4964 — the first-screen goal card is up
            ladderHints: activeObjects.filter(o => o.hint).map(o => `${o.type}@${Math.round(o.x)}`), // #4964 — ladders showing the near-miss light
            done: gameOver,
            seed: contractSeed,
            lives: lives,
            screen: currentScreen,
            treasures: collectedTreasures.size,
            escaped: escaped,
            bonus: escapeBonus,
            timeLeft: timeLeft,
            // #4995 — the per-screen fuse: seconds left on THIS screen's 30s
            // countdown, and the bonus the last border crossing paid (0 when a
            // crossing paid nothing). Gates audit the pay law off these.
            fuseSecs: Math.max(0, Math.floor((SCREEN_FUSE_TICKS - screenTicks) / 60)),
            // #5035 — the trip ramp: borders crossed, trips completed, and the
            // pace level the jungle runs at right now (0–4).
            crossings, trip, pace: paceLevel(),
            crossBonus: crossBonus,
            room: roomType,
            x: Math.round(player.x),
            y: Math.round(player.y),
            pstate: player.state,
            swimming: player.state === 'swim',
            riding: player.state === 'ride',
            crocPhases: activeObjects.filter(o => o.type === 'croc').map(o => o.mouthTimer),
            crocXs: activeObjects.filter(o => o.type === 'croc').map(o => o.x),
            // #5107 — the fixed-scene retry law: current vs stamped spawns for
            // the objects the landing restores besides the gang.
            logXs: activeObjects.filter(o => o.type === 'log').map(o => o.x),
            logSpawnXs: activeObjects.filter(o => o.type === 'log').map(o => o.spawnX),
            logRoll: activeObjects.filter(o => o.type === 'log').map(o => (o.rolling ? 1 : 0)),
            scorpXs: activeObjects.filter(o => o.type === 'scorpion').map(o => o.x),
            scorpSpawnXs: activeObjects.filter(o => o.type === 'scorpion').map(o => o.spawnX),
            // #5818 — the facing: +1 right, −1 left — the ROM's reflectScorpion
            // on the wire, so gates can pin the chase law (face tracks Harry,
            // freezes on arrival) off state instead of diffing x-plateaus.
            scorpFaces: activeObjects.filter(o => o.type === 'scorpion').map(o => o.face),
            // #5198 — this screen's shaft(s), so gates audit the placement law
            // (presence, bans, determinism) instead of re-deriving the hash.
            shaftXs: activeObjects.filter(o => o.type === 'shaft').map(o => o.x),
            // #5194 — the cave ladders too, so gates can see which pocket the
            // ladder stands in without re-deriving the room.
            ladderXs: activeObjects.filter(o => o.type === 'ladder').map(o => o.x),
            // #5194 — the wall side, so gates audit the pocket-shaft placement
            // law (the shaft rises in the pocket WITHOUT the ladder) off wire
            // data instead of re-rolling the LFSR.
            wallSide: hasUndergroundWall ? undergroundWallSide : null,
            pitHoles: roomType === 'pit' ? holePattern : null, // #5194 — single/triple, for the pocket-shaft hole ban
            // #5213 — this screen's tunnel mouths, so gates audit the adjacency
            // law off wire data instead of re-rolling the LFSR blind.
            tunnelW: tunnelAt(currentScreen).west,
            tunnelE: tunnelAt(currentScreen).east,
            tunnelDip, // #5230 — frames left in the walk-through dip (0 = off)
            // #5230 item 6 — the cave token's x (null when this screen has no
            // gem or it is collected) and the run's gem count, so gates audit
            // the sparse law and the collection off wire data.
            caveTokenX: (() => { const o = activeObjects.find(o => o.type === 'cavetoken' && !o.collected); return o ? o.x : null })(),
            caveTokens: collectedCaveTokens.size,
            // #4927 — the gang's identity law and the river's weight cues, so
            // gates can audit variety, boarding squash and paddle-off.
            crocVariants: activeObjects.filter(o => o.type === 'croc').map(o => o.variant),
            crocScales: activeObjects.filter(o => o.type === 'croc').map(o => o.scale),
            crocSquash: activeObjects.filter(o => o.type === 'croc').map(o => o.squash | 0),
            paddling: player.paddleT > 0,
            // #4985 — the swing's live pendulum, read off the vine OBJECT (not
            // the player's grip), so gates can time both the jump that grabs
            // and the release that lets go against the law's phases.
            vineAngle: (() => { const o = activeObjects.find(o => o.type === 'vine'); return o ? o.angle : null })(),
            vineVAngle: (() => { const o = activeObjects.find(o => o.type === 'vine'); return o ? o.vAngle : null })(),
            // #4985 — the tar's swell, so a gate can stand under the vine in
            // the safe half of the cycle instead of dying mid-test.
            tarPhase: tarPitPhase,
            // #5052 — the honest-grab state: reach pose ticks + near-miss count
            reachT: player.reachT,
            reachFires: player.reachFires,
            // #5062 — the 2600's five cues + the death wail, counted since the
            // run began so gates can prove each named hazard/score speaks.
            cues: { ...cues },
            spinT: player.spinT, // #4985 — the tumble's rotation clock
            stunT: player.stunT, // #4985 — the dizziness count left
            // #4921 — this screen's river, so gates can test the layout law
            // instead of hardcoding the old uniform 200px pool. #4930 — in the
            // cavern the pool is the cave trench, and `route` says which ladder
            // the run escaped by.
            pool: roomType === 'croc_pit'
                ? { left: river.left, right: river.right, width: river.width, deep: river.deep }
                : (caverMode() ? { left: CAVE_POOL.left, right: CAVE_POOL.right, width: CAVE_POOL.right - CAVE_POOL.left, deep: false } : null),
            sinkT: player.sinkT, // #4943 — the deep's count, so gates can watch the sink
            cavern: caverMode(),
            route: escaped ? escapeRoute : null,
            // #4995 — this screen's cave shelves, and the riser Harry is on, so
            // gates can audit the geometry law and the climb without walking.
            ledges: caveLedgesArr.map(l => ({ x: l.x, w: l.w, y: l.y, tier: l.tier, riser: l.riser })),
            riser: player.climbRiser ? { x: player.climbRiser.x, topY: player.climbRiser.topY, botY: player.climbRiser.botY } : null,
            hash: fnv([gameTime, score, lives, currentScreen, contractSeed, collectedTreasures.size,
                collectedCaveTokens.size, // #5230 — the gems ride determinism too
                escaped ? 1 : 0, timeLeft, roomType, Math.round(player.x), Math.round(player.y),
                player.state, gameOver ? 1 : 0, crossings, trip // #5035 — the ramp rides determinism too
            ].join('|')),
        })
        exposeGame({
            id: 'pitfall',
            buttons: ['up', 'down', 'left', 'right', 'a'],
            reset: (seed) => {
                isAttractMode = false
                restartRun((seed >>> 0) % 255)
            },
            tick: (pad) => {
                keys.ArrowUp = !!pad.up
                keys.ArrowDown = !!pad.down
                keys.ArrowLeft = !!pad.left
                keys.ArrowRight = !!pad.right
                keys.Space = !!pad.a
                update()
            },
            state: simState,
            canvas: () => canvas,
        })

        // DEV-only test hooks: pin the treasure count without walking every
        // treasure screen (the bonus tiers are a law about the COUNT, and the
        // walk to N treasures is a different test). Screens marked here are the
        // real treasure screens of the fixed LFSR, so "all 32" means 32.
        if (import.meta.env.DEV) {
            window.__pitfallTest = {
                state: simState,
                collect: (n) => {
                    for (let i = 1; i < 255 && collectedTreasures.size < n; i++) {
                        if (((getRoomByte(i) >> 3) & 0x07) === 5) collectedTreasures.add(i)
                    }
                    return collectedTreasures.size
                },
                // DEV-only: pin the clock for the urgency-tint gate (render-only).
                warpTime: (t) => { timeLeft = t; return timeLeft },
                // DEV-only: pull the drain lever — gates test the feedback a
                // drain makes (flash + floating deduction), not the hazard
                // navigation that causes it.
                drain: (n) => {
                    drainScore(n, player.x, player.y - 40)
                    return { score, flash: scoreFlash, pops: scorePops.length }
                },
                // DEV-only: stand Harry at the left edge of screen n (the river
                // gates test the crossing law, not screens 1–2 platforming).
                warpScreen: (n) => {
                    loadScreen(n)
                    player.x = 50; player.y = GROUND_Y
                    player.vx = 0; player.vy = 0
                    player.onGround = true; player.state = 'idle'
                    player.vine = null; player.rideOn = null
                    return currentScreen
                },
                // DEV-only: stand Harry on the east bank of the Alligator
                // Cavern (#4930) — gates test the cavern's own laws directly;
                // the route's existence is pinned separately from the LFSR.
                enterCavern: () => {
                    loadScreen(0)
                    player.x = CAVE_POOL.right + 60
                    player.y = UNDERGROUND_Y
                    player.vx = 0; player.vy = 0
                    player.onGround = true; player.state = 'idle'
                    player.vine = null; player.rideOn = null
                    player.onLadder = false
                    return { cavern: caverMode(), screen: currentScreen }
                },
                // DEV-only: stand Harry at an absolute x on the surface floor
                // (#4964 hint-zone gates: the ladder-grab distance law is the
                // thing under test, not the walk that gets there). The optional
                // y stands him on the cavern floor instead, where the
                // quick-climb's own reach law lives.
                warpTo: (x, y) => {
                    player.x = x
                    player.y = y === undefined ? GROUND_Y : y
                    player.vx = 0; player.vy = 0
                    player.onGround = true; player.state = 'idle'
                    player.onLadder = false
                    player.climbRiser = null // #4995 — a warp never leaves Harry mid-climb
                    player.climbOn = null // #5194 — nor mid-a-ladder
                    return { x: player.x, y: player.y }
                },
                // DEV-only: pin a croc's phase for the river gates (#4915) — the
                // crossing law itself stays LFSR-clock deterministic.
                setCrocPhase: (i, t) => {
                    const c = activeObjects.filter(o => o.type === 'croc')[i]
                    if (!c) return -1
                    c.mouthTimer = t
                    c.sinking = t >= CROC_SINKING && t < CROC_SUNK
                    c.submerged = t >= CROC_SUNK
                    return c.mouthTimer
                },
                // DEV-only: judge position x with the very river.js verdict the
                // swim/air blocks run (#4921 mercy-law gate).
                mercyProbe: (x) => {
                    const v = pickMount(activeObjects.filter(o => o.type === 'croc'), x)
                    return { mountX: v.mount ? v.mount.x : null, fatal: v.fatal }
                },
            }
        }

        // #1473: production-safe feedback state, every build. The jungle is fixed
        // by design — screen layout, screen cycle (fixed-seed LFSR) and treasure
        // placement contain zero Math.random — so there is no per-run seed to
        // report: this carries {tick,score,done,lives} for filed reports.
        exposeFeedbackState(() => ({ tick: gameTime, score: score, done: gameOver, lives: lives }))

        return () => {
            unexposeGame()
            delete window.__pitfallTest
            unexposeFeedbackState()
            window.removeEventListener('keydown', handleKeyDown)
            window.removeEventListener('keyup', handleKeyUp)
            window.removeEventListener('resize', resize)
            cancelAnimationFrame(animationFrameId)
        }
    }, [])

    return (
        <div className="fixed inset-0 bg-black flex items-center justify-center p-4">
            <div ref={containerRef} className="relative w-full max-w-[600px] aspect-[4/3] border-2 border-neutral-800 rounded-lg overflow-hidden shadow-2xl shadow-neutral-900 bg-black">
                <canvas ref={canvasRef} className="block w-full h-full bg-black" />
                {paused && <PauseOverlay game={GAMES.find(g => g.label === 'PITFALL')} onResume={handleResume} />}
            </div>
            <VirtualControls />
        </div>
    )
}

export default PitfallGame
