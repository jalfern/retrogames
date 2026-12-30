// TETRIS — the arcade shell over ./sim.js (the pure, audited simulation) and
// ./planner.js (the autopilot that scripts the attract demo). 256x240, the
// NES frame: the well at center-left, SCORE/TOP/LINES/LEVEL/NEXT panel on the
// right, marquee art column at the far edge. Keyboard and touch share one code
// path; the sim owns gravity, DAS and scoring — this file only paints and
// listens. Verify with `npm run tetrischeck` (Node, no browser).

import React, { useEffect, useRef, useState } from 'react'
import PauseOverlay from '../../components/PauseOverlay'
import VirtualControls from '../../components/VirtualControls'
import AttractMessage from '../../components/AttractMessage'
import { MESSAGES, PRESS, MODE_HINT } from './attract.js'

// #4584 — the single attract cycle: six rules facts, then the WATCH door, then
// the B/setup door; one line on screen at a time, colours as before.
const ATTRACT_TEXTS = [...MESSAGES, WATCH_ATTRACT_HINT, MODE_HINT]
const ATTRACT_COLORS = [...MESSAGES.map(() => 'text-cyan-100'), 'text-emerald-300', 'text-amber-300']
import { GAMES } from '../../config/games'
import { audioController } from '../../utils/AudioController'
import { mountDbg, unmountDbg } from '../../utils/DebugKit'
import { exposeGame, unexposeGame, contractHoldsLoop, recordLiveTick, exposeFeedbackState, unexposeFeedbackState, seedFromQuery } from '../../utils/gameContract'
import { fitFill, portraitAnchor } from '../../utils/fitCanvas'
import { newGame, step, cellsOf, stateHash, PIECE_NAMES, SPAWN_X, SPAWN_Y, FIXED_DT, resting, linesRemain, mergeTop3 } from './sim.js'
import { choosePlan, driveInput, nextDemoLevel, DEMO_LEVELS } from './planner.js'
import WatchButton, { WatchToast, AttractWatchButton } from '../../components/WatchButton'
import { isWatchKey, isTakeoverKey, playWatchStart, playWatchStop, watchSfxLog, WATCH_ATTRACT_HINT } from '../../utils/watch'
import { musicStep } from './music.js'
import { blockTile, text5, artColumn, cursorArrow, wellLattice, frameAmbience } from './art.js'

const SIM_MS = FIXED_DT
const W = 256, H = 240
const CELL = 8
const FX = 88, FY = 48
// #12069 — the chrome band a portrait frame must not float under: the WATCH
// pill docks at 4.75rem + sat (76px, watchpillcheck's law) and stands 44pt
// tall; +8 clearance. The sink rule (portraitAnchor) reads this as its top
// inset, so keep it in step with the pill dock.
const CHROME_BAND = 128
// #12069 — the attract CTA row (WATCH/SETUP, 44pt) rides 10px under the
// frame via tapGeom.fh; the anchor keeps that band + an 18px margin clear.
const CTA_BAND = 72
const DEMO_SEED = 20261013
const DEMO_WARM_LOCKS = 10 // #5998 attract opens on a lived-in well, not bare
const DEMO_WARM_TICKS = 6000

// #12066 gap 2 — the TOP 3! entry form's geometry, written once: paintEntry
// draws it and the transparent tap layer (#4267's menu law) hits it. Canvas px
// on the 256x240 frame. The slot taps are the drawn boxes padded to fat
// targets (#4267's law) without overlapping their neighbours; the OK tap is
// fatter still. Keep both layers in step from this one table.
const ENTRY_GEO = {
    plate: { x: 68, y: 40, w: 120, h: 126 },
    headY: 48,
    scoreY: 64,
    rowY: [84, 94, 104],
    slots: [{ x: 83, y: 118, w: 18, h: 18 }, { x: 119, y: 118, w: 18, h: 18 }, { x: 155, y: 118, w: 18, h: 18 }],
    ok: { x: 108, y: 148, w: 40, h: 16 },
    hintY: 178,
    slotTaps: [{ x: 76, y: 111, w: 32, h: 32 }, { x: 112, y: 111, w: 32, h: 32 }, { x: 148, y: 111, w: 32, h: 32 }],
    okTap: { x: 100, y: 144, w: 56, h: 28 },
}

// #9489 — the cart's TOP SCORE table: the best three runs, names up to six
// letters (mergeTop3 truncates). The legacy 'arcade.tetris.top' single high
// score migrates in as 'AAA' so an old wall still shows; both keys coexist.
const loadTop3 = () => {
    try {
        const raw = localStorage.getItem('arcade.tetris.top3')
        if (raw) {
            const list = JSON.parse(raw)
            if (Array.isArray(list)) return list.filter((e) => e && typeof e.name === 'string' && typeof e.score === 'number').slice(0, 3)
        }
    } catch { /* private mode or corrupt JSON — fall through to the legacy key */ }
    try {
        const legacy = Number(localStorage.getItem('arcade.tetris.top') || 0) || 0
        return legacy > 0 ? [{ name: 'AAA', score: legacy }] : []
    } catch { return [] }
}

const TetrisGame = () => {
    const stageRef = useRef(null)
    const [screen, setScreen] = useState('attract')
    const [paused, setPaused] = useState(false)
    const [finalInfo, setFinalInfo] = useState(null)
    const [watching, setWatching] = useState(false) // #1637 WATCH: tetrischeck's planner stacks the well
    const watchingRef = useRef(false)
    // #4584 art pass: one message at a time (ART.md rule 6, and attract.js's own
    // stated contract). The old block showed the rules line, the WATCH hint and
    // the B-hint stacked under PRESS — four lines at once, and the spans slipped
    // past the no-stacked-rules law, which only counted paragraphs. Now the two
    // hints join the cycle: one slot, cycling copy, each line in its own colour.
    const [atIdx, setAtIdx] = useState(0)
    const screenRef = useRef('attract')
    const pausedRef = useRef(false)
    const overAtRef = useRef(0)
    const finalRef = useRef(null) // #12066 gap 5: mirror of finalInfo for the canvas paint
    const lastLevelRef = useRef(0)
    // #4265 GAME TYPE / LEVEL / HEIGHT — the cartridge's setup flow, opened
    // with B from the attract. Defaults (A, 0, 0) replay the old any-key game.
    // #9489 heart: A-TYPE starts at level 10-19 instead of 0-9 (A only).
    // #11482 stage 3 music: MUSIC TYPE — 1 = the pinned Korobeiniki bed,
    // 0 = MUSIC-OFF. MUSIC-2/-3 stay unpinned (README honest gap).
    const [sel, setSel] = useState({ type: 'A', level: 0, height: 0, heart: false, music: 1 })
    const selRef = useRef({ type: 'A', level: 0, height: 0, heart: false, music: 1 })
    // #4267 — where the canvas sits (x, y, scale) so the transparent menu tap
    // targets can be laid out over the drawn rows.
    const [tapGeom, setTapGeom] = useState(null)
    // selRef is authoritative (the keyboard lives in the loop closure); compute
    // OUTSIDE the updater — StrictMode double-invokes updaters, and a mutation
    // in there would fire twice.
    const setSelBoth = (fn) => { const n = fn(selRef.current); selRef.current = n; setSel(n) }
    const lastOptsRef = useRef({ mode: 'A', height: 0 })
    // #9489 SELECT hides the NEXT window mid-game (the cart's option); ref only,
    // paintPanel reads it every frame.
    const hideNextRef = useRef(false)
    // #9489 TOP SCORE — the table lives in the over block's DOM. entry is
    // { name: ['A','A','A'], idx, score } while a qualifying run is typing its
    // initials, null otherwise. Same refs-first discipline as sel (StrictMode).
    const [top3, setTop3] = useState(loadTop3)
    const top3Ref = useRef(top3)
    const [entry, setEntry] = useState(null)
    const entryRef = useRef(null)
    const setEntryBoth = (fn) => { const n = fn(entryRef.current); entryRef.current = n; setEntry(n) }
    const commitTop3 = (name, score) => {
        const merged = mergeTop3(top3Ref.current, name, score)
        top3Ref.current = merged
        setTop3(merged)
        try { localStorage.setItem('arcade.tetris.top3', JSON.stringify(merged)) } catch { /* private mode */ }
    }

    useEffect(() => {
        const wrap = stageRef.current
        if (!wrap) return undefined
        const setSc = (s) => { screenRef.current = s; setScreen(s) }

        const canvas = document.createElement('canvas')
        canvas.dataset.tetrisStage = '1'
        canvas.width = W
        canvas.height = H
        canvas.className = 'block'
        canvas.style.imageRendering = 'pixelated'
        canvas.style.touchAction = 'none'
        wrap.appendChild(canvas)
        const ctx = canvas.getContext('2d')
        ctx.imageSmoothingEnabled = false

        let gs = null
        let demo = null, demoMem = {}, demoPlan = null
        let playPlan = null, playMem = {} // #1637 the watcher's per-piece plan + stuck watchdog
        let watchSlides = 0 // #1637 horizontal presses made while the watcher sits — an idle watcher never slides
        let demoLevel = DEMO_LEVELS[0]
        let raf = 0, last = 0, acc = 0
        let seedCounter = (Date.now() >>> 0) ^ 0x5eed
        const keys = { left: false, right: false, down: false, rot: false, rotccw: false }
        let lockFlash = { cells: null, t: 0 }
        let wasResting = false
        let toast = 0, toastMsg = ''
        let scoreFlash = 0
        let topScore = 0
        try { topScore = Number(localStorage.getItem('arcade.tetris.top') || 0) || 0 } catch { /* private mode */ }

        const say = (m) => { toastMsg = m; toast = 120 }

        const handleEvents = (s, audible) => {
            while (s.events.length) {
                const e = s.events.shift()
                if (e.t === 'lock') lockFlash = { cells: e.cells, t: 9 }
                if (!audible) continue
                if (e.t === 'rot') audioController.playTone(620, 0.04, 'square', 0.05)
                else if (e.t === 'lock') audioController.playNoise(0.035, 0.1)
                else if (e.t === 'cleared') {
                    // The shift just landed after the NES flash window: the
                    // rows are gone, the score lands, the tempo steps up.
                    scoreFlash = 20
                    audioController.playSweep(260 + e.n * 90, 620 + e.n * 160, 0.16 + e.n * 0.05, 'square', 0.08)
                    if (e.n === 4) {
                        say('TETRIS!')
                        setTimeout(() => audioController.playTone(1319, 0.06, 'square', 0.07), 60)
                        setTimeout(() => audioController.playTone(1760, 0.09, 'square', 0.07), 120)
                    }
                    // #11482 stage 3: never stage a tempo under silence — a
                    // pendingStep would leak into the next title's first bed.
                    if (lastOptsRef.current.music !== 0) audioController.setMusicStep(musicStep(s.level))
                } else if (e.t === 'level') {
                    audioController.playTone(880, 0.09, 'square', 0.07)
                    setTimeout(() => audioController.playTone(1175, 0.14, 'square', 0.07), 90)
                } else if (e.t === 'complete') {
                    // #4265 the 25th line of a B-TYPE game: the bonus lands.
                    say('25 LINES!')
                    ;[523, 659, 784, 1046].forEach((f, i) => setTimeout(() => audioController.playTone(f, 0.09, 'square', 0.08), i * 90))
                } else if (e.t === 'over') {
                    audioController.playDeath()
                }
            }
        }

        const finish = (s) => {
            if (!s.over) return
            watchingRef.current = false; setWatching(false) // #1637 the run ends in your hands
            if (s.score > topScore) {
                topScore = s.score
                try { localStorage.setItem('arcade.tetris.top', String(topScore)) } catch { /* private mode */ }
            }
            overAtRef.current = performance.now()
            finalRef.current = { score: s.score, lines: s.lines, level: s.level, top: topScore, mode: s.mode, complete: s.complete === true }
            setFinalInfo(finalRef.current)
            // #9489: a score that beats the wall's third place (or fills an
            // empty one, and never zero) opens the three-letter entry; the
            // confirm-and-restart key then saves and runs it back in one press.
            const t3 = top3Ref.current
            if (s.score > 0 && (t3.length < 3 || s.score > t3[t3.length - 1].score)) {
                setEntryBoth(() => ({ name: ['A', 'A', 'A'], idx: 0, score: s.score }))
            } else {
                setEntryBoth(() => null)
            }
            setSc('over')
        }

        const startPlay = (level, seed, opts = { mode: 'A', height: 0 }) => {
            lastLevelRef.current = level
            lastOptsRef.current = { mode: opts.mode === 'B' ? 'B' : 'A', height: Math.max(0, Math.min(5, opts.height | 0)), music: opts.music === 0 ? 0 : 1 }
            watchingRef.current = false; setWatching(false) // #1637 a new well starts in your hands
            playPlan = null; playMem = {}; watchSlides = 0
            hideNextRef.current = false // #9489 every fresh well shows NEXT again
            seedCounter = (seedCounter * 1103515245 + 12345) >>> 0
            // #737: honor ?seed=N so a filed feedback report's seed replays this exact world.
            const pin = seed === undefined ? seedFromQuery() : null
            gs = newGame(level, (pin != null ? pin : seed === undefined ? seedCounter : seed) >>> 0, lastOptsRef.current)
            lockFlash = { cells: null, t: 0 }
            wasResting = false
            finalRef.current = null
            setFinalInfo(null)
            setSc('play')
            // #11482 stage 3 — MUSIC TYPE: MUSIC-OFF never raises a bed (and
            // stops any a previous run left up); MUSIC-1 keeps the tempo law.
            if (lastOptsRef.current.music === 0) audioController.stopMusic()
            else {
                audioController.startMusic('tetris')
                audioController.setMusicStep(musicStep(level))
            }
        }
        startPlayRef.current = startPlay // #4265 for the setup screens' START button

        const buildDemo = (level = DEMO_LEVELS[0]) => {
            demo = newGame(level, DEMO_SEED)
            demoMem = {}
            demoPlan = choosePlan(demo)
            // #5998: warm-start — run the sim forward with the planner itself
            // (the same step + driveInput + re-plan the frame loop uses) until
            // the well shows ~DEMO_WARM_LOCKS locks, so the first frame a player
            // sees is a game already in motion — a lived-in stack, a climbing
            // score — instead of a bare board with all-zero HUD. Deterministic:
            // the planner has no RNG, so the warm-start replays exactly.
            for (let t = 0; t < DEMO_WARM_TICKS && demo.locks < DEMO_WARM_LOCKS && !demo.over; t++) {
                step(demo, driveInput(demo, demoPlan, demoMem))
                if (demoPlan && demo.locks !== demoMem.lastLocks && !demo.clearing && !demo.entry) { demoMem = { lastLocks: demo.locks }; demoPlan = choosePlan(demo) }
            }
        }

        // ------------------------------------------------------------ paint ----
        const fieldXY = (r, c) => [FX + c * CELL, FY + r * CELL]

        const paintField = (s, ghost) => {
            ctx.fillStyle = '#000'
            ctx.fillRect(FX - 2, FY - 2, 10 * CELL + 4, 20 * CELL + 4)
            wellLattice(ctx, FX, FY, CELL) // #5604: surface under the blocks, not a void
            ctx.strokeStyle = '#f8f8f8'
            ctx.strokeRect(FX - 2.5, FY - 2.5, 10 * CELL + 5, 20 * CELL + 5)
            ctx.strokeStyle = '#0058f8'
            ctx.strokeRect(FX - 4.5, FY - 4.5, 10 * CELL + 9, 20 * CELL + 9)
            for (let r = 0; r < 20; r++) {
                for (let c = 0; c < 10; c++) {
                    const id = s.board[r * 10 + c]
                    if (id) {
                        const [x, y] = fieldXY(r, c)
                        ctx.drawImage(blockTile(id), x, y, CELL, CELL)
                    }
                }
            }
            if (s.clearing) {
                // The cart's five-step pre-shift flash (#11482 stage 2): the
                // rows blink through five steps while the board is frozen —
                // the sim owns the clock (a step advances on every global
                // frame % 4, the window ends on the fifth). This only paints
                // the step the sim says we are on.
                const a = [0.9, 0.3, 0.75, 0.3, 0.55][Math.min(4, s.clearing.step)]
                ctx.fillStyle = `rgba(248,248,248,${a})`
                for (const r of s.clearing.rows) ctx.fillRect(FX, FY + r * CELL, 10 * CELL, CELL)
            }
            if (lockFlash.cells && lockFlash.t > 0) {
                ctx.fillStyle = lockFlash.t > 4 ? 'rgba(248,248,248,0.95)' : 'rgba(248,248,248,0.5)'
                for (const [r, c] of lockFlash.cells) {
                    if (r < 0 || r >= 20) continue
                    ctx.fillRect(FX + c * CELL, FY + r * CELL, CELL, CELL)
                }
                lockFlash.t--
            }
            if (!s.over && s.cur) {
                for (const [r, c] of cellsOf(s.cur.type, s.cur.rot, s.cur.x, s.cur.y)) {
                    if (r < 0 || r >= 20) continue
                    const [x, y] = fieldXY(r, c)
                    ctx.drawImage(blockTile(s.cur.type + 1), x, y, CELL, CELL)
                }
            }
            void ghost
        }

        const paintPanel = (s) => {
            const X = 176
            const pad = (n, w) => String(n).padStart(w, '0')
            text5(ctx, 'SCORE', X, FY, '#0058f8', 1)
            text5(ctx, pad(s.score, 6), X, FY + 8, scoreFlash > 0 && scoreFlash % 4 < 2 ? '#f8d800' : '#f8f8f8', 2)
            text5(ctx, 'TOP', X, FY + 26, '#0058f8', 1)
            text5(ctx, pad(Math.max(topScore, s.score), 6), X, FY + 34, '#f8f8f8', 2)
            text5(ctx, 'LINES', X, FY + 52, '#0058f8', 1)
            // #4265: B-TYPE prints the REMAINING lines (manual: "decreases
            // from 25"); A shows lines completed.
            text5(ctx, pad(linesRemain(s), 5), X, FY + 60, '#f8f8f8', 2)
            text5(ctx, 'LEVEL', X, FY + 78, '#0058f8', 1)
            text5(ctx, pad(s.level, 3), X, FY + 86, '#f8f8f8', 2)
            if (s.mode === 'B') text5(ctx, `HEIGHT ${s.height}`, X, FY + 98, '#0058f8', 1)
            // #9489: SELECT (pad B face, or S) hides the NEXT window — the
            // cart's own option; the panel simply stops drawing it.
            if (!hideNextRef.current) {
                text5(ctx, 'NEXT', X, FY + 104, '#0058f8', 1)
                ctx.strokeStyle = '#f8f8f8'
                ctx.strokeRect(X - 0.5, FY + 112 - 0.5, 41, 41)
                if (s.next !== undefined && s.next !== null) {
                    const cells = cellsOf(s.next, 0, SPAWN_X, SPAWN_Y)
                    let minC = 9, maxC = 0, minR = 9
                    for (const [r, c] of cells) { minC = Math.min(minC, c); maxC = Math.max(maxC, c); minR = Math.min(minR, r) }
                    const wpx = (maxC - minC + 1) * CELL, hpx = (2 - minR + 1) * CELL
                    const ox = X + 20 - wpx / 2, oy = FY + 112 + 20 - hpx / 2
                    for (const [r, c] of cells) {
                        ctx.drawImage(blockTile(s.next + 1), ox + (c - minC) * CELL, oy + (r - minR) * CELL, CELL, CELL)
                    }
                }
            }
            text5(ctx, 'A:TURN R', X, FY + 160, '#787878', 1)
            text5(ctx, 'B:TURN L', X, FY + 168, '#787878', 1)
            text5(ctx, 'DOWN:DROP', X, FY + 176, '#787878', 1)
        }

        // #4267 — GAME TYPE / LEVEL rendered IN the 256x240 frame: white 3x5
        // block letters, the selected option lit, a blinking pixel cursor —
        // the cartridge's setup language, original art from our own font kit.
        const paintMenu = () => {
            const v = selRef.current
            const blink = Math.floor(performance.now() / 400) % 2 === 0
            const white = '#f8f8f8', dim = '#787878', dimmer = '#585858', cyan = '#00e8f8'
            const cen = (str, scale) => (W - textW(str, scale)) / 2
            ctx.fillStyle = '#000'
            ctx.fillRect(0, 0, W, H)
            if (screenRef.current === 'type') {
                // #11482 — the tap door's label, in the menu's own language:
                // a dim pixel arrow + BACK over the transparent tap target.
                cursorArrow(ctx, 12, 28, 'left', dim)
                text5(ctx, 'BACK', 20, 28, dim, 1)
                text5(ctx, 'GAME TYPE', cen('GAME TYPE', 2), 24, white, 2)
                text5(ctx, 'A-TYPE', cen('A-TYPE', 2), 76, v.type === 'A' ? white : dim, 2)
                text5(ctx, 'ENDLESS - SPEED UP EVERY 10 LINES', cen('ENDLESS - SPEED UP EVERY 10 LINES', 1), 94, v.type === 'A' ? cyan : dimmer, 1)
                text5(ctx, 'B-TYPE', cen('B-TYPE', 2), 116, v.type === 'B' ? white : dim, 2)
                text5(ctx, 'FIXED 25 LINES - SPEED PINNED', cen('FIXED 25 LINES - SPEED PINNED', 1), 134, v.type === 'B' ? cyan : dimmer, 1)
                const selLabel = v.type === 'A' ? 'A-TYPE' : 'B-TYPE'
                const selY = v.type === 'A' ? 76 : 116
                if (blink) cursorArrow(ctx, cen(selLabel, 2) - 9, selY + 2, 'right', white)
                text5(ctx, 'UP/DOWN PICKS', cen('UP/DOWN PICKS', 1), 168, dim, 1)
                text5(ctx, 'SPACE GOES ON  B BACKS OUT', cen('SPACE GOES ON  B BACKS OUT', 1), 180, dim, 1)
            } else if (screenRef.current === 'music') {
                // #11482 stage 3 — MUSIC TYPE: the cart's second setup screen.
                // MUSIC-1 is the pinned Korobeiniki bed (tempo follows level);
                // MUSIC-OFF is the mute. MUSIC-2/-3 stay unpinned (README honest
                // gap) — the menu offers only what is real, never an invented
                // melody wearing the cart's name.
                cursorArrow(ctx, 12, 28, 'left', dim)
                text5(ctx, 'BACK', 20, 28, dim, 1)
                text5(ctx, 'MUSIC TYPE', cen('MUSIC TYPE', 2), 24, white, 2)
                text5(ctx, 'MUSIC-1', cen('MUSIC-1', 2), 76, v.music === 1 ? white : dim, 2)
                text5(ctx, 'KOROBEINIKI - TEMPO FOLLOWS LEVEL', cen('KOROBEINIKI - TEMPO FOLLOWS LEVEL', 1), 94, v.music === 1 ? cyan : dimmer, 1)
                text5(ctx, 'MUSIC-OFF', cen('MUSIC-OFF', 2), 116, v.music === 0 ? white : dim, 2)
                text5(ctx, 'SILENCE UNDER THE WELL', cen('SILENCE UNDER THE WELL', 1), 134, v.music === 0 ? cyan : dimmer, 1)
                const selLabel = v.music === 1 ? 'MUSIC-1' : 'MUSIC-OFF'
                const selY = v.music === 1 ? 76 : 116
                if (blink) cursorArrow(ctx, cen(selLabel, 2) - 9, selY + 2, 'right', white)
                text5(ctx, 'UP/DOWN PICKS', cen('UP/DOWN PICKS', 1), 168, dim, 1)
                text5(ctx, 'SPACE GOES ON  B BACKS OUT', cen('SPACE GOES ON  B BACKS OUT', 1), 180, dim, 1)
            } else {
                // #11482 — same tap-door label as the GAME TYPE screen.
                cursorArrow(ctx, 12, 28, 'left', dim)
                text5(ctx, 'BACK', 20, 28, dim, 1)
                const title = v.type === 'B' ? 'LEVEL / HEIGHT' : 'LEVEL'
                text5(ctx, title, cen(title, 2), 24, white, 2)
                // #9489 heart: A-TYPE can start at level 10-19 — the display
                // shows the real start level, the pill below says why.
                const lvl = `LEVEL ${v.type === 'A' && v.heart ? v.level + 10 : v.level}`
                text5(ctx, lvl, cen(lvl, 2), 64, white, 2)
                if (blink) {
                    cursorArrow(ctx, cen(lvl, 2) - 9, 66, 'left', cyan)
                    cursorArrow(ctx, cen(lvl, 2) + textW(lvl, 2) + 6, 66, 'right', cyan)
                }
                if (v.type === 'A') {
                    const hLabel = v.heart ? 'HEART ON - START 10-19' : 'HEART OFF - START 0-9'
                    text5(ctx, hLabel, cen(hLabel, 1), 116, v.heart ? '#f85888' : dim, 1)
                    text5(ctx, 'A TOGGLES HEART', cen('A TOGGLES HEART', 1), 128, dimmer, 1)
                }
                if (v.type === 'B') {
                    const hLabel = `HEIGHT ${v.height}`
                    text5(ctx, hLabel, cen(hLabel, 2), 104, white, 2)
                    if (blink) {
                        cursorArrow(ctx, cen(hLabel, 2) + textW(hLabel, 2) + 6, 104, 'up', cyan)
                        cursorArrow(ctx, cen(hLabel, 2) + textW(hLabel, 2) + 6, 109, 'down', cyan)
                    }
                    text5(ctx, '25 LINES - PINNED SPEED', cen('25 LINES - PINNED SPEED', 1), 134, cyan, 1)
                    text5(ctx, 'UP/DOWN HEIGHT', cen('UP/DOWN HEIGHT', 1), 176, dim, 1)
                }
                text5(ctx, 'LEFT/RIGHT LEVEL', cen('LEFT/RIGHT LEVEL', 1), 164, dim, 1)
                text5(ctx, 'SPACE STARTS  B BACKS OUT', cen('SPACE STARTS  B BACKS OUT', 1), v.type === 'B' ? 188 : 176, dim, 1)
            }
        }

        // #12066 gap 5: the over screen was the one screen not in the cart's
        // language — a DOM sans-serif overlay sitting on the canvas while
        // attract, play and every menu screen speak the 3x5 font. The ledger
        // is painted in that font now: a veil over the frozen well, the
        // headline in the cart red, the run's ledger, and the blink hint.
        // Draw-only: the restart flow, the 800 ms over-guard and the #9489
        // name-entry handlers (cycleLetter / confirmEntry) are untouched.
        // #12066 gap 2 — the TOP 3! entry form was the last DOM sans-serif
        // screen (bg-black/85 + font-mono + Tailwind letter buttons) sitting
        // over the canvas while attract, play and every menu speak the 3x5
        // font. It is painted in the cart's language now: one plate (gap 3's
        // law), headline and score at scale 2, the live merged table, three
        // letter slots with the cart's blinking cursor box, the OK button in
        // cart green, the hint on the veil. The DOM layer keeps only the
        // transparent tap targets (#4267's menu law), so taps and keys share
        // the same handlers and the data-q hooks stay for the harness.
        const paintEntry = (en) => {
            const g = ENTRY_GEO
            const mid = (str, sc) => Math.round((W - textW(str, sc)) / 2)
            ctx.fillStyle = '#000'
            ctx.fillRect(g.plate.x, g.plate.y, g.plate.w, g.plate.h)
            // The plate's band crosses the side panel (X=176): repaint it at
            // the veil's dim factor — the same law the ledger plate uses.
            ctx.save()
            ctx.globalAlpha = 0.22
            paintPanel(gs)
            ctx.restore()
            text5(ctx, 'TOP 3!', mid('TOP 3!', 2), g.headY, '#f8d800', 2)
            const score = String(en.score).padStart(6, '0')
            text5(ctx, score, mid(score, 2), g.scoreY, '#f8f8f8', 2)
            // The table merges the live initials (the DOM form did the same):
            // the row being typed highlights, the wall stays dim.
            const name = en.name.join('')
            mergeTop3(top3Ref.current, name, en.score).slice(0, 3).forEach((row, i) => {
                const cur = row.name === name && row.score === en.score
                const s = `${i + 1}. ${row.name.padEnd(3, '.')} ${String(row.score).padStart(6, '0')}`
                text5(ctx, s, mid(s, 1), g.rowY[i], cur ? '#f8d800' : '#787878', 1)
            })
            const blink = Math.floor(performance.now() / 450) % 2 === 0
            en.name.forEach((ch, i) => {
                const b = g.slots[i]
                const cur = i === en.idx
                // 1px box borders — fillRect, the cart's line language; the
                // selected slot's box blinks on the cart's 450 ms cursor phase.
                ctx.fillStyle = cur ? (blink ? '#f8d800' : '#787878') : '#787878'
                ctx.fillRect(b.x, b.y, b.w, 1)
                ctx.fillRect(b.x, b.y + b.h - 1, b.w, 1)
                ctx.fillRect(b.x, b.y, 1, b.h)
                ctx.fillRect(b.x + b.w - 1, b.y, 1, b.h)
                text5(ctx, ch, b.x + (b.w - textW(ch, 2)) / 2, b.y + (b.h - 10) / 2, cur ? '#f8d800' : '#f8f8f8', 2)
            })
            ctx.fillStyle = '#00b800'
            ctx.fillRect(g.ok.x, g.ok.y, g.ok.w, 1)
            ctx.fillRect(g.ok.x, g.ok.y + g.ok.h - 1, g.ok.w, 1)
            ctx.fillRect(g.ok.x, g.ok.y, 1, g.ok.h)
            ctx.fillRect(g.ok.x + g.ok.w - 1, g.ok.y, 1, g.ok.h)
            text5(ctx, 'OK', g.ok.x + (g.ok.w - textW('OK', 2)) / 2, g.ok.y + (g.ok.h - 10) / 2, '#00b800', 2)
            const hint = 'TAP LETTERS TO CHANGE - OK SAVES AND RESTARTS'
            text5(ctx, hint, mid(hint, 1), g.hintY, '#787878', 1)
        }

        const paintOver = () => {
            const f = finalRef.current
            if (!f) return
            ctx.fillStyle = 'rgba(0,0,0,0.78)'
            ctx.fillRect(0, 0, W, H)
            if (entryRef.current) { paintEntry(entryRef.current); return } // #12066 gap 2
            const mid = (str, sc) => (W - textW(str, sc)) / 2
            const line = (str, y, color, sc = 1) => text5(ctx, str, mid(str, sc), y, color, sc)
            // #12066 gap 3: the ledger sat straight over the busy dimmed well —
            // grid lines and filled cells bled through the rows at phone
            // exposure. One solid plate (cart language: a single rect) behind
            // the headline and rows keeps the frozen well visible around it
            // while the text reads clean. The blink hint stays outside the
            // plate, over the veil. The rows are one array so the plate can
            // never drift from what gets drawn (incl. the B-TYPE row).
            const rows = [
                ['GAME OVER', 78, '#f80000', 2],
                [`${String(f.score).padStart(6, '0')} - ${f.lines} LINES - LV ${String(f.level).padStart(2, '0')}`, 102, '#f8f8f8', 1],
                ...(f.complete ? [['B-TYPE CLEARED - BONUS PAID', 114, '#00b800', 1]] : []),
                [`TOP ${String(f.top).padStart(6, '0')}`, 126, '#00e8f8', 1],
                [`ENTER / R - LEVEL ${String(lastLevelRef.current).padStart(2, '0')}${lastOptsRef.current.mode === 'B' ? ` H${lastOptsRef.current.height}` : ''}`, 138, '#787878', 1],
            ]
            const wide = Math.max(...rows.map(([s, , , sc]) => textW(s, sc)))
            ctx.fillStyle = '#000'
            ctx.fillRect(Math.round((W - wide) / 2) - 8, 72, wide + 16, 77)
            // The plate's band crosses the side panel (X=176), so the panel is
            // repainted here at the veil's dim factor (1 - 0.78) — same read as
            // everywhere else, and the HUD no longer gets eaten by the plate.
            ctx.save()
            ctx.globalAlpha = 0.22
            paintPanel(gs)
            ctx.restore()
            for (const [s, y, color, sc] of rows) line(s, y, color, sc)
            if (Math.floor(performance.now() / 450) % 2 === 0) line('TAP / PRESS ANY KEY', 164, '#f8f8f8')
        }

        const paint = () => {
            if (screenRef.current === 'type' || screenRef.current === 'music' || screenRef.current === 'level') { paintMenu(); return }
            ctx.fillStyle = '#000'
            ctx.fillRect(0, 0, W, H)
            frameAmbience(ctx, W, H, FX + 5 * CELL, FY + 10 * CELL) // #10619: margin light, corners black
            const s = screenRef.current === 'play' || screenRef.current === 'over' ? gs : demo
            if (!s) return
            const t = s.tick
            artColumn(ctx, 240, 0, H, t)
            artColumn(ctx, 0, 0, H, t + 24)
            text5(ctx, 'TETRIS', FX + (10 * CELL - textW('TETRIS', 3)) / 2, 12, '#00e8f8', 3)
            text5(ctx, '20 ROWS  7 PIECES  NO MERCY', FX, 34, '#787878', 1)
            paintField(s)
            // #12066 gap 3: on the over screen paintOver paints the panel
            // itself (after the ledger plate), at the veil's dim factor.
            if (screenRef.current === 'over') paintOver() // #12066 gap 5
            else paintPanel(s)
            if (toast > 0) {
                ctx.fillStyle = `rgba(248,216,0,${Math.min(1, toast / 30)})`
                text5(ctx, toastMsg, FX + (10 * CELL - textW(toastMsg, 2)) / 2, FY + 70, `rgba(248,216,0,${Math.min(1, toast / 30)})`, 2)
                toast--
            }
            if (scoreFlash > 0) scoreFlash--
        }

        const textW = (str, scale) => String(str).length * 4 * scale - scale

        // ----------------------------------------------------------- frame ----
        const frame = (ts) => {
            raf = requestAnimationFrame(frame)
            if (!last) last = ts
            const ft = Math.min(ts - last, 250)
            last = ts
            if (pausedRef.current) return
            if (contractHoldsLoop()) { acc = 0 }
            else {
                acc += ft
                while (acc >= SIM_MS) {
                    acc -= SIM_MS
                    if (screenRef.current === 'attract' && demo) {
                        step(demo, driveInput(demo, demoPlan, demoMem))
                        if (demo.over) { demoLevel = nextDemoLevel(demoLevel); buildDemo(demoLevel) }
                        else if (demoPlan && demo.locks !== demoMem.lastLocks && !demo.clearing && !demo.entry) { demoMem = { lastLocks: demo.locks }; demoPlan = choosePlan(demo) }
                        handleEvents(demo, false)
                    } else if (screenRef.current === 'play' && gs && !gs.over) {
                        const pad = watchingRef.current ? driveInput(gs, playPlan, playMem) : { ...keys }
                        step(gs, pad)
                        if (watchingRef.current && (pad.left || pad.right)) watchSlides++
                        recordLiveTick([{ left: pad.left, right: pad.right, down: pad.down, a: pad.rot }])
                        // #1637 the same re-plan the attract demo runs: a new
                        // piece means a new decision, taken from LIVE state.
                        if (watchingRef.current && playPlan && gs.locks !== playMem.lastLocks && !gs.clearing && !gs.entry) { playMem = { lastLocks: gs.locks }; playPlan = choosePlan(gs) }
                        const rest = resting(gs)
                        if (rest && !wasResting) audioController.playTone(140, 0.03, 'square', 0.05)
                        wasResting = rest
                        handleEvents(gs, true)
                        finish(gs)
                    }
                }
            }
            paint()
        }

        // ------------------------------------------------------------ input ----
        const ROT_KEYS = new Set(['ArrowUp', 'KeyX', 'Space', 'Enter'])
        const MOVE_KEYS = new Set(['ArrowLeft', 'ArrowRight', 'ArrowDown'])
        const startLevelFor = (code) => {
            const d = code.startsWith('Digit') ? code.slice(5) : code.startsWith('Numpad') ? code.slice(6) : null
            return d !== null && d !== '' && /^[0-9]$/.test(d) ? Number(d) : null
        }

        const onDown = (e) => {
            const code = e.shiftKey && e.code === 'Slash' ? 'Question' : e.code
            if (code === 'Question') {
                if (screenRef.current === 'play') { pausedRef.current = !pausedRef.current; setPaused(pausedRef.current) }
                return
            }
            if (MOVE_KEYS.has(code) || ROT_KEYS.has(code)) e.preventDefault()
            const sc = screenRef.current
            if (sc === 'attract') {
                // #4265: B opens the cartridge setup (GAME TYPE → LEVEL/HEIGHT).
                if (code === 'KeyB') { setSc('type'); return }
                const lvl = startLevelFor(code)
                startPlay(lvl === null ? 0 : lvl)
                return
            }
            if (sc === 'type') {
                // #4267 — arrows/keys and taps share the body's menu helpers
                // (refs only), so the canvas cursor and the blips agree.
                if (code === 'ArrowUp' || code === 'ArrowDown') menuToggleType()
                else if (code === 'Space' || code === 'Enter') menuNext('music')
                else if (code === 'KeyB' || code === 'Escape') menuBack('attract')
                return
            }
            if (sc === 'music') {
                // #11482 stage 3 — MUSIC TYPE: UP/DOWN picks, SPACE goes on,
                // B backs out to GAME TYPE. The tap targets share these helpers.
                if (code === 'ArrowUp' || code === 'ArrowDown') menuToggleMusic()
                else if (code === 'Space' || code === 'Enter') menuNext('level')
                else if (code === 'KeyB' || code === 'Escape') menuBack('type')
                return
            }
            if (sc === 'level') {
                if (code === 'ArrowLeft') menuLevel(-1)
                else if (code === 'ArrowRight') menuLevel(1)
                else if (code === 'ArrowUp') menuHeight(-1)
                else if (code === 'ArrowDown') menuHeight(1)
                else if (code === 'KeyA') menuHeart() // #9489: A toggles HEART (A-TYPE only)
                else if (code === 'Space' || code === 'Enter') { menuStart(); return }
                else if (code === 'KeyB' || code === 'Escape') { menuBack('music'); return }
                return
            }
            if (sc === 'over') {
                if (performance.now() - overAtRef.current < 800) return
                // #9489 TOP SCORE: while the entry is open, letters type the
                // initials and Enter/R/Space confirm-and-restart in one press;
                // the fallback below (any other key -> attract) must not fire.
                const en = entryRef.current
                if (en) {
                    if (code === 'Enter' || code === 'KeyR' || code === 'Space') { confirmEntry(); return }
                    if (/^Key[A-Z]$/.test(code)) {
                        const i = en.idx
                        const name = en.name.slice()
                        name[i] = String.fromCharCode(code.charCodeAt(3)) // KeyA -> 'A'
                        setEntryBoth((v) => ({ ...v, name, idx: (i + 1) % 3 }))
                        sfxMove()
                        return
                    }
                    if (code === 'ArrowLeft') { setEntryBoth((v) => ({ ...v, idx: (v.idx + 2) % 3 })); sfxMove(); return }
                    if (code === 'ArrowRight') { setEntryBoth((v) => ({ ...v, idx: (v.idx + 1) % 3 })); sfxMove(); return }
                    if (code === 'ArrowUp' || code === 'ArrowDown') {
                        const d = code === 'ArrowUp' ? 1 : -1
                        setEntryBoth((v) => {
                            const name = v.name.slice()
                            name[v.idx] = String.fromCharCode(((name[v.idx].charCodeAt(0) - 65 + d + 26) % 26) + 65)
                            return { ...v, name }
                        })
                        sfxMove()
                        return
                    }
                    if (code === 'Escape' || code === 'KeyB') { setEntryBoth(() => null); sfxBack(); setSc('attract'); return }
                    return // anything else: stay in the entry, never a stray restart
                }
                if (code === 'Enter' || code === 'KeyR' || code === 'Space') { startPlay(lastLevelRef.current, undefined, lastOptsRef.current); return }
                setSc('attract'); return
            }
            if (pausedRef.current) return
            // #1637 WATCH: Y seats the planner at any live well state (it
            // re-decides from the board every lock); any driving key takes over.
            if (isWatchKey(e)) {
                if (watchingRef.current) { watchingRef.current = false; setWatching(false); playWatchStop() }
                else if (gs && !gs.over) { watchingRef.current = true; setWatching(true); playWatchStart(); playPlan = choosePlan(gs); playMem = {} }
                return
            }
            // #9489: SELECT (pad B face) or S hides the NEXT window. No return —
            // the takeover line below stops WATCH naturally, since neither key
            // is a watch or chrome key.
            if (code === 'Select' || code === 'KeyS') {
                hideNextRef.current = !hideNextRef.current
                audioController.playTone(hideNextRef.current ? 440 : 660, 0.04, 'square', 0.05)
            }
            // #11468 scout: the cart's B button turns counter-clockwise in
            // play (A / UP / X / SPACE stay clockwise). Menus keep B as BACK;
            // the pad wears it as the B face and SELECT rides the third face.
            if (code === 'KeyB') keys.rotccw = true
            if (watchingRef.current && isTakeoverKey(e)) { watchingRef.current = false; setWatching(false); playWatchStop() }
            if (code === 'ArrowLeft') keys.left = true
            else if (code === 'ArrowRight') keys.right = true
            else if (code === 'ArrowDown') keys.down = true
            else if (ROT_KEYS.has(code)) keys.rot = true
        }
        const onUp = (e) => {
            if (e.code === 'ArrowLeft') keys.left = false
            else if (e.code === 'ArrowRight') keys.right = false
            else if (e.code === 'ArrowDown') keys.down = false
            else if (ROT_KEYS.has(e.code)) keys.rot = false
            else if (e.code === 'KeyB') keys.rotccw = false
        }
        const onPointer = () => {
            const sc = screenRef.current
            if (sc === 'attract') { startPlay(0); return }
            if (sc === 'over') {
                if (performance.now() - overAtRef.current < 800) return
                if (entryRef.current) return // #9489 the entry panel's taps handle themselves (stopPropagation)
                startPlay(lastLevelRef.current, undefined, lastOptsRef.current)
                return
            }
            // #1637 a touch on the well means you want the wheel (the WATCH
            // pill stopPropagations its press; the pad's keys take over too).
            if (sc === 'play' && watchingRef.current) { watchingRef.current = false; setWatching(false); playWatchStop() }
        }

        window.addEventListener('keydown', onDown)
        window.addEventListener('keyup', onUp)
        window.addEventListener('pointerdown', onPointer)

        const resize = () => {
            const r = wrap.getBoundingClientRect()
            if (!r.width || !r.height) return
            let s = fitFill(W, H, r.width - 8, r.height - 60)
            // #12066 gap — crisp device pixels: fitFill's fractional scale (the
            // #739 fill law) rounds the cart's 1px menu strokes unevenly — at
            // 2.75x a 1px stroke lands on 2 or 3 device px and the 3x5 font's
            // 1px gaps smear into ghosts. Snap down to the largest scale whose
            // source pixel is a WHOLE number of device px (k/dpr), so every
            // logical pixel lands on whole device pixels — the fitScale
            // crispness law, applied to this single-canvas path. dpr 2-3 phones
            // keep ~90-97% of the fill; a dpr-1 desktop takes the integer
            // scale the machine itself would run at.
            const dpr = window.devicePixelRatio || 1
            s = Math.max(1, Math.floor(s * dpr + 1e-6) / dpr)
            canvas.style.width = `${W * s}px`
            canvas.style.height = `${H * s}px`
            // #12069 — placement, not scale (fitFill above stays the #739
            // law). A portrait phone width-constrains the frame and leaves
            // dead bands above AND below; the frame floated untied from its
            // controls. portraitAnchor sinks it to the bottom of the band
            // the chrome leaves — onto the pad (play) or the CTA row
            // (attract) — and the slack collects under the chrome instead.
            const cs = getComputedStyle(document.documentElement)
            const sat = parseFloat(cs.getPropertyValue('--sat')) || 0
            const padH = parseFloat(cs.getPropertyValue('--vcpad-h')) || 0
            const bandTop = CHROME_BAND + sat
            const bottom = screenRef.current === 'attract' ? CTA_BAND : padH > 0 ? padH + 6 : 6
            let a = portraitAnchor(r.width, r.height, W * s, H * s, { top: bandTop, bottom })
            // #12066 gap 4 — the pad-less tie. The sink law presumes a bottom
            // control to sit ON: the pad (play) or the CTA row (attract).
            // Over/menu/pause field none — bottom collapses to 6 and the sink
            // parks the frame at the box floor with the dead band ABOVE it
            // (measured, over view 390x844@1: 256x240 frame at y=598 under a
            // 128 band — ~470px of black between chrome and frame). Where no
            // bottom band exists the frame HANGS from the band top instead:
            // it ties to the chrome dock above, the slack collects below.
            // Call-site only — portraitAnchor stays the shared #12069 law
            // (#12321 precedent: fitcanvascheck pins it, games shape insets).
            const sinks = r.height > r.width && r.height - bottom - bandTop > H * s
            if (sinks && bottom <= 6 && a.y - bandTop > 2) a = { x: a.x, y: bandTop }
            canvas.style.position = 'absolute'
            canvas.style.left = `${a.x}px`
            canvas.style.top = `${a.y}px`
            setTapGeom({ x: a.x, y: a.y, s, fh: H * s }) // #4267, #12069 fh: the CTA row rides the frame
        }
        window.addEventListener('resize', resize)

        // #12069 — the pad bar publishes --vcpad-h on documentElement when it
        // mounts/unmounts (screen flips, pad toggles) with no resize event;
        // re-anchor when that attribute moves, or the frame keeps a stale
        // band. documentElement style writes are chrome-level and rare, so
        // this fires on pad changes, not per frame.
        const mo = new MutationObserver(resize)
        mo.observe(document.documentElement, { attributes: true, attributeFilter: ['style'] })

        buildDemo()
        resize()
        raf = requestAnimationFrame(frame)

        // ------------------------------------------------------- DEV hook ----
        // #1200: production-safe feedback state (seed for replay), every build
        exposeFeedbackState(() => ({ tick: gs.tick, score: gs.score, done: !!gs.over, seed: gs.seed, x: gs.cur ? gs.cur.x : -1, y: gs.cur ? gs.cur.y : -1 }))

        if (import.meta.env.DEV) {
            window.__tetrisTest = {
                probe: () => {
                    const s = screenRef.current === 'play' || screenRef.current === 'over' ? gs : demo
                    return {
                        screen: screenRef.current,
                        level: s.level, startLevel: s.startLevel, score: s.score, lines: s.lines,
                        over: s.over, tick: s.tick, locks: s.locks,
                        mode: s.mode, height: s.height, linesRemain: linesRemain(s), complete: s.complete === true,
                        sel: { ...selRef.current },
                        clearing: s.clearing ? { rows: s.clearing.rows, t: s.clearing.t, step: s.clearing.step } : null,
                        entryWin: s.entry ? { t: s.entry.t, lockRow: s.entry.lockRow } : null, // #11482 stage 2: the ARE window
                        next: PIECE_NAMES[s.next], cur: s.cur ? {
                            type: PIECE_NAMES[s.cur.type], rot: s.cur.rot, x: s.cur.x, y: s.cur.y,
                            cells: cellsOf(s.cur.type, s.cur.rot, s.cur.x, s.cur.y),
                        } : null,
                        hash: stateHash(s), topScore,
                        hideNext: hideNextRef.current, // #9489 SELECT prover
                        top3: top3Ref.current, entry: entryRef.current,
                        slides: screenRef.current === 'play' ? watchSlides : 0, // #1637 prover-only slide presses
                        // #4271: the plan the attract demo is driving right now
                        plan: screenRef.current === 'attract' && demoPlan
                            ? { x: demoPlan.x, rot: demoPlan.rot, y: demoPlan.y, via: demoPlan.via } : null,
                        musicStep: audioController.music && audioController.music.playing ? audioController.music.stepDur : null,
                        music: lastOptsRef.current.music, // #11482 stage 3: the active MUSIC TYPE (1 = bed, 0 = MUSIC-OFF)
                    }
                },
                start: (lvl = 0, sd, opts) => startPlay(lvl, sd, opts),
                // #4265: bank 24 B-TYPE lines, row 19 open at column 0, a
                // vertical I parked over the gap — one drop completes the game.
                seedBWin: () => {
                    if (!gs || gs.over || screenRef.current !== 'play' || gs.mode !== 'B') return 'no live B well'
                    gs.board.fill(0)
                    gs.lines = 24
                    for (let c = 1; c < 10; c++) gs.board[19 * 10 + c] = 9
                    gs.cur = { type: 5, rot: 1, x: -2, y: 0 }
                    gs.next = 2
                    gs.g = 0
                    gs.entry = null // #11482 stage 2: a forced piece cancels any open window
                    gs.clearing = null
                    gs.events.length = 0
                    return 'row 19 open at col 0, the I sits above it'
                },
                watching: () => watchingRef.current, // #1637 watchcheck pilot drives these
                // #4271: lay the pocket under a lip in the live attract demo and
                // replan the forced I — the waypoint route must show up in the
                // plan the demo is about to drive (browser-side twin of the
                // tetrischeck fixture; timing pinned to L0).
                seedPocketDemo: () => {
                    if (!demo || screenRef.current !== 'attract' || demo.clearing || demo.entry) return 'no live demo'
                    demo.board.fill(0)
                    for (let c = 0; c <= 4; c++) demo.board[17 * 10 + c] = 5
                    for (let c = 1; c <= 4; c++) demo.board[19 * 10 + c] = 5
                    demo.level = 0
                    demo.startLevel = 0
                    demo.cur = { type: 5, rot: 0, x: SPAWN_X, y: SPAWN_Y }
                    demo.g = 0; demo.dasDir = 0; demo.dasF = 0; demo.softF = 0; demo.prevRot = false
                    demoMem = { lastLocks: demo.locks }
                    demoPlan = choosePlan(demo)
                    return demoPlan && demoPlan.via ? `via x${demoPlan.via.x} y${demoPlan.via.y}` : 'no via'
                },
                watchSfx: watchSfxLog,
                seedClear: (banked = 0) => {
                    if (!gs || gs.over || screenRef.current !== 'play') return 'no live well'
                    gs.board.fill(0)
                    gs.lines = banked
                    for (let c = 0; c <= 5; c++) gs.board[19 * 10 + c] = 1
                    gs.board[18 * 10 + 0] = 2 // marker: must ride the shift down one row
                    gs.cur = { type: 5, rot: 0, x: 6, y: 0 } // horizontal I over cols 6-9
                    gs.next = 2
                    gs.g = 0
                    gs.entry = null // #11482 stage 2: a forced piece cancels any open window
                    gs.clearing = null
                    return 'row 19 waiting for the I (cols 6-9), marker at 18,0'
                },
                seedWatch: () => {
                    // #1637 watchcheck seed: like seedClear but the I sits at SPAWN,
                    // so only SLIDING (thinking) can reach the gap — an idle watcher
                    // drops it onto row 18 and never clears a row. Prover-only.
                    if (!gs || gs.over || screenRef.current !== 'play') return 'no live well'
                    gs.board.fill(0)
                    for (let c = 0; c <= 5; c++) gs.board[19 * 10 + c] = 1
                    gs.board[18 * 10 + 0] = 2
                    gs.cur = { type: 5, rot: 0, x: SPAWN_X, y: SPAWN_Y }
                    gs.next = 2
                    gs.g = 0
                    gs.entry = null // #11482 stage 2: a forced piece cancels any open window
                    gs.clearing = null
                    return 'row 19 needs cols 6-9; the I sits at spawn — only a slide clears it'
                },
                hash: () => (gs ? stateHash(gs) : 0),
            }
            mountDbg({
                title: 'TETRIS',
                getState: () => gs ? [
                    `level=${gs.level} lines=${gs.lines} score=${gs.score} locks=${gs.locks} tick=${gs.tick} over=${gs.over}`,
                    `cur=${gs.cur ? PIECE_NAMES[gs.cur.type] : '(ARE window)'} r${gs.cur ? gs.cur.rot : '-'} @${gs.cur ? gs.cur.x : '-'},${gs.cur ? gs.cur.y : '-'} next=${PIECE_NAMES[gs.next]} rng=${gs.rng}`,
                ] : ['no game'],
                actions: [
                    { label: 'L0', run: () => { startPlay(0); return 'level 0' } },
                    { label: 'L9', run: () => { startPlay(9); return 'level 9' } },
                    { label: 'L18', run: () => { startPlay(18); return 'level 18' } },
                    { label: 'B-TYPE L5 H3', run: () => { startPlay(5, undefined, { mode: 'B', height: 3 }); return 'B-TYPE level 5, height 3 (6 rubble rows)' } },
                    { label: 'FILL ROWS', run: () => {
                        if (!gs || gs.over || screenRef.current !== 'play') return 'no live well'
                        for (let r = 14; r < 20; r++) for (let c = 0; c < 9; c++) gs.board[r * 10 + c] = 2
                        return 'rows 14-19 nine wide, waiting for column 9'
                    } },
                ],
            })
            exposeGame({
                id: 'tetris',
                buttons: ['left', 'right', 'down', 'a', 'b'],
                reset: (seed) => {
                    startPlay(0, seed >>> 0)
                    keys.left = keys.right = keys.down = keys.rot = keys.rotccw = false
                    lockFlash = { cells: null, t: 0 }
                    wasResting = false; toast = 0; scoreFlash = 0
                },
                tick: (pad) => {
                    if (gs.over) { gs.tick += 1; return }
                    step(gs, { left: !!pad.left, right: !!pad.right, down: !!pad.down, rot: !!pad.a, rotccw: !!pad.b })
                    handleEvents(gs, false)
                },
                state: () => ({
                    tick: gs.tick, score: gs.score, done: !!gs.over,
                    seed: gs.seed, level: gs.level, lines: gs.lines, locks: gs.locks,
                    px: gs.cur ? gs.cur.x : -1, py: gs.cur ? gs.cur.y : -1, rot: gs.cur ? gs.cur.rot : 0,
                    hash: stateHash(gs),
                }),
                canvas: () => canvas,
                snapshot: () => JSON.parse(JSON.stringify({ ...gs, board: Array.from(gs.board) })),
                restore: (s) => { gs = { ...s, board: Uint8Array.from(s.board) } },
            })
        }

        return () => {
            unexposeFeedbackState()
            if (import.meta.env.DEV) { if (window.__tetrisTest) delete window.__tetrisTest; unmountDbg(); unexposeGame() }
            startPlayRef.current = null // #4265
            window.removeEventListener('keydown', onDown)
            window.removeEventListener('keyup', onUp)
            window.removeEventListener('pointerdown', onPointer)
            window.removeEventListener('resize', resize)
            mo.disconnect() // #12069
            cancelAnimationFrame(raf)
            audioController.stopMusic()
            canvas.remove()
        }
    }, [])

    const handleResume = () => { setPaused(false); pausedRef.current = false }

    // #4265 — JSX-side helpers for the setup screens. startPlay lives in the
    // loop's closure; the effect hands it to this ref (assignment, not state).
    const startPlayRef = useRef(null)
    const setScState = (s) => { screenRef.current = s; setScreen(s) }
    const startSel = () => {
        const v = selRef.current
        // #9489 heart: A-TYPE with HEART on starts ten levels up (sel.level
        // stays 0-9; the offset is applied here, the only place that starts).
        const lvl = v.type === 'A' && v.heart ? v.level + 10 : v.level
        if (startPlayRef.current) startPlayRef.current(lvl, undefined, { mode: v.type, height: v.height, music: v.music })
    }
    // #4267 — the setup blips and menu actions, shared by the keyboard (inside
    // the loop closure) and the fat tap targets so keys and taps sound alike.
    // Confirm mirrors the in-game level-up pitch (880/1175); move is a blip.
    const sfxMove = () => audioController.playTone(520, 0.03, 'square', 0.05)
    const sfxOk = () => {
        audioController.playTone(880, 0.06, 'square', 0.07)
        setTimeout(() => audioController.playTone(1175, 0.1, 'square', 0.07), 70)
    }
    const sfxBack = () => audioController.playTone(300, 0.05, 'square', 0.05)
    const menuToggleType = () => { setSelBoth((v) => ({ ...v, type: v.type === 'A' ? 'B' : 'A' })); sfxMove() }
    const menuSetType = (t) => {
        if (selRef.current.type === t) return
        setSelBoth((v) => ({ ...v, type: t })); sfxMove()
    }
    const menuLevel = (d) => { setSelBoth((v) => ({ ...v, level: (v.level + d + 10) % 10 })); sfxMove() }
    // #9489: HEART is an A-TYPE option — B's LEVEL screen has no heart row.
    const menuHeart = () => {
        if (selRef.current.type !== 'A') return
        setSelBoth((v) => ({ ...v, heart: !v.heart })); sfxMove()
    }
    // #9489 TOP SCORE entry: tap a letter slot to cycle it, OK confirms (and
    // the run restarts, mirroring the Enter/R/Space key). Both honor the same
    // 800ms over-guard the keyboard branch uses.
    const cycleLetter = (i, d) => {
        setEntryBoth((v) => {
            if (!v) return v
            const name = v.name.slice()
            name[i] = String.fromCharCode(((name[i].charCodeAt(0) - 65 + d + 26) % 26) + 65)
            return { ...v, name, idx: i }
        })
        sfxMove()
    }
    const confirmEntry = () => {
        if (performance.now() - overAtRef.current < 800) return
        const v = entryRef.current
        if (!v) return
        commitTop3(v.name.join(''), v.score)
        setEntryBoth(() => null)
        sfxOk()
        if (startPlayRef.current) startPlayRef.current(lastLevelRef.current, undefined, lastOptsRef.current)
    }
    const menuHeight = (d) => {
        if (selRef.current.type !== 'B') return // the cartridge has no HEIGHT row for A
        setSelBoth((v) => ({ ...v, height: (v.height + d + 6) % 6 })); sfxMove()
    }
    // #11482 stage 3 — the setup chain: GAME TYPE → MUSIC TYPE → LEVEL → play.
    const menuToggleMusic = () => { setSelBoth((v) => ({ ...v, music: v.music === 1 ? 0 : 1 })); sfxMove() }
    const menuSetMusic = (m) => {
        if (selRef.current.music === m) return
        setSelBoth((v) => ({ ...v, music: m })); sfxMove()
    }
    const menuNext = (to) => { sfxOk(); setScState(to) }
    const menuStart = () => { sfxOk(); startSel() }
    const menuBack = (to) => { sfxBack(); setScState(to) }
    // Canvas px -> screen px for the transparent menu buttons (tapGeom is set
    // by resize() in the loop effect; the JSX only renders it once non-null).
    const tapRect = (x, y, w, h) => ({
        left: tapGeom.x + x * tapGeom.s, top: tapGeom.y + y * tapGeom.s,
        width: w * tapGeom.s, height: h * tapGeom.s,
    })
    const play = screen === 'play'

    return (
        <div className="fixed inset-0 bg-black flex items-center justify-center overflow-hidden select-none" style={{ touchAction: 'none' }}>
            <div ref={stageRef} className="absolute inset-0 flex items-center justify-center" />

            {/* #1637 WATCH — the prover stacks the well; any input takes over.
                (pill first in the DOM, #1637: the phone contract wants its window
                clear of the attract block's bottom anchor; z-index keeps the look) */}
            {screen === 'play' && watching && <WatchToast className="absolute z-50 top-[calc(8rem + var(--sat,0px))]" />}
            {screen === 'play' && !paused && (
                <div className="absolute z-50 pointer-events-auto" style={{ top: 'calc(4.75rem + var(--sat, 0px))', right: 'calc(0.75rem + var(--sar, 0px))' }}>
                    <WatchButton on={watching} />
                </div>
            )}

            {screen === 'attract' && (
                <div className="absolute inset-0 bg-black/40 text-center pointer-events-none">
                    {/* #4107 law, restored: the card wraps its own well and never
                        the side panel. A window-centred card is wider than the
                        well at every viewport, so the SCORE/TOP/LINES digits sat
                        behind the copy; tapGeom carries the canvas->screen scale,
                        so the card tracks the well instead. Before the first
                        resize it falls back to the centred card. */}
                    <div
                        className="absolute w-[min(392px,86vw)] bg-black/45 px-4 py-2"
                        style={tapGeom
                            ? {
                                left: tapGeom.x + FX * tapGeom.s,
                                width: 10 * CELL * tapGeom.s,
                                top: tapGeom.y + FY * tapGeom.s + 4,
                                textShadow: '2px 2px 0 #000',
                            }
                            : {
                                left: '50%', top: '50%', transform: 'translate(-50%, -50%)',
                                textShadow: '2px 2px 0 #000',
                            }}
                    >
                        {/* the card is the well's width, so the copy scales with
                            it: 15px at desktop scale, down to 11px on a phone
                            where 15px would wrap six lines into the WATCH pill */}
                        <AttractMessage className={`mb-3 ${ATTRACT_COLORS[atIdx % ATTRACT_TEXTS.length]}`} messages={ATTRACT_TEXTS} onIndex={setAtIdx} style={{ fontSize: `${tapGeom ? Math.min(15, Math.max(11, Math.round(tapGeom.s * 8))) : 15}px`, lineHeight: '1.4' }} />
                        <p className="text-lg font-mono font-bold animate-pulse text-cyan-300">{PRESS}</p>
                    </div>
                </div>
            )}

            {/* #1656 tap: start AND watch; #11482 SETUP door beside it (the
                cart's setup was keyboard-only — a phone never saw half it).
                #12069 — the row rides the frame (tapGeom.fh) instead of a
                free-floating 24% line: on a portrait phone the anchored
                frame sinks onto this band, so button and well read as one
                cluster instead of drifting apart. */}
            {screen === 'attract' && (
                <div className="absolute inset-x-0 z-[70] flex justify-center gap-3 pointer-events-none"
                    style={tapGeom ? { top: tapGeom.y + tapGeom.fh + 10 } : { bottom: '24%' }}>
                    <AttractWatchButton />
                    {/* #11482 — the SETUP pill fires the SAME KeyB the keyboard
                        sends (one path, no drift); stopPropagation keeps the
                        any-tap A-start law underneath. 44pt: the #4267 thumb law. */}
                    <button
                        type="button"
                        data-q="setup"
                        aria-label="Cartridge setup — type, music, level, height, heart"
                        title="cartridge setup — GAME TYPE, MUSIC TYPE, LEVEL, HEIGHT, HEART"
                        className="pointer-events-auto select-none rounded-full border-2 border-white/80 bg-black/80 font-bold tracking-wider text-white transition-all"
                        style={{ minWidth: 112, height: 44, fontSize: 13, padding: '0 16px', touchAction: 'none' }}
                        onPointerDown={(e) => {
                            e.preventDefault()
                            e.stopPropagation()
                            window.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyB', key: 'b', bubbles: true }))
                            window.dispatchEvent(new KeyboardEvent('keyup', { code: 'KeyB', key: 'b', bubbles: true }))
                        }}
                    >
                        SETUP
                    </button>
                </div>
            )}

            {/* #4267 — the cartridge setup is now drawn IN the canvas (see
                paintMenu): white block letters, lit selection, blinking cursor.
                These are the same fat tap targets, made transparent so the two
                layers read as one screen; the pad stays hidden on menus (shell
                law). Keys and taps share the menu helpers, so both blip. */}
            {(screen === 'type' || screen === 'music' || screen === 'level') && tapGeom && (
                <div className="absolute inset-0 z-[65]" style={{ touchAction: 'manipulation' }}>
                    {screen === 'music' ? (
                        <>
                            {/* #11482 stage 3 — the way back out: GAME TYPE, the
                                same law as B/Escape. */}
                            <button type="button" data-q="back" aria-label="Back to GAME TYPE"
                                onPointerDown={(e) => { e.stopPropagation(); menuBack('type') }}
                                style={tapRect(8, 12, 64, 40)} className="absolute bg-transparent" />
                            <button type="button" data-q="music-1" aria-label="MUSIC-1"
                                onPointerDown={(e) => { e.stopPropagation(); menuSetMusic(1) }}
                                style={tapRect(8, 64, 240, 48)} className="absolute bg-transparent" />
                            <button type="button" data-q="music-off" aria-label="MUSIC-OFF"
                                onPointerDown={(e) => { e.stopPropagation(); menuSetMusic(0) }}
                                style={tapRect(8, 104, 240, 48)} className="absolute bg-transparent" />
                            <button type="button" data-q="next" aria-label="OK"
                                onPointerDown={(e) => { e.stopPropagation(); menuNext('level') }}
                                style={tapRect(8, 152, 240, 80)} className="absolute bg-transparent" />
                        </>
                    ) : screen === 'type' ? (
                        <>
                            {/* #11482 — the way back out: the cart's B/Escape law
                                worn as a tap target over the drawn ◀ BACK hint. */}
                            <button type="button" data-q="back" aria-label="Back to attract"
                                onPointerDown={(e) => { e.stopPropagation(); menuBack('attract') }}
                                style={tapRect(8, 12, 64, 40)} className="absolute bg-transparent" />
                            <button type="button" data-q="type-A" aria-label="A-TYPE"
                                onPointerDown={(e) => { e.stopPropagation(); menuSetType('A') }}
                                style={tapRect(8, 64, 240, 48)} className="absolute bg-transparent" />
                            <button type="button" data-q="type-B" aria-label="B-TYPE"
                                onPointerDown={(e) => { e.stopPropagation(); menuSetType('B') }}
                                style={tapRect(8, 104, 240, 48)} className="absolute bg-transparent" />
                            <button type="button" data-q="next" aria-label="OK"
                                onPointerDown={(e) => { e.stopPropagation(); menuNext('music') }}
                                style={tapRect(8, 152, 240, 80)} className="absolute bg-transparent" />
                        </>
                    ) : (
                        <>
                            {/* #11482 — back to MUSIC TYPE, the same law as B/Escape. */}
                            <button type="button" data-q="back" aria-label="Back"
                                onPointerDown={(e) => { e.stopPropagation(); menuBack('music') }}
                                style={tapRect(8, 12, 64, 40)} className="absolute bg-transparent" />
                            <button type="button" data-q="level" aria-label="Level"
                                onPointerDown={(e) => { e.stopPropagation(); menuLevel(1) }}
                                style={tapRect(8, 48, 240, 44)} className="absolute bg-transparent" />
                            {sel.type === 'B' && (
                                <button type="button" data-q="height" aria-label="Height"
                                    onPointerDown={(e) => { e.stopPropagation(); menuHeight(1) }}
                                    style={tapRect(8, 92, 240, 44)} className="absolute bg-transparent" />
                            )}
                            {sel.type === 'A' && (
                                <button type="button" data-q="heart" aria-label="Heart levels"
                                    onPointerDown={(e) => { e.stopPropagation(); menuHeart() }}
                                    style={tapRect(8, 100, 240, 44)} className="absolute bg-transparent" />
                            )}
                            <button type="button" data-q="start" aria-label="Start"
                                onPointerDown={(e) => { e.stopPropagation(); menuStart() }}
                                style={tapRect(8, 152, 240, 80)} className="absolute bg-transparent" />
                        </>
                    )}
                </div>
            )}

            {/* #12066 gap 5: the over ledger is canvas-painted now (paintOver).
                #12066 gap 2: the #9489 TOP SCORE form joined it — the cart's
                three-letter initials table is painted in the 3x5 font (see
                paintEntry / ENTRY_GEO). What is left here is the #4267 menu
                law: the same fat tap targets, made transparent, so the two
                layers read as one screen. Letters cycle, OK saves and restarts;
                keys keep the #9489 handlers (arrows move, Enter/R/Space confirm,
                Escape discards to attract). */}
            {screen === 'over' && finalInfo && entry && tapGeom && (
                <div className="absolute inset-0 z-[70]" style={{ touchAction: 'manipulation' }}>
                    {entry.name.map((ch, i) => (
                        <button key={i} type="button" data-q={`letter-${i}`} aria-label={`Letter ${i + 1}: ${ch}`}
                            onPointerDown={(e) => { e.stopPropagation(); cycleLetter(i, 1) }}
                            style={tapRect(ENTRY_GEO.slotTaps[i].x, ENTRY_GEO.slotTaps[i].y, ENTRY_GEO.slotTaps[i].w, ENTRY_GEO.slotTaps[i].h)}
                            className="absolute bg-transparent" />
                    ))}
                    <button type="button" data-q="name-ok" aria-label="Save name and restart"
                        onPointerDown={(e) => { e.stopPropagation(); confirmEntry() }}
                        style={tapRect(ENTRY_GEO.okTap.x, ENTRY_GEO.okTap.y, ENTRY_GEO.okTap.w, ENTRY_GEO.okTap.h)}
                        className="absolute bg-transparent" />
                </div>
            )}

            {paused && <PauseOverlay game={GAMES.find((g) => g.label === 'TETRIS')} onResume={handleResume} />}
            {/* #11468: the cart's three play buttons — A turns, B turns back,
                SELECT hides the NEXT window. The pad wears all three. */}
            <VirtualControls visible={play && !paused} thirdAction={{ label: 'SELECT', code: 'Select' }} />
        </div>
    )
}

export default TetrisGame
