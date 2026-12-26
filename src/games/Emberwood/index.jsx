// EMBERWOOD — an original HD-2D action-adventure (issue #738).
// Pixel heroes in a lit 3D diorama: one overworld + town + shop, two item-gated
// dungeons, six monster species, two bosses. MODERN bar (docs/ART.md).
// Engine notes: ./README.md

import React, { useEffect, useRef, useState } from 'react'
import VirtualControls from '../../components/VirtualControls'
import { vpadSize } from '../../components/vpadSize'
import PauseOverlay from '../../components/PauseOverlay'
import { GAMES } from '../../config/games'
import { exposeGame, unexposeGame, contractHoldsLoop, exposeFeedbackState, unexposeFeedbackState, seedFromQuery } from '../../utils/gameContract'
import { mountDbg, unmountDbg } from '../../utils/DebugKit'
import { audioController } from '../../utils/AudioController'
import { currentPad } from '../../utils/onePad'
import { createSim, stepSim, simState, spawnRoom, saveState, loadState, RISE_AFTER, tradeNpc } from './sim.js'
import { padToInput as padToInputShared } from './input.js'
import { createRenderer } from './render.js'
import { makeTextures, battleHeat, musicStepFor, musicBedFor, drawPauseMap } from './art.js'
import { proveGame } from './solver.js'
import { attractBot, watchSnapshot, watchRestore } from './bot.js'
import WatchButton, { WatchToast, AttractWatchButton } from '../../components/WatchButton'
import { isWatchKey, isTakeoverKey, WATCH_HELP, playWatchStart, playWatchStop, watchSfxLog } from '../../utils/watch'
import { SCREENS, SHOP, SECRET_SHOP } from './world.js'

const FIXED_DT = 1000 / 60
const W = 480
const H_LAND = 288
const H_PORT = 360

// #10396 — stable prop identities for the pad's action buttons. Inline object
// literals here got a fresh identity on every HUD re-render (~8x/s), which
// rebuilt VirtualControls' syncHeld -> releaseAll chain on every render; the
// module constants keep the pad's callbacks (and its listener effect) stable
// across renders. The shell-side fix (clearHeld moved to unmount-only) is the
// load-bearing half; this is the hygiene that stops the churn feeding it.
const ACT_SECOND = { label: 'BOMB', code: 'KeyX' }
const ACT_THIRD = { label: 'POTION', code: 'KeyC' }

const SAVE_KEY = 'emberwood.save.v1'
const readSave = () => { try { return JSON.parse(localStorage.getItem(SAVE_KEY)) || null } catch { return null } }
const writeSave = (d) => { try { localStorage.setItem(SAVE_KEY, JSON.stringify(d)) } catch { /* private mode */ } }
// #10339 scout round 22: a tap on a card that names a key fires that key the
// way the pad's holder bridge does — keydown now, keyup a beat later so the
// fixed step sees a hold, never a zero-millisecond click (round-20 law). The
// beat is 450 ms, not a tap-length 120: the death card's revive reads the
// aPressed EDGE, and on a software-GL phone page a 120 ms pair can land
// entirely between two rAF frames — zero held frames, no edge, no rise.
const cardTap = (code) => {
    window.dispatchEvent(new KeyboardEvent('keydown', { code, key: code, bubbles: true }))
    setTimeout(() => window.dispatchEvent(new KeyboardEvent('keyup', { code, key: code, bubbles: true })), 450)
}
const clearSave = () => { try { localStorage.removeItem(SAVE_KEY) } catch { /* private mode */ } }

// #829: full quality renders at device resolution and the canvas is shown 1:1
// (no CSS upscale); lite keeps the pixelated 480-wide CI buffer.
const IS_LITE = typeof window !== 'undefined' && new URLSearchParams(window.location.search).has('lite')

// #11214 — the pad-ground fit is a phone law: a desktop's keyboard hides the pad
// on its first key (#290), so a desktop canvas never gives the thumbs their band.
const IS_TOUCH = typeof window !== 'undefined' && (navigator.maxTouchPoints || 0) > 0

// #959: portrait is full-bleed — the canvas fills the viewport and render.js
// widens viewH so the ortho window keeps 280 units of world width (the east/west
// columns never crop); the extra height reads as the diorama's dark ground.
const readOrient = () => (typeof window !== 'undefined' && window.innerHeight > window.innerWidth ? 'port' : 'land')

const fxSound = (e) => {
    const ac = audioController
    try {
        switch (e.k) {
            case 'ready': ac.playTone(1500, 0.02, 'square', 0.018); break // #3148 the grip answers the A-tap; the swing lands on release
            case 'sword': ac.playTone(560, 0.06, 'square', 0.05); ac.playFilteredNoise(0.05, 0.04, 1600); break
            case 'hit': ac.playNoise(0.08, 0.09); ac.duckMusic(0.5, 0.25); break
            case 'die': ac.playSweep(320, 90, 0.28, 'sawtooth', 0.08); if (e.boss) ac.duckMusic(0.3, 0.8); break
            case 'cut': ac.playNoise(0.05, 0.05); break
            case 'boom': ac.playSweep(160, 40, 0.4, 'sawtooth', 0.12); ac.playNoise(0.3, 0.1); ac.duckMusic(0.35, 0.5); break
            case 'crack': ac.playNoise(0.25, 0.12); break
            case 'coin': ac.playTone(880, 0.05, 'square', 0.05); ac.playTone(1320, 0.07, 'square', 0.05, 0.05); break
            case 'heart': ac.playTone(660, 0.08, 'square', 0.06); ac.playTone(990, 0.12, 'square', 0.06, 0.07); break
            case 'key': ac.playTone(740, 0.06, 'triangle', 0.06); ac.playTone(1110, 0.1, 'triangle', 0.06, 0.06); break
            case 'unlock': ac.playTone(440, 0.05, 'square', 0.05); ac.playTone(660, 0.09, 'square', 0.05, 0.05); break
            case 'switch': ac.playTone(300, 0.08, 'square', 0.07); ac.playTone(220, 0.12, 'square', 0.05, 0.08); break
            case 'shoot': ac.playTone(700, 0.05, 'triangle', 0.05); break
            case 'spit': ac.playTone(240, 0.06, 'sawtooth', 0.04); break
            case 'hurt': ac.playSweep(220, 110, 0.18, 'sawtooth', 0.09); ac.duckMusic(0.3, 0.5); break
            case 'heroDeath': ac.playSweep(300, 50, 0.7, 'sawtooth', 0.1); ac.duckMusic(0.15, 1.2); break
            case 'revive': ac.playSweep(200, 620, 0.35, 'triangle', 0.07); break
            case 'clank': ac.playTone(1200, 0.04, 'square', 0.05); break
            case 'stagger': ac.playSweep(400, 60, 0.5, 'sawtooth', 0.12); ac.duckMusic(0.25, 0.7); break
            case 'pop': ac.playTone(500, 0.05, 'triangle', 0.05); break
            case 'grunt': ac.playSweep(150, 85, 0.2, 'sawtooth', 0.07); break
            case 'dust': ac.playFilteredNoise(0.05, 0.025, 420); break
            case 'split': ac.playTone(520, 0.05, 'square', 0.05); ac.playNoise(0.08, 0.06); break
            case 'read': ac.playTone(620, 0.05, 'triangle', 0.04); break
            case 'ui': ac.playTone(880, 0.04, 'square', 0.04); break
            case 'warp': ac.playSweep(300, 900, 0.25, 'sine', 0.06); break
            case 'grant': [660, 880, 1100, 1320].forEach((f, i) => ac.playTone(f, 0.1, 'square', 0.05, i * 0.09)); break
            case 'buy': ac.playTone(980, 0.06, 'square', 0.05); ac.playTone(1240, 0.08, 'square', 0.05, 0.06); break
            case 'potion': ac.playSweep(400, 800, 0.2, 'sine', 0.06); break
            case 'gust': ac.playFilteredNoise(0.28, 0.09, 900); ac.playSweep(300, 700, 0.22, 'sine', 0.04); break
            // #1063 the wind-up reads louder: a low rising swell plus a breath of
            // wind — the sustained charge layer in the loop carries it home.
            case 'galecharge': ac.playSweep(160, 640, 0.3, 'triangle', 0.06); ac.playFilteredNoise(0.3, 0.045, 900); break
            case 'seal': ac.playTone(340, 0.08, 'square', 0.05); ac.playNoise(0.12, 0.06); break
            case 'spore': ac.playFilteredNoise(0.16, 0.05, 600); break
            case 'mantle': ac.playSweep(200, 60, 0.3, 'square', 0.09); ac.playNoise(0.2, 0.09); ac.duckMusic(0.4, 0.4); break
            case 'roar': ac.playSweep(140, 50, 0.5, 'sawtooth', 0.11); ac.duckMusic(0.25, 0.8); break
            // #1500 first-time player pass: these sim moments were silent — the bomb's
            // signature B tap, chest openings, the bow draw, crate pushes and the heavy
            // impact thunk all fired with no cue. A newcomer reads silence as "nothing
            // happened"; every action must be felt.
            case 'placebomb': ac.playTone(130, 0.05, 'sine', 0.07); ac.playTone(2100, 0.015, 'square', 0.02, 0.04); break
            case 'chest': ac.playSweep(190, 330, 0.18, 'triangle', 0.05); ac.playNoise(0.09, 0.04); break
            case 'draw': ac.playSweep(230, 400, 0.12, 'triangle', 0.035); break
            case 'push': ac.playFilteredNoise(0.14, 0.05, 320); break
            case 'thunk': ac.playTone(95, 0.11, 'sine', 0.1); break
        }
    } catch { /* audio locked */ }
}

const HeartIcon = ({ full }) => (
    <svg width="18" height="16" viewBox="0 0 10 9" style={{ imageRendering: 'pixelated' }}>
        <g fill={full ? '#e8384a' : '#3a2230'}>
            <rect x="1" y="1" width="3" height="2" /><rect x="6" y="1" width="3" height="2" />
            <rect x="0" y="2" width="10" height="3" /><rect x="1" y="5" width="8" height="2" />
            <rect x="3" y="7" width="4" height="1" /><rect x="4" y="8" width="2" height="1" />
        </g>
    </svg>
)

const EMBERWOOD_HELP = GAMES.find(g => g.label === 'EMBERWOOD')

export default function Emberwood() {
    const canvasRef = useRef(null)
    const shellRef = useRef(null)
    const [screen, setScreen] = useState('attract')
    const screenRef = useRef('attract')
    const [paused, setPaused] = useState(false)
    const pausedRef = useRef(false)
    const holdRef = useRef(false) // #7760: a gate can freeze the sim clock (the loop still draws)
    const [watching, setWatching] = useState(false) // #1624 WATCH: the prover walks the vale
    const watchingRef = useRef(false)
    const watchSnapRef = useRef(null)
    const [hud, setHud] = useState({ hp: 3, max: 3, embers: 0, items: {}, msg: null, shop: false, sel: 0, death: false, win: false, room: '', screen: 'ow-00' })
    const [attractLine, setAttractLine] = useState(0)
    const [hasSave, setHasSave] = useState(() => !!readSave())
    const [orient, setOrient] = useState(readOrient)
    // #11214 — the live viewport the pad-ground fit measures from (the pad's own
    // law is pure in it, #735).
    const [vp, setVp] = useState(() => ({ w: window.innerWidth, h: window.innerHeight }))
    const rendRef = useRef(null)
    useEffect(() => {
        const onR = () => { setOrient(readOrient()); setVp({ w: window.innerWidth, h: window.innerHeight }) }
        window.addEventListener('resize', onR)
        window.addEventListener('orientationchange', onR)
        return () => {
            window.removeEventListener('resize', onR)
            window.removeEventListener('orientationchange', onR)
        }
    }, [])
    const H = orient === 'port' ? H_PORT : H_LAND

    useEffect(() => {
        const canvas = canvasRef.current
        const lite = IS_LITE
        const sim = createSim(11)
        const rend = createRenderer(canvas, { lite, width: W, height: H })
        rendRef.current = rend
        rend.resize()
        const onWinResize = () => rend.resize()
        window.addEventListener('resize', onWinResize)
        rend.loadTex(makeTextures())
        rend.buildScreen('ow-11', sim.flags, sim.cut)
        rend.attachShelf()

        const keys = new Set()
        let prevA = false, prevB = false, prevUp = false, prevDn = false
        const readPad = () => {
            // #9774 — one pad per tick: a declared `method` moves the pad's verbs
            // onto the onePad holder (VirtualControls toHolder law), so the tick
            // ORs the holder in beside the keys Set. Keyboard and pad ride the
            // same read; a scripted __game.step still bypasses both.
            const op = currentPad('stick')
            const lx = ((keys.has('ArrowRight') || keys.has('KeyD')) || op.right ? 1 : 0) - ((keys.has('ArrowLeft') || keys.has('KeyA')) || op.left ? 1 : 0)
            const ly = ((keys.has('ArrowDown') || keys.has('KeyS')) || op.down ? 1 : 0) - ((keys.has('ArrowUp') || keys.has('KeyW')) || op.up ? 1 : 0)
            const a = keys.has('Space') || keys.has('KeyZ') || op.a
            const b = keys.has('KeyX') || op.b
            const up = (keys.has('ArrowUp') || keys.has('KeyW')) || op.up
            const dn = (keys.has('ArrowDown') || keys.has('KeyS')) || op.down
            const inp = {
                lx, ly,
                aHeld: a, aPressed: a && !prevA, aReleased: !a && prevA,
                bPressed: b && !prevB, bHeld: b, bReleased: !b && prevB,
                cPressed: keys.has('KeyC') && !keys.has('_c'),
                upPressed: up && !prevUp, downPressed: dn && !prevDn,
                startPressed: keys.has('Enter') && !keys.has('_e'),
            }
            keys.add('_c'); keys.add('_e')
            if (!keys.has('KeyC')) keys.delete('_c')
            if (!keys.has('Enter')) keys.delete('_e')
            prevA = a; prevB = b; prevUp = up; prevDn = dn
            return inp
        }
        const padToInput = padToInputShared // #2402 — the fold lives in input.js so the golden-trace harness replays the exact same decode
        const contractPrev = { a: false, b: false, b2: false, up: false, down: false }

        const setMode = (m) => { screenRef.current = m; setScreen(m) }

        const resetAttract = () => {
            const fresh = createSim((sim.seed + 7) >>> 0)
            Object.assign(sim, fresh)
            sim._winSeen = false
            rend.buildScreen(sim.screen, sim.flags, sim.cut)
        }

        let raf = 0
        let last = performance.now()
        let acc = 0
        let hudTick = 0
        let musicStepT = 0
        let lastSaveScreen = null
        let lastSaveTick = 0
        const fxCounts = {}

        const autosave = () => {
            if (screenRef.current !== 'play' || sim.death || sim.win) return
            const moved = sim.screen !== lastSaveScreen
            const boss = sim.flags.boss1 || sim.flags.boss2
            if (moved || boss || sim.tick - lastSaveTick > 900) {
                lastSaveScreen = sim.screen
                lastSaveTick = sim.tick
                writeSave(saveState(sim))
                setHasSave(true)
            }
        }

        const loop = (now) => {
            raf = requestAnimationFrame(loop)
            let dt = now - last
            last = now
            if (dt > 250) dt = 250
            acc += dt
            const sc = screenRef.current
            let steps = 0
            while (acc >= FIXED_DT && steps < 8) {
                acc -= FIXED_DT
                steps++
                if (pausedRef.current || contractHoldsLoop() || holdRef.current) break
                if (sc === 'attract') {
                    if (sim.win || sim.death) resetAttract()
                    stepSim(sim, attractBot(sim))
                } else if (sc === 'play') {
                    if (watchingRef.current) {
                        // #1624 WATCH: the prover walks the route; any input is handled
                        // by the normal key listeners below and takes the reins back.
                        if (sim.win || sim.death) stopWatch()
                        else stepSim(sim, attractBot(sim))
                    } else {
                        stepSim(sim, readPad())
                    }
                }
            }
            if (contractHoldsLoop() || holdRef.current) acc = 0
            autosave()

            const fx = sim.fx.splice(0, sim.fx.length)
            if (sc !== 'pause') fx.forEach(fxSound)
            fx.forEach(e => { fxCounts[e.k] = (fxCounts[e.k] || 0) + 1 })
            if (sc !== 'pause') rend.onFx(fx)
            // #1063 the gust's charge layer: while the charm holds, a wind breath
            // ticks on the sim clock (tick%6, not wall clock) and swells with the
            // hold — release and it is gone with the cast.
            if (sc === 'play' && !pausedRef.current && sim.galing && sim.tick % 6 === 0) {
                const p = Math.min(1, (sim.bHoldT - 12) / 24)
                try { audioController.playFilteredNoise(0.1, 0.02 + p * 0.05, 420 + p * 900) } catch { /* audio locked */ }
            }
            // #8054 item 3 the bow draw's hold: the string tension ticks on the sim
            // clock and rises with the pull — release and it is gone with the arrow.
            // Mirrors the gale charge layer (#1063): the hold itself must be felt,
            // not only the loose. Stops on death (the sim leaves `drawing` set when
            // the hero falls mid-draw) and on a room change (enterScreen resets it).
            if (sc === 'play' && !pausedRef.current && sim.drawing && !sim.death && sim.tick % 5 === 0) {
                const p = Math.min(1, (sim.holdT - 12) / 24)
                try { audioController.playTone(200 + p * 320, 0.05, 'triangle', 0.016 + p * 0.02) } catch { /* audio locked */ }
            }
            rend.sync(sim, now / 1000)
            rend.setFocus(sim.hero.x, sim.hero.y)
            rend.draw()

            if (now - hudTick > 120) {
                hudTick = now
                // #10576 scout round 26: the hint asks the press's OWN predicate
                // (tradeNpc — the facing-tile shop npc, requires-gated), so it
                // never promises a trade the A press answers with a slash clank.
                // #994's live track still holds: npcNear reads the keeper's live
                // x/y, and the keeper halts inside NPC_HALT before the old band.
                const shopNpc = tradeNpc(sim)
                // #1063 the room's unsealed spore vents count up at the HUD edge —
                // the King's mantle rule in one pulsing amber line.
                const ventsOpen = (SCREENS[sim.screen]?.vents || []).filter(v => !sim.flags.ventsOff[v.id]).length
                setHud({
                    hp: sim.hero.hp, max: sim.hero.max, embers: sim.score,
                    items: { ...sim.items }, msg: sim.msgT > 0 ? sim.msg : null,
                    shop: sim.shop.open, sel: sim.shop.sel, shopId: sim.shop.id, death: sim.death, win: sim.win,
                    deathT: sim.deathT,
                    room: sim.roomName,
                    moving: sim.moving, // #11608: the pill ghosts while the hero walks
                    screen: sim.screen, // #9799: the pause card's journey map marks the hero's screen
                    ventsOpen,
                    winKind: sim.flags.dawnheart ? 'dawn' : 'ember',
                    nearShop: !!shopNpc, nearColporter: shopNpc?.id === 'colporter',
                })
            }

            // Music (#781/#963/#1063): the vale sings above ground, the dungeons
            // drone below, and the act-two Ashfell ascent rides its own high,
            // sparse bed (musicBedFor keys off the ember-heart gate). The attract
            // screen runs the vale bed at low gain (SSX #791 precedent — the
            // AudioContext is locked before the first gesture anyway). Pause,
            // death and win stay silent. The grid lifts with combat heat through
            // setMusicStep: a hot room quickens the bed.
            const bed = !pausedRef.current && sc === 'play' && !sim.death && !sim.win
                ? musicBedFor(SCREENS[sim.screen])
                : (!pausedRef.current && sc === 'attract' ? 'emberwoodVale' : null)
            if (bed) {
                audioController.startMusic(bed)
                audioController.setMusicLevel(sc === 'attract' ? 0.45 : 1)
                if ((musicStepT = (musicStepT + 1) % 24) === 0) {
                    audioController.setMusicStep(musicStepFor(bed, sc === 'play' ? battleHeat(sim) : 0))
                }
            } else {
                audioController.stopMusic()
            }

            if (sc === 'play' && sim.win && !sim._winSeen) {
                sim._winSeen = true
                // #10671 scout round 28: the ember card is MID-JOURNEY — act two
                // lives on the same card (CLIMB ASHFELL / KeyN). The old law
                // cleared the save the instant ANY win card showed, true for the
                // dawn card where the tale IS told, but on the ember card that
                // turned one fumbled key — the card's own "ANY OTHER KEY ENDS THE
                // TALE" invites the fumble — into total progress loss: autosave
                // (every tick once a boss is down) had a fresh save ready and the
                // loop destroyed it on sight, so a wrong key landed on attract
                // with no CONTINUE and the whole journey gone. The ember card now
                // writes the act-two-ready state (win=false, heart taken, the lair
                // position) instead, so a wrong key ends the session but CONTINUE
                // resumes exactly where N would have. The dawn card keeps the old
                // clear: the tale is told, a new journey is the only road.
                if (sim.flags.dawnheart) {
                    clearSave()
                    setHasSave(false)
                } else {
                    const snap = saveState(sim)
                    snap.win = false
                    writeSave(snap)
                    setHasSave(true)
                }
                setMode('win')
                try { audioController.playFanfare() } catch { /* audio locked */ }
            }
            if (sc === 'attract' && Math.floor(now / 4000) !== attractRef.current) {
                attractRef.current = Math.floor(now / 4000)
                setAttractLine(a => (a + 1) % LINES.length)
            }
        }
        const attractRef = { current: 0 }
        raf = requestAnimationFrame(loop)

        const startPlay = () => {
            // #1473: human-start honors ?seed=N so a filed report replays the
            // same Vale (the pure sim seeds every room roll from sim.seed).
            const fresh = createSim(seedFromQuery() ?? 11)
            Object.assign(sim, fresh)
            sim._winSeen = false
            watchingRef.current = false
            setWatching(false)
            watchSnapRef.current = null
            lastSaveScreen = sim.screen
            lastSaveTick = sim.tick
            rend.buildScreen(sim.screen, sim.flags, sim.cut)
            setMode('play')
        }

        const startActTwo = () => {
            sim.win = false
            sim._winSeen = false
            lastSaveTick = sim.tick
            setMode('play')
        }

        const startContinue = () => {
            const d = readSave()
            if (!d || !loadState(sim, d)) { startPlay(); return }
            sim._winSeen = false
            lastSaveScreen = sim.screen
            lastSaveTick = sim.tick
            rend.buildScreen(sim.screen, sim.flags, sim.cut)
            setMode('play')
        }

        // #1624 WATCH — the attract autopilot walks the proven route through the
        // live run (it lends the demo kit; taking over hands your own back).
        const startWatch = () => {
            if (sim.death || sim.win) return
            watchSnapRef.current = watchSnapshot(sim)
            watchingRef.current = true
            setWatching(true)
            playWatchStart() // #1638: the prover takes the wheel
        }
        const stopWatch = () => {
            if (!watchingRef.current) return
            watchingRef.current = false
            setWatching(false)
            playWatchStop() // #1638: back to the player
            if (!sim.win && !sim.death) watchRestore(sim, watchSnapRef.current)
            watchSnapRef.current = null
        }

        const onKeyDown = (e) => {
            if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Space'].includes(e.code)) e.preventDefault()
            if (e.code === 'Escape' || e.code === 'Backquote' || e.code === 'Slash') {
                if (screenRef.current === 'play' || screenRef.current === 'win') {
                    pausedRef.current = !pausedRef.current
                    setPaused(pausedRef.current)
                }
                return
            }
            if (screenRef.current === 'attract') {
                if (e.code === 'KeyL' && readSave()) startContinue()
                else startPlay()
                return
            }
            if (screenRef.current === 'win') {
                if (e.code === 'KeyN' && !sim.flags.dawnheart) startActTwo()
                else setMode('attract')
                return
            }
            // #1624 WATCH: Y hands the vale to the prover; any driving key takes it back.
            if (isWatchKey(e)) { startWatch(); return }
            if (watchingRef.current && isTakeoverKey(e)) stopWatch()
            keys.add(e.code)
        }
        const onKeyUp = (e) => { keys.delete(e.code) }
        window.addEventListener('keydown', onKeyDown)
        window.addEventListener('keyup', onKeyUp)

        // #1473: production-safe feedback state (seed for replay), every build.
        // Score is embers banked; attract runs on the default world, not a run.
        exposeFeedbackState(() => ({
            tick: sim.tick, score: sim.score, done: !!(sim.death || sim.win),
            seed: sim.seed, screen: sim.screen,
        }))

        if (import.meta.env.DEV) {
            exposeGame({
                id: 'emberwood',
                method: 'stick',
                buttons: ['left', 'right', 'up', 'down', 'a', 'b'],
                reads: ['up', 'down', 'left', 'right', 'a', 'b'],
                reset: (seed) => {
                    const fresh = createSim(seed || 11)
                    Object.assign(sim, fresh)
                    rend.buildScreen(sim.screen, sim.flags, sim.cut)
                    setMode('play')
                },
                tick: (pad) => { stepSim(sim, padToInput(pad || {}, contractPrev)) },
                state: () => ({ ...simState(sim), seed: sim.seed }),
                canvas: () => canvasRef.current,
            })
            window.__emberwoodTest = {
                watching: () => watchingRef.current, // #1624 watchcheck
            watchSfx: watchSfxLog, // #1638 watchcheck: handoff blips ('start'/'stop')
                state: () => simState(sim),
                heroPos: () => ({ x: sim.hero.x, y: sim.hero.y, dir: sim.hero.dir }),
                npcs: () => sim.npcs.map(n => ({ id: n.id, x: n.x, y: n.y, wi: n.wi, moving: n.moving, dwell: n.dwell })), // #8486 gate: the keeper's live tile
                foes: () => sim.enemies.map(e => ({ type: e.type, x: e.x, y: e.y, hp: e.hp, dead: !!e.dead, open: e.open || 0, stagger: e.stagger || 0, mantle: e.mantle || 0, charging: e.charging || 0, rest: e.rest || 0, st: e.st || 0, lockAxis: e.lockAxis || null })), // #10671 scout: the driver's eyes on the foe — simState carries no enemies, and a player-driven fight leg cannot steer blind
                msg: () => (sim.msg ? { text: sim.msg, t: sim.msgT } : null), // #10671 scout: the say bubble — round 27 lesson (3): state() carries no message, and a refusal line is player-visible proof
                reset: (seed) => { const fresh = createSim(seed || 11); Object.assign(sim, fresh); rend.buildScreen(sim.screen, sim.flags, sim.cut); setMode('play'); return simState(sim) },
                step: (n, pad) => { const p = pad || {}; for (let i = 0; i < n; i++) stepSim(sim, padToInput(p, contractPrev)); return simState(sim) },
                goto: (id, x, y) => {
                    spawnRoom(sim, id, [x ?? SCREENS[id]?.spawn?.[0] ?? 7, y ?? SCREENS[id]?.spawn?.[1] ?? 8])
                    rend.buildScreen(id, sim.flags, sim.cut)
                    return simState(sim)
                },
                prove: (opts) => proveGame(opts || { bombs: true }),
                screenAt: (x, y) => rend.screenPos(x, y),
                foliage: () => rend.foliage(),
                water: () => rend.water(),
                skirt: () => rend.skirt(), // #7985 per-region margin silhouettes
                signPosts: () => rend.signPosts(), // #11080 the visible-source law: every sign bubble has a post on screen
                renderInfo: () => rend.renderInfo(),
                fxStats: () => ({ ...fxCounts }),
                tailStats: () => rend.tailStats(),
                drawCue: () => rend.drawCue(), // #8444 the bow draw-charge ring state
                scarf: () => rend.scarfStats(),
                // #2440: the leg at emberwoodcheck's hit-tell loop threw here
                // since #1527 (the hook was added to render.js but never wired
                // through), and the SKIP swallowed ~40 browser gates.
                hitTell: () => rend.hitTell(),
                texInfo: () => rend.texInfo(),
                switchTells: () => rend.switchTells(),
                ventTints: () => rend.ventTints(),
                npcSprite: (id) => rend.npcSprite(id),
                npcAnim: () => rend.npcAnim(),
                heroAnim: () => rend.heroAnim(), // #8054 stop/turn accent gate reads the rendered pose
                saveNow: () => { writeSave(saveState(sim)); setHasSave(true); return true },
                hasSave: () => !!readSave(),
                clearSave: () => { clearSave(); setHasSave(false); return true },
                win: () => { sim.flags.boss1 = true; sim.flags.boss2 = true; return true },
                // #1063 QA hooks: load the full item kit (worst-case HUD) and flip
                // the win screen without clearing the game (portrait audits).
                give: (items) => { Object.assign(sim.items, items || {}); return true },
                setEmbers: (n) => { sim.score = n; return true }, // #8486 shop-gate leg: set the purse
                winNow: (dawn) => { sim.win = true; sim.flags.dawnheart = !!dawn; return true },
                // #1511 QA hooks: the attract's teaching lines (the goal-clarity
                // gate reads them straight off the screen's source), and a duel
                // set — the hero above a 1-hp cinderling, blade ready — so the
                // hit-feel gate can watch the rendered hit tell mid-swing.
                attractLines: () => LINES.slice(),
                duel: () => {
                    spawnRoom(sim, 'd1-e0', [7, 8])
                    rend.buildScreen(sim.screen, sim.flags, sim.cut)
                    const e = sim.enemies.find(x => x.type === 'cinderling' && !x.dead)
                    if (!e) return false
                    // #2447: the foe must SURVIVE the swing. A 1-hp cinderling died on the
                    // hit tick, so its billboard was gone before any tinted frame rendered
                    // and the hit-tell gate could never see the tint (seen=0 forever).
                    e.hp = 3 // swings bite 1 — it takes three, wearing the tint between
                    // +y is up, so the hero seats above the foe and must face 'up' to swing
                    // onto it (verified at the sim: 'down' from y+12 lands 25px away). The
                    // #2440 note had this inverted — unprovable while the leg was SKIPped.
                    sim.hero.x = e.x; sim.hero.y = e.y + 12; sim.hero.dir = 'up'
                    sim.cool = 0
                    return true
                },
                // #7760: freeze the sim clock for an observation window. The loop
                // still draws every frame (the render tell stays readable), but the
                // fixed-step catch-up — up to 8 ticks per rAF on a loaded box —
                // stops stepping, so only __emberwoodTest.step advances the world.
                // Without this the duel leg's arc/tint windows were eaten between
                // samples on slow machines (swung=false on M5 Studio 1, green on CI).
                hold: (on) => { holdRef.current = !!on; return holdRef.current },
            }
            mountDbg({
                title: 'EMBERWOOD',
                // #11533 scout round 37: the DebugKit poller joins the lines
                // (getState().join) — the contract is an ARRAY of strings, as
                // ArenaArchery/Asteroids wear it. Handing it the raw simState
                // object crashed the F1 panel's state line on its first tick
                // while open (five TypeErrors per dev session, blank body).
                getState: () => {
                    const s = simState(sim)
                    return [
                        `tick ${s.tick}  screen ${s.screen}  hp ${s.hp}/${s.maxHp}  embers ${s.score}`,
                        `death ${s.death}  win ${s.win}  shop ${s.shop}  watch ${watchingRef.current}`,
                        `bombs ${s.items.bombs}  keys ${s.items.keys}  arrows ${s.items.arrows}  potions ${s.items.potions}`,
                        `blade ${s.items.blade ? 'y' : 'n'}  bow ${s.items.bow ? 'y' : 'n'}  gale ${s.items.gale ? 'y' : 'n'}  step ${s.items.step ? 'y' : 'n'}  shield ${s.items.shield ? 'y' : 'n'}`,
                    ]
                },
                actions: [
                    { label: '+5 bombs', run: () => { sim.items.bombs += 5 } },
                    { label: '+3 keys', run: () => { sim.items.keys += 3 } },
                    { label: 'give bow', run: () => { sim.items.bow = true; sim.items.arrows += 10 } },
                    { label: 'give gale charm', run: () => { sim.items.gale = true } },
                    { label: 'give cinderstep', run: () => { sim.items.step = true } },
                    { label: 'open act two + goto Ashfell', run: () => {
                        sim.flags.emberTaken = true; sim.flags.doorsOpen['dr-heart'] = true
                        spawnRoom(sim, 'ow-20', [8, 10]); rend.buildScreen(sim.screen, sim.flags, sim.cut)
                    } },
                    { label: 'PROGNOSIS (solver on live kit)', run: () => {
                        const p = proveGame({ bombs: sim.items.bombs > 0, bow: sim.items.bow })
                        console.log('EMBERWOOD PROGNOSIS:', p.win ? 'WINNABLE' : 'STUCK', 'seen:', p.seen.join(','), 'route:', p.route.map(r => r.type + ':' + (r.item || r.id)).join('>'))
                        return p.win ? 'WINNABLE' : 'STUCK'
                    } },
                ],
            })
        }

        const cleanup = () => {
            cancelAnimationFrame(raf)
            unexposeFeedbackState()
            window.removeEventListener('resize', onWinResize)
            window.removeEventListener('keydown', onKeyDown)
            window.removeEventListener('keyup', onKeyUp)
            audioController.stopMusic()
            if (import.meta.env.DEV) { unexposeGame(); unmountDbg(); delete window.__emberwoodTest }
            rend.dispose()
        }
        return cleanup
    }, [orient, H])

    const line = LINES[attractLine % LINES.length]

    const inGame = screen === 'play'

    // #8042 the item row is a list of ENTRY UNITS: each "LABEL xN" is one
    // whitespace-nowrap span, so a wrap in the 220px column falls BETWEEN
    // entries and never splits a count from its label (the old single text
    // node wrapped "BOMB" / "x3" apart and the count read as the wrong
    // item's). The ' · ' separator rides inside the NEXT entry's span, so
    // the only break points are the separator's own spaces.
    const hudEntries = [
        ['EMBER', hud.embers],
        ...(hud.items.keys ? [['KEY', hud.items.keys]] : []),
        ...(hud.items.bombs ? [['BOMB', hud.items.bombs]] : []),
        ...(hud.items.arrows && hud.items.bow ? [['ARROW', hud.items.arrows]] : []),
        // scout round 20 (#10250): the potion was the one consumable the HUD
        // never counted — the vale sells it, the elder gifts it and hearts gate
        // on it, yet a player holding three could not see the three.
        ...(hud.items.potions ? [['POTION', hud.items.potions]] : []),
    ]

    // #11608 — the ▶ WATCH pill sat ON the vale: the emerald slab covered the
    // diorama's top-left tiles at every viewport, and a hero walking to the
    // north-west corner walked UNDER it (scout #11587 round 38). The dock keeps
    // its #7754 seat (watchpillcheck pins it); while the hero walks under
    // player control the pill fades to a ghost — still tappable, the vale
    // reads through it — and returns full the moment the hero stops. Watching
    // keeps the pill solid: ◼ TAKE is the standing on-watch indicator (#9684),
    // and no player is walking under it in that mode.
    const pillGhost = !watching && hud.moving && !hud.death

    // #11214 — the landscape phone floated its pad over the vale: the face row's
    // top edge pokes above the shell's 140px bottom reserve, so the POTION chip
    // clipped the diorama's bottom-right margin skirt and the chips sat on the
    // world instead of on chrome of their own. Ground them the way portrait
    // does — with an offset: on a touch landscape page with the pad drawn, fit
    // the canvas between the top chrome band and the chip row's top edge, from
    // the same pure vpadSize law (#735) the pad itself draws from, and lift the
    // flex centre clear of the band. The fitted width derives from the fitted
    // height at the buffer's own aspect, so render.js never sees a new box
    // shape; portrait is untouched, and the stick law (#8854) is not read here —
    // the stick's zone lives in the side margins at every landscape size.
    const padGround = IS_TOUCH && orient === 'land' && inGame && !paused && !hud.death
    const sz = vpadSize(vp.w, vp.h)
    // the bar sits 0.5rem off the bottom; the row is one button diameter tall
    // plus a breath of air, and the top chrome band (ARCADE / PAUSE / the pad
    // chip) ends at ~44px.
    const chipTop = vp.h - sz.btn - 12
    const avail = chipTop - 4 - 48
    const fitH = Math.min(Math.min(vp.h - 140, (vp.w * H) / W), avail)
    const fitW = Math.min(vp.w, (fitH * W) / H)
    const liftPx = Math.max(0, Math.round(vp.h - 2 * chipTop + fitH))
    // #829 matches the drawing buffer to the canvas's CSS box — the fit flips the
    // box without a window resize, so re-measure on the flip or the scene smears.
    useEffect(() => { rendRef.current?.resize() }, [padGround, fitW])

    // #11628 item 1 — the HUD strip rode the letterbox: at 1280x720 the hearts
    // started at x=132 (the rail inset) while the canvas edge sat at x=157, so
    // the left column straddled the black margin seam and the right column
    // overhung the right seam (scout #11628 round 1). Publish the canvas's own
    // edges as --cv-l/--cv-r, MEASURED from the DOM, so every fit law — the
    // desktop min(100vw, …) box, the #11214 pad-ground fit, portrait's
    // full-bleed — publishes itself with no duplicated math here; the strip
    // then seats at max(rail inset, canvas edge + 0.5rem): the HUD belongs to
    // the game view, never to the letterbox. The 0px fallback keeps today's
    // rail seat before the first measurement, and on full-bleed boxes the
    // canvas edge is 0 so the rail law wins exactly as before.
    useEffect(() => {
        const shell = shellRef.current
        const cv = canvasRef.current
        if (!shell || !cv) return
        const pub = () => {
            const sr = shell.getBoundingClientRect()
            const cr = cv.getBoundingClientRect()
            shell.style.setProperty('--cv-l', `${Math.max(0, Math.round(cr.left - sr.left))}px`)
            shell.style.setProperty('--cv-r', `${Math.max(0, Math.round(sr.right - cr.right))}px`)
        }
        pub()
        // the canvas box changes on every fit flip (viewport resize, orient
        // flip, pad-ground toggle); the shell box changes with the viewport.
        const ro = new ResizeObserver(pub)
        ro.observe(cv)
        ro.observe(shell)
        return () => ro.disconnect()
    }, [])

    return (
        <div
            ref={shellRef}
            className="relative w-full h-full bg-black flex items-center justify-center overflow-hidden"
            style={padGround ? { paddingBottom: `${liftPx}px` } : undefined}
        >
            <canvas
                ref={canvasRef}
                width={W}
                height={H}
                className="max-w-full max-h-full"
                style={orient === 'port'
                    ? { imageRendering: IS_LITE ? 'pixelated' : 'auto', width: '100%', height: '100%' }
                    : { imageRendering: IS_LITE ? 'pixelated' : 'auto', width: padGround ? `${Math.round(fitW)}px` : `min(100vw, calc((var(--shell-h) - 140px) * ${(W / H).toFixed(3)}))` }}
            />
            {/* HUD — clears the #437 chrome cluster TWICE: ARCADE/PAUSE+mute sit
                at top 0.75rem and FEEDBACK/PADS at 2.75rem, both ~1.6rem tall —
                the strip must start below the second band (~4.4rem), not 3.4rem.
                #5359: it must also clear the fixed side RAILS (z-45 boards, --rail-w
                published at >=1200px): left-2/right-2 put the hearts and the room
                name UNDER the boards, so the whole HUD was invisible on desktop.
                Inset with the published var, the #5170 convention. #11628 item 1:
                the rail inset alone still let the row ride the letterbox (hearts
                at x=132 with the canvas edge at x=157), so each side now seats at
                max(rail inset, the measured canvas edge --cv-l/--cv-r + 0.5rem). */}
            {inGame && !paused && (
                <div className="absolute flex justify-between pointer-events-none font-mono select-none" data-hud="strip" style={{ top: 'calc(4.9rem + var(--sat, 0px))', left: 'max(0.5rem + var(--rail-w, 0px), var(--cv-l, 0px) + 0.5rem)', right: 'max(0.5rem + var(--rail-w, 0px), var(--cv-r, 0px) + 0.5rem)', textShadow: '2px 2px 0 #000' }}>
                    <div data-hud="left" className="max-w-[220px]">
                        <div className="flex gap-0.5 flex-wrap">
                            {Array.from({ length: hud.max }).map((_, i) => <HeartIcon key={i} full={i < hud.hp} />)}
                        </div>
                        <div data-hud="ember" className="text-amber-300 text-sm mt-1 leading-tight">{hudEntries.map(([label, n], i) => (
                            <span key={label}>{i > 0 ? ' · ' : ''}<span data-hud-entry className="whitespace-nowrap">{`${label} x${n}`}</span></span>
                        ))}</div>
                        {/* #7754 item 1: the pill DOCKS IN FLOW in this column, right below
                            the item row, instead of floating at a fixed top where the row
                            wraps into it at 390px (hero.max is unbounded — the secret shop
                            sells repeatable heart containers — so no fixed rem anchor can
                            honestly clear the HUD). The strip's render condition
                            (`inGame && !paused`) hides the pill with the rest of the HUD,
                            and `w-fit` keeps the dock no wider than the pill itself. */}
                        <div className="mt-2 w-fit" data-hud="watch" style={{ opacity: pillGhost ? 0.25 : 1, transition: 'opacity 240ms ease' }}>
                            <WatchButton on={watching} />
                        </div>
                    </div>
                    <div data-hud="right" className="text-right">
                        <div className="text-violet-200 text-sm">{hud.room}</div>
                        {hud.ventsOpen > 0 && <div className="text-amber-300 text-xs animate-pulse">VENTS BREATHING x{hud.ventsOpen}</div>}
                        {/* scout round 27 (#10602): the bow was the one weapon the gear
                            column never named. The ARROW count on the left only appears
                            once the bow is held (the fold below gates it on items.bow),
                            so a player saw the ammo but never the weapon itself — every
                            other piece of gear grows a row here. Cyan was the bow's own
                            draw-ring vocabulary but GALE CHARM already wears it. */}
                        {hud.items.bow && <div className="text-lime-200 text-xs">BOW</div>}
                        {hud.items.bigkey && <div className="text-amber-200 text-xs">BIG KEY</div>}
                        {hud.items.shield && <div className="text-sky-200 text-xs">SHIELD</div>}
                        {hud.items.blade && <div className="text-orange-300 text-xs">EMBER BLADE</div>}
                        {hud.items.gale && <div className="text-cyan-200 text-xs">GALE CHARM</div>}
                        {hud.items.step && <div className="text-orange-200 text-xs">CINDERSTEP</div>}
                    </div>
                </div>
            )}
            {/* #1624 WATCH — the prover walks the vale; any input takes over.
                #7754 item 1: the pill now docks in flow inside the left HUD column
                (bottom ~201px at the 375px wrap-worst), so the toast must clear THAT,
                not the old 7.9rem anchor. The class-only positioning below was dead —
                WatchToast's inline `top: calc(8rem...)` default beat the Tailwind class
                (inline style beats class), which piled the toast onto the pill row.
                The top now rides in the style prop, where it wins. 13.75rem = 220px:
                18.6px under the pill row, 5.6px under the room column's wrap-worst
                (watchpillcheck re-derives both). The message box below was once the
                un-modeled exception ("house precedent") — #9357 scout round 8
                measured it under the phone pad band and its type chip, so it now
                lifts by --vcpad-h like every other bottom chrome. */}
            {inGame && watching && (
                <WatchToast style={{ top: 'calc(13.75rem + var(--sat, 0px))', textShadow: 'none' }} />
            )}
            {inGame && hud.msg && !hud.shop && (
                // #9357 scout round 8: the bubble LIFTS above the pad band — on a
                // phone it sat under the band and its fixed type chip ("PAD ·
                // STICK ▸"), so "NO BOMBS IN THE SATCHEL" rendered half-hidden
                // behind the pill at 390x844 and mid-line at 844x390. #8920
                // publishes --vcpad-h (band + chip); unset on desktop = 0px, so
                // the 6rem anchor is byte-identical where no pad is drawn.
                <div data-msg-bubble className="absolute left-1/2 -translate-x-1/2 bg-black/80 border border-amber-500 text-amber-100 font-mono text-sm px-4 py-2 rounded pointer-events-none text-center max-w-[80%]"
                    style={{ bottom: 'calc(6rem + var(--vcpad-h, 0px))' }}>
                    {hud.msg}
                </div>
            )}
            {inGame && hud.nearShop && !hud.shop && !hud.death && (
                <div data-trade-prompt className="absolute left-1/2 -translate-x-1/2 bg-black/70 border border-amber-600 text-amber-200 font-mono text-xs px-3 py-1 rounded pointer-events-none animate-pulse"
                    style={{ bottom: 'calc(10rem + var(--vcpad-h, 0px))' }}>
                    {hud.nearColporter ? 'A — TRADE WITH THE COLPORTER' : 'A — TRADE AT THE EMBER SHOP'}
                </div>
            )}
            {inGame && hud.shop && (
                <div className="absolute inset-0 flex items-center justify-center bg-black/60 pointer-events-none">
                    <div data-shop className="bg-stone-900 border-2 border-amber-600 p-4 font-mono text-sm w-64">
                        <div className={`text-center mb-2 ${hud.shopId === 'colporter' ? 'text-fuchsia-300' : 'text-amber-300'}`}>
                            {hud.shopId === 'colporter' ? 'THE COLPORTER' : 'EMBER SHOP'}
                        </div>
                        {(hud.shopId === 'colporter' ? SECRET_SHOP : SHOP).map((o, i) => {
                            // #8486: a row the player cannot afford dims (owned rows
                            // read (OWNED) and stay lit — they are not a purchase),
                            // so "what can I buy" is answered before the A press.
                            const owned = (o.item === 'shield' && hud.items.shield) || (o.item === 'blade' && hud.items.blade)
                            const dim = !owned && o.price > hud.embers
                            return (
                                <div key={o.item} data-shop-row data-dim={dim ? '1' : '0'}
                                    className={`px-2 py-1 ${i === hud.sel ? 'bg-amber-600 text-black' : dim ? 'text-amber-100/40' : 'text-amber-100'}`}>
                                    {o.label} — {o.price}{owned ? ' (OWNED)' : ''}
                                </div>
                            )
                        })}
                        <div className="text-amber-400/70 mt-2 text-xs text-center">EMBERS: {hud.embers} · UP/DOWN CHOOSE · A BUY · B LEAVE</div>
                        {/* #8486: the sim's say() (NOT ENOUGH EMBERS, YE ALREADY CARRY
                            A SHIELD, ...) renders inside the panel while it is open —
                            the world bubble below stays gated !hud.shop so the two
                            never stack. Render-only: sim.js is untouched. */}
                        {hud.msg && (
                            <div data-shop-msg className="mt-2 text-center text-xs text-amber-200 bg-black/70 border border-amber-600/60 rounded px-2 py-1">
                                {hud.msg}
                            </div>
                        )}
                    </div>
                </div>
            )}
            {inGame && hud.death && hud.deathT > RISE_AFTER && (
                // #10339 scout round 22: the pad — and with it the phone's ACT
                // chip, the game's A — is hidden while death is up, so the card
                // was a dead end on touch: it named a button the device does not
                // have and answered no tap. The card itself is now the button:
                // a tap fires the same A edge the pad's holder bridge delivers.
                <div
                    className="absolute inset-0 flex items-center justify-center bg-black/85 font-mono touch-none"
                    onPointerDown={() => cardTap('Space')}
                    onClick={() => cardTap('Space')}
                >
                    <div className="text-center">
                        <div className="text-red-500 text-3xl font-bold tracking-widest mb-2">ASH FALLS</div>
                        <div className="text-stone-300 text-sm">TAP, OR PRESS A, TO RISE AGAIN</div>
                    </div>
                </div>
            )}
            {screen === 'win' && hud.winKind === 'dawn' && (
                // #10339: same dead end as the death card — "PRESS ANY KEY" with
                // no key on the device. The card answers a tap now.
                <div
                    className="absolute inset-0 flex items-center justify-center bg-black/85 font-mono touch-none"
                    onPointerDown={() => cardTap('Space')}
                    onClick={() => cardTap('Space')}
                >
                    <div className="text-center">
                        <div className="text-amber-200 text-3xl font-bold tracking-widest mb-2">DAWN OVER EMBERWOOD</div>
                        <div className="text-stone-300 text-sm mb-1">The Hollow King is ash, and the Dawn Heart rises. The vale is free.</div>
                        <div className="text-amber-200 text-sm">EMBERS GATHERED: {hud.embers}</div>
                        <div className="text-stone-400 text-xs mt-3">TAP, OR PRESS ANY KEY</div>
                    </div>
                </div>
            )}
            {screen === 'win' && hud.winKind !== 'dawn' && (
                <div className="absolute inset-0 flex items-center justify-center bg-black/85 font-mono">
                    <div className="text-center">
                        <div className="text-amber-300 text-3xl font-bold tracking-widest mb-2">THE EMBER HEART</div>
                        <div className="text-stone-300 text-sm mb-1">The Cinder Wyrm is ash. The vale breathes again. — But the shrine’s north gate stands open now...</div>
                        <div className="text-amber-200 text-sm">EMBERS GATHERED: {hud.embers}</div>
                        <button
                            data-vc="ashfell"
                            className="pointer-events-auto mt-4 border border-cyan-500/70 bg-cyan-500/15 px-5 py-2 text-cyan-200 text-sm tracking-widest backdrop-blur-sm transition-transform active:scale-95"
                            onClick={() => window.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyN', key: 'n', bubbles: true }))}
                        >CLIMB ASHFELL (ACT TWO)</button>
                        <div className="text-stone-400 text-xs mt-2">PRESS N TO CLIMB — ANY OTHER KEY ENDS THE TALE</div>
                    </div>
                </div>
            )}
            {/* #1656 — the forgotten-how-to-play tap: start AND watch, one button.
                Absolutely pinned in the pad-clear band (bottom 24%) so it can never
                be overlapped by the story copy, which lives above it (#3933). */}
            {screen === 'attract' && (
                <div className="absolute inset-x-0 z-[70] flex justify-center pointer-events-none" style={{ bottom: '24%' }}>
                    <AttractWatchButton />
                </div>
            )}
            {screen === 'attract' && (
                <div className="absolute inset-x-0 top-0 bottom-[24%] flex flex-col items-center justify-center pointer-events-none font-mono px-4" style={{ background: 'radial-gradient(ellipse 90% 76% at 50% 44%, rgba(6,4,12,0.66) 0%, rgba(6,4,12,0.46) 38%, rgba(6,4,12,0.14) 62%, rgba(6,4,12,0) 80%)', textShadow: '3px 3px 0 #000' }}>
                    {/* #4866 art pass: the copy reads over the live diorama — the soft
                        scrim keeps the diorama visible at the corners while the teaching
                        lines and the Y hint never sit on sprite detail. */}
                    <div className="text-amber-300 text-4xl sm:text-5xl font-bold tracking-widest mb-1 leading-none">EMBERWOOD</div>
                    <div className="text-violet-300 text-sm tracking-widest mb-4">THE CINDER VALE</div>
                    <div className="w-full max-w-[92%] text-center text-emerald-200 text-xs leading-snug font-bold">{line}</div>
                    <div className="text-white/80 text-sm mt-4 animate-pulse">PRESS ANY KEY OR TAP TO BEGIN</div>
                    <div className="text-stone-400 text-xs mt-2">Y — watch the proven route</div>
                    {/* #965: phones have no third pad button and tap-to-start means
                        "new journey" — the save needs its own tappable affordance
                        here, or a phone can never continue. The tap dispatches the
                        same KeyL the keyboard path uses; the shell's tap-to-start
                        skips `button` targets so it cannot fire startPlay too. */}
                    {hasSave && (
                        <button
                            data-vc="continue"
                            className="pointer-events-auto mt-3 border border-amber-500/70 bg-amber-500/15 px-5 py-2 text-amber-200 text-sm tracking-widest backdrop-blur-sm transition-transform active:scale-95"
                            onClick={() => window.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyL', key: 'l', bubbles: true }))}
                        >CONTINUE LAST JOURNEY</button>
                    )}
                    {hasSave && <div className="text-amber-200/60 text-xs mt-2">OR PRESS L</div>}
                </div>
            )}
            {paused && <PauseOverlay game={EMBERWOOD_HELP} badge="THE CINDER VALE" map={{ title: 'JOURNEY MAP — THE CINDER VALE', draw: (ctx, w, h) => drawPauseMap(ctx, w, h, { screen: hud.screen }) }} onResume={() => { pausedRef.current = false; setPaused(false) }} />}
            <VirtualControls visible={inGame && !paused && !hud.death} secondAction={ACT_SECOND} thirdAction={ACT_THIRD} />
        </div>
    )
}

// #1511 first-minute goal clarity: a newcomer must leave the attract knowing
// (1) the vale is explored screen by screen, (2) the goal — find the shrine —
// (3) the three verbs with their buttons: A sword, hold-A bow, B bomb, and
// (#9774) (0) the walk — the five lines never named the move control, and on a
// phone the stick was the only way to walk. The old lines were evocative but
// indirect; these teach, in the vale's voice.
const LINES = [
    'WANDER THE VALE — EVERY SCREEN HIDES ITS GIFTS',
    'DRAG THE STICK — OR PRESS ARROWS — TO WALK',
    'FIND THE SHRINE — THE CINDER WYRM SLEEPS BENEATH',
    'A — SLASH WITH YOUR SWORD',
    'HOLD A — DRAW THE BOW, RELEASE TO LOOSE',
    'B — BOMB THE CRACKED WALLS',
    'C — DRINK A POTION WHEN HEARTS RUN LOW',
]
