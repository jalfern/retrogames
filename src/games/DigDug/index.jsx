// DIG DUG — the arcade shell. Everything visible is drawn at runtime from the
// pure sim in ./sim.js at 1:1 on a 288x224 canvas: dirt layers, the carved
// tunnels the sim owns, rocks on their support columns, and the attract demo
// is planner.js's OWN proven run replayed tick-for-tick through real step()
// (the same seeds dugcheck grades: deathless full clear).
//
// Layout: 1. palette + painters 2. fixed-timestep loop (250ms catch-up — the
// heist lesson) 3. input 4. DEV hook + DebugKit 5. React + HUD.

import React, { useEffect, useRef, useState, useCallback } from 'react'
import PauseOverlay from '../../components/PauseOverlay'
import VirtualControls from '../../components/VirtualControls'
import WatchButton, { WatchToast, AttractWatchButton } from '../../components/WatchButton'
import { isWatchKey, isTakeoverKey, playWatchStart, playWatchStop, watchSfxLog, WATCH_ATTRACT_HINT } from '../../utils/watch'
import { cycleAttract } from '../../utils/attractLines'
import { GAMES } from '../../config/games'
import { audioController } from '../../utils/AudioController'
import { mountDbg, unmountDbg } from '../../utils/DebugKit'
import { exposeGame, unexposeGame, contractHoldsLoop, exposeFeedbackState, unexposeFeedbackState, seedFromQuery } from '../../utils/gameContract'
import { W, H, CELL, COLS, AIR_TOP, DIRT_TOP, DIRT_BOT, FLOOR_ROW, FIELD_Y0, LAYERS, layerOf, roundAt, roundName } from './levels.js'
import { makeGame, step, stateHash, CFG } from './sim.js'
import { plan, decide } from './planner.js'

const SIM_MS = 1000 / 60
let proven = null
const provenRun = () => { if (!proven) proven = plan(0); return proven }

const cx = (c) => c * CELL + CELL / 2
const cy = (r) => FIELD_Y0 + r * CELL + CELL / 2

const DigDugGame = () => {
    const stageRef = useRef(null)
    const [screen, setScreen] = useState('attract')
    const [paused, setPaused] = useState(false)
    const screenRef = useRef('attract')
    const pausedRef = useRef(false)
    const overAtRef = useRef(0)
    const [watching, setWatching] = useState(false) // #1637 WATCH: the prover digs the round
    const watchingRef = useRef(false)
    const setMode = useCallback((m) => { screenRef.current = m; setScreen(m) }, [])
    const board = () => { try { return JSON.parse(localStorage.getItem('digdug.board') || '[]') } catch { return [] } }

    useEffect(() => {
        const wrap = stageRef.current
        if (!wrap) return undefined
        const canvas = document.createElement('canvas')
        canvas.dataset.digdugStage = '1'
        canvas.width = W; canvas.height = H
        canvas.className = 'block w-full h-full'
        canvas.style.imageRendering = 'pixelated'
        canvas.style.touchAction = 'none'
        wrap.appendChild(canvas)
        const ctx = canvas.getContext('2d')
        ctx.imageSmoothingEnabled = false

        let gs = makeGame(0)
        let raf = 0, last = 0, acc = 0
        let demoAt = 0, toast = 0, toastMsg = '', shake = 0, walkNote = 0, tintT = 0
        let sashAmp = 0
        const keys = { l: false, r: false, u: false, d: false, fEdge: false }
        const evLog = []
        const parts = []
        const pops = []

        const say = (m, ticks = 110) => { if (screenRef.current === 'attract') return; toastMsg = m; toast = ticks }
        const pop = (px, py, msg, col) => { if (screenRef.current === 'attract') return; pops.push({ x: px, y: py, t: 0, msg, col: col || '#ffd23f' }) }
        const burst = (px, py, n, col, s = 2) => {
            for (let i = 0; i < n; i++) {
                const a = Math.random() * Math.PI * 2, sp = 0.6 + Math.random() * 2.4
                parts.push({ x: px, y: py, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, t: 0, col, s })
            }
        }

        const handleEvents = (evts) => {
            for (const e of evts) evLog.push({ ...e, tick: gs.tick })
            if (evLog.length > 240) evLog.splice(0, evLog.length - 240)
            for (const e of evts) {
                if (e.type === 'dig') { audioController.playNoise(0.03, 0.035); burst(e.col * CELL + 8, FIELD_Y0 + e.row * CELL + 8, 4, LAYERS[e.layer], 3) }
                else if (e.type === 'harpoon') audioController.playSweep(900, 300, 0.06, 'square', 0.04)
                else if (e.type === 'hook') { audioController.playSweep(240, 520, 0.1, 'square', 0.06) }
                else if (e.type === 'puff') { audioController.playSweep(300 + e.stage * 140, 380 + e.stage * 180, 0.07, 'square', 0.07) }
                else if (e.type === 'pumpKill') { say(`+${e.pts}`); pop(e.x, e.y, `+${e.pts}`); audioController.playNoise(0.08, 0.08); audioController.playSweep(600, 1400, 0.2, 'square', 0.08); burst(e.x, e.y, 10, '#ffd23f') }
                else if (e.type === 'deflate') audioController.playSweep(420 - (3 - e.stage) * 60, 260, 0.08, 'triangle', 0.05)
                else if (e.type === 'rockWarn') audioController.playTone(160, 0.06, 'square', 0.05)
                else if (e.type === 'rockFall') audioController.playNoise(0.12, 0.06)
                else if (e.type === 'rockKill') { say(`CRUSHED +${e.pts}`); pop(e.x, e.y, `+${e.pts}`); audioController.playNoise(0.14, 0.09); burst(e.x, e.y, 12, '#cfd8ff') }
                // landing: low rumble under a debris noise bed, not one tone
                else if (e.type === 'rockLand') { shake = 6; audioController.playNoise(0.22, 0.1); audioController.playTone(55, 0.26, 'sine', 0.1) }
                else if (e.type === 'veggieSpawn') audioController.playSweep(520, 980, 0.2, 'triangle', 0.06)
                else if (e.type === 'veggieGone') audioController.playSweep(520, 160, 0.22, 'sine', 0.05)
                // pickup jingle: rising three, not one sweep
                else if (e.type === 'veggie') { say(`VEGGIE +${e.pts}`); pop(e.col * CELL + 8, FIELD_Y0 + e.row * CELL + 8, `+${e.pts}`); audioController.playTone(660, 0.08, 'square', 0.07); audioController.playTone(880, 0.08, 'square', 0.07, 0.08); audioController.playTone(1100, 0.14, 'square', 0.07, 0.16) }
                else if (e.type === 'tell') audioController.playSweep(150, 640, 0.34, 'sawtooth', 0.045)
                else if (e.type === 'fire') audioController.playNoise(0.3, 0.05)
                else if (e.type === 'flee') { say('LAST ONE RUNS!'); tintT = 60 }
                // #12615 — the cabinet docks the kill's potential points: a red
                // delta at the exit corner and a down-sweep, against the flee's
                // warm flash. No pop when the floor ate the penalty (score 0).
                else if (e.type === 'escaped') {
                    say('IT ESCAPED!')
                    if (e.pts > 0) { pop(e.x, e.y, `-${e.pts}`, '#ff5d2f'); audioController.playSweep(880, 220, 0.28, 'square', 0.07) }
                }
                else if (e.type === 'death') { say('LOST!'); audioController.playDeath(); shake = 8 }
                else if (e.type === 'roundClear') { say(`${roundName(e.round)} CLEAR +${e.pts}`); audioController.playTone(523, 0.12, 'square', 0.08); audioController.playTone(659, 0.12, 'square', 0.08, 0.12); audioController.playTone(784, 0.22, 'square', 0.08, 0.24) }
                // the beat that drops the READY board and starts the dig
                else if (e.type === 'round') { say(roundName(gs.round)); audioController.playTone(660, 0.07, 'square', 0.07); audioController.playTone(880, 0.1, 'square', 0.07, 0.07) }
                else if (e.type === '1up') { say('1UP!'); audioController.playSweep(440, 1760, 0.5, 'square', 0.08) }
                // the milestone, not the end (#10871): round 3 cleared is the
                // arcade's "THE DIG IS DONE" moment — celebrate, then the dig goes
                // endless. Toast outlasts the pause, fanfare climbs, confetti pops.
                else if (e.type === 'win') {
                    say('THE DIG IS DONE!', 260)
                    audioController.playSweep(220, 1760, 0.9, 'square', 0.1)
                    audioController.playTone(523, 0.14, 'square', 0.08, 0.15); audioController.playTone(659, 0.14, 'square', 0.08, 0.29)
                    audioController.playTone(784, 0.14, 'square', 0.08, 0.43); audioController.playTone(1046, 0.3, 'square', 0.09, 0.57)
                    shake = 10
                    const p = gs.player
                    for (let i = 0; i < 18; i++) {
                        const a = (Math.PI * 2 * i) / 18 + Math.random() * 0.3
                        const sp = 1 + Math.random() * 1.6
                        parts.push({ x: p.x, y: p.y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 0.6, t: 0, col: ['#5dff8f', '#ffd23f', '#e9f7ff'][i % 3], s: 2 })
                    }
                }
            }
        }

        // every finished run makes the board — endless digs are scored by depth,
        // so a run that ended on round 40 belongs next to one that ended on 3
        const finish = () => {
            localStorage.setItem('digdug.board', JSON.stringify([...board(), { score: gs.score, round: gs.round + 1, date: new Date().toISOString().slice(2, 10) }].sort((a, b) => b.score - a.score).slice(0, 8)))
            overAtRef.current = performance.now()
            setMode('over')
        }

        // Dirt spray while the pump works a cell (ART.md rules 2+5): the sim's
        // dig event only fires when the cell pops, so the 8-20 tick dig itself
        // needs its own feed. One grain every 3 ticks off the dirt face, kicked
        // back over the digger (up-and-back for sideways, away-from-the-hole for
        // vertical). Visual only — reads digT, never touches the sim.
        const sprayDig = () => {
            const p = gs.player
            if (p.deadT > 0 || p.digT <= 0 || gs.tick % 3 !== 0) return
            const dx = p.dir[0], dy = p.dir[1]
            const r = Math.floor((p.y - FIELD_Y0) / CELL), c = Math.floor(p.x / CELL)
            const tr = r + dy, tc = c + dx
            const lay = gs.dirt[tr] && gs.dirt[tr][tc] ? layerOf(tr) : layerOf(r)
            parts.push({
                x: p.x + dx * 7, y: p.y + dy * 7,
                vx: dx !== 0 ? -dx * (0.4 + Math.random()) : (Math.random() - 0.5) * 1.2,
                vy: dy !== 0 ? -dy * (0.5 + Math.random() * 0.9) : -(0.3 + Math.random() * 1.1),
                t: 0, col: LAYERS[lay], s: 2,
            })
        }

        const doSim = (inp) => {
            step(gs, inp)
            sprayDig()
            handleEvents(gs.events.splice(0))
            if (gs.end) finish()
        }

        const tickDemo = () => {
            const run = provenRun()
            if (demoAt >= run.script.length) { gs = makeGame(0); demoAt = 0; return }
            doSim(run.script[demoAt++])
            if (gs.end) { gs = makeGame(0); demoAt = 0 }
        }

        const doFrameSim = () => {
            const sc = screenRef.current
            if (sc === 'attract') { tickDemo(); return }
            if (sc !== 'play') return
            // #1637 WATCH: the tunnelling prover digs in your boots — the same
            // decide() dugcheck grades, reading the live tunnels every tick.
            if (watchingRef.current) doSim(decide(gs))
            else doSim({ left: keys.l, right: keys.r, up: keys.u, down: keys.d, fire: keys.fEdge })
            keys.fEdge = false
        }

        // ---------------------------------------------------------------- paint ----
        const text = (s, x, y, size, col, glow) => {
            ctx.font = `bold ${size}px monospace`
            ctx.textAlign = 'center'
            if (glow) { ctx.shadowColor = col; ctx.shadowBlur = glow }
            ctx.fillStyle = col
            ctx.fillText(s, x, y)
            ctx.shadowBlur = 0
        }
        const hash2 = (a, b) => {
            let h = (a * 374761393 + b * 668265263) >>> 0
            h = ((h ^ (h >>> 13)) * 1274126177) >>> 0
            return (h ^ (h >>> 16)) >>> 0
        }
        const shade = (hex, mult) => {
            const n = parseInt(hex.slice(1), 16)
            const r = Math.min(255, Math.round(((n >> 16) & 255) * mult))
            const g = Math.min(255, Math.round(((n >> 8) & 255) * mult))
            const b = Math.min(255, Math.round((n & 255) * mult))
            return `rgb(${r},${g},${b})`
        }
        // One dirt cell's paint, shared by drawDirt and drawRock (#6629): the
        // sim empties a held rock's cell so it can fall, and the rock re-paints
        // it as earth while it sits there — same hash, so the speckle grain and
        // strata seam continue across the cell boundary instead of notching.
        const paintDirtCell = (r, c) => {
            const x = c * CELL, y = FIELD_Y0 + r * CELL
            const base = LAYERS[layerOf(r)]
            ctx.fillStyle = base
            ctx.fillRect(x, y, CELL, CELL)
            // speckle grain: two shades of the stratum hue, deterministic.
            // #7095: sparse 1px speckles read as flat wallpaper — deeper
            // layers get more grain so the mass reads as dug earth.
            // #12782: every third speckle is a 2x2 clump with a lit crown
            // (dark chip) or shadowed base (light chip), so the grain
            // crumbles like earth instead of sprinkling like pepper.
            const speckles = 8 + layerOf(r) * 2
            for (let i = 0; i < speckles; i++) {
                const hh = hash2(c * 16 + i * 3, r + 11)
                const dark = hh & 1
                ctx.fillStyle = dark ? shade(base, 0.66) : shade(base, 1.26)
                // >>> not >>: hash2 returns a uint32, and the signed
                // shift went negative for hh >= 2^31 — the speckle then
                // landed up to 14px above its cell, floating in the air
                // band (#5852).
                const px = x + (hh % (CELL - 2)), py = y + ((hh >>> 4) % (CELL - 2))
                if (i % 3 === 2) {
                    ctx.fillRect(px, py, 2, 2)
                    ctx.fillStyle = dark ? shade(base, 1.26) : shade(base, 0.66)
                    ctx.fillRect(px, dark ? py : py + 1, 2, 1)
                } else {
                    ctx.fillRect(px, py, 1, 1)
                }
            }
            // embedded pebbles: a dark 2x2 chip and a light 2x1 chip per
            // cell, per-cell deterministic — the ground carries texture,
            // not just fills (docs/ART.md rule 3). #12782: each chip
            // carries a 1px shadow side so it sits IN the earth, not on it.
            const ph = hash2(c * 4 + 7, r * 3 + 1)
            const bx = x + (ph % (CELL - 3)), by = y + ((ph >>> 5) % (CELL - 3))
            ctx.fillStyle = shade(base, 0.55)
            ctx.fillRect(bx, by, 2, 2)
            ctx.fillStyle = shade(base, 0.42)
            ctx.fillRect(bx, by + 2, 2, 1)
            const pl = hash2(c * 4 + 13, r * 3 + 2)
            const lx = x + (pl % (CELL - 2)), ly = y + ((pl >>> 5) % (CELL - 2))
            ctx.fillStyle = shade(base, 1.34)
            ctx.fillRect(lx, ly, 2, 1)
            ctx.fillStyle = shade(base, 0.66)
            ctx.fillRect(lx, ly + 1, 2, 1)
            // grass surface cap on the farm's topsoil row (#5848):
            // the dirt must read as dug earth under a grass horizon,
            // and a dug hole takes its grass with it
            if (r === DIRT_TOP) {
                ctx.fillStyle = '#3f9c3a'
                ctx.fillRect(x, y, CELL, 3)
                ctx.fillStyle = '#6cc457'
                ctx.fillRect(x, y, CELL, 1)
            }

        }
        const drawDirt = () => {
            // Flat sediment bands (#5510): the mass must read as one dug-able
            // earth, not as beveled tile. Per-cell gradients, mortar seams and
            // column shading turned the strata into a pool wall; the era read is
            // flat saturated bands with sparse speckle grain and a crisp seam
            // where one layer meets the next.
            for (let r = DIRT_TOP; r <= DIRT_BOT; r++) {
                for (let c = 0; c < COLS; c++) {
                    if (!gs.dirt[r][c]) continue
                    paintDirtCell(r, c)
                }
            }
            // strata seam: one crisp dark line at each layer change,
            // wandering ±1px per column off a per-column hash — a ruled
            // line reads as a tile edge, a wandering one reads as geology
            // (#12782). Pixel-level offset (not cell-row snapping, which
            // dashed the line): the boundary steps one pixel per column.
            // Still #5510's flat bands: no gradients, no column shading.
            // The wobble stays inside the dirt rows (boundaries 5/7/9 ± 1),
            // so the grass cap never takes a notch, and a dug cell skips
            // its share so shafts stay open notches.
            ctx.fillStyle = 'rgba(0,0,0,0.40)'
            for (let c = 0; c < COLS; c++) {
                for (let b = DIRT_TOP + 1; b <= DIRT_BOT; b++) {
                    if (layerOf(b) === layerOf(b - 1)) continue
                    const row = b + ((hash2(c * 7 + 31, b * 3 + 5) % 3) - 1)
                    if (!gs.dirt[row][c]) continue
                    ctx.fillRect(c * CELL, FIELD_Y0 + b * CELL + (row - b), CELL, 1)
                }
            }
            ctx.fillStyle = '#0b0b1c'
            ctx.fillRect(0, FIELD_Y0 + (FLOOR_ROW) * CELL - 4, W, 4)
        }
        // Tunnel walls (#8169): a dug cell used to be an unpainted void with
        // hard square corners — passages read punched-out, and the digger
        // floated in a black maze. Now the cavity warms one step off space-
        // black, every corner the pump rounds gets a fillet, and the dirt-
        // facing edges carry a faint lit cut face. Two corner primitives:
        // an air cell with dirt on both sides at a corner gets a dirt wedge
        // (the 270° room corner), and a dirt cell with air on both sides at
        // a corner gets its tip carved back by a concave arc (the 90° bump
        // where one wall meets another, e.g. shaft meeting side passage).
        // Pure paint: reads gs.dirt, never touches the sim.
        const FILLET = 6
        const CAVE = '#171126'
        const rockHeld = (r, c) => gs.rocks.some((k) => (k.state === 'held' || k.state === 'warn') && k.row === r && k.col === c)
        const airAt = (r, c) => r >= AIR_TOP && r <= DIRT_BOT && c >= 0 && c < COLS && !gs.dirt[r][c] && !rockHeld(r, c)
        const wAt = (k) => FILLET - Math.round(Math.sqrt(FILLET * FILLET - (FILLET - k) * (FILLET - k)))
        const drawTunnelWalls = () => {
            for (let r = DIRT_TOP; r <= DIRT_BOT; r++) {
                for (let c = 0; c < COLS; c++) {
                    const x = c * CELL, y = FIELD_Y0 + r * CELL
                    if (gs.dirt[r][c]) {
                        // dirt-side carve: round the tip where two dug edges meet
                        const aUp = airAt(r - 1, c), aDn = airAt(r + 1, c), aLf = airAt(r, c - 1), aRt = airAt(r, c + 1)
                        if (!aUp && !aDn && !aLf && !aRt) continue
                        ctx.fillStyle = CAVE
                        if (aUp && aLf) for (let k = 0; k < FILLET; k++) { const w = wAt(k); if (w > 0) ctx.fillRect(x, y + k, w, 1) }
                        if (aUp && aRt) for (let k = 0; k < FILLET; k++) { const w = wAt(k); if (w > 0) ctx.fillRect(x + CELL - w, y + k, w, 1) }
                        if (aDn && aLf) for (let k = 0; k < FILLET; k++) { const w = wAt(k); if (w > 0) ctx.fillRect(x, y + CELL - 1 - k, w, 1) }
                        if (aDn && aRt) for (let k = 0; k < FILLET; k++) { const w = wAt(k); if (w > 0) ctx.fillRect(x + CELL - w, y + CELL - 1 - k, w, 1) }
                        continue
                    }
                    if (rockHeld(r, c)) continue // the dome re-paints its cell as earth (#6629)
                    // cavity: warm dark earth-shadow, not the cool void outside
                    ctx.fillStyle = CAVE
                    ctx.fillRect(x, y, CELL, CELL)
                    // dirt-side flags: the rim and the wedge live on the edges
                    // that face dirt — the cut face, not the open passage
                    const dUp = r - 1 >= DIRT_TOP && gs.dirt[r - 1][c] && !rockHeld(r - 1, c)
                    const dLf = c > 0 && gs.dirt[r][c - 1] && !rockHeld(r, c - 1)
                    const dRt = c < COLS - 1 && gs.dirt[r][c + 1] && !rockHeld(r, c + 1)
                    const dDn = r + 1 <= DIRT_BOT && gs.dirt[r + 1][c] && !rockHeld(r + 1, c)
                    // lit cut faces: brightest under the sky, faint on the sides,
                    // none on the floor — the earth overhead catches the light
                    const face = (mult, a, col) => { ctx.globalAlpha = a; ctx.fillStyle = shade(col, mult); ctx.globalAlpha = 1 }
                    if (dUp) { face(1.22, 0.22, LAYERS[layerOf(r - 1)]); ctx.fillRect(x, y, CELL, 1) }
                    if (dLf) { face(1.15, 0.12, LAYERS[layerOf(r)]); ctx.fillRect(x, y, 1, CELL) }
                    if (dRt) { face(1.15, 0.12, LAYERS[layerOf(r)]); ctx.fillRect(x + CELL - 1, y, 1, CELL) }
                    // room-corner wedges: an air cell corner with dirt on both
                    // sides gets the wall's own stratum rounding the bump off
                    const top = LAYERS[layerOf(r - 1)]
                    const bot = LAYERS[layerOf(r)]
                    const corner = (col, tx, ty, dirY) => {
                        ctx.fillStyle = col
                        for (let k = 0; k < FILLET; k++) { const w = wAt(k); if (w > 0) ctx.fillRect(tx, ty + dirY * k, w, 1) }
                    }
                    if (dUp && dLf) corner(top, x, y, 1)
                    if (dUp && dRt) corner(top, x + CELL - FILLET, y, 1)
                    if (dDn && dLf) corner(bot, x, y + CELL - 1, -1)
                    if (dDn && dRt) corner(bot, x + CELL - FILLET, y + CELL - 1, -1)
                }
            }
        }
        const drawRock = (k) => {
            const held = k.state === 'held' || k.state === 'warn'
            const x = k.col * CELL, yBase = held ? cy(k.row) : k.y
            const squash = k.state === 'land' ? (12 - k.squash) * 0.4 : 0
            const y0 = yBase + squash
            // #6629: the boulder fills its cell and sits *in* the dirt. The sim
            // empties a rock's cell so it can fall; a crown arc + skirt left
            // that cleared half as a black hole under every rock, and a bare
            // stepped dome over the void still notched black at its corners.
            // While held, the cell renders as earth again (paintDirtCell, same
            // speckle hash), so the dome's corners meet dirt like the original's
            // embedded boulder; once released, the cell belongs to the tunnel
            // the rock is cutting.
            if (held) paintDirtCell(k.row, k.col)
            // stepped pixel dome: stacked rows widening to the cell, four
            // chamfered corners. At 1px scale the steps read as rounding.
            ctx.fillStyle = '#8d99b5'
            ctx.fillRect(x + 5, y0 - 8, 6, 1)
            ctx.fillRect(x + 3, y0 - 7, 10, 1)
            ctx.fillRect(x + 2, y0 - 6, 12, 1)
            ctx.fillRect(x + 1, y0 - 5, 14, 1)
            ctx.fillRect(x, y0 - 4, CELL, 11)
            ctx.fillRect(x + 1, y0 + CELL / 2 - 1, CELL - 2, 1)
            // weight and light: dark underside, lit crown slope — a boulder
            // with mass, not a crate with stripe decals
            ctx.fillStyle = '#5b6884'
            ctx.fillRect(x, y0 + 4, CELL, 3)
            ctx.fillRect(x + 1, y0 + CELL / 2 - 1, CELL - 2, 1)
            ctx.fillStyle = '#c9d4ea'
            ctx.fillRect(x + 5, y0 - 8, 3, 1)
            ctx.fillRect(x + 4, y0 - 7, 3, 1)
            ctx.fillRect(x + 3, y0 - 6, 2, 1)
            // stone grain (#10169): the dome was one flat hue sitting beside
            // the earth's speckle grain — ART.md bar 3 (texture, not flat
            // fills). Seeded speckles + two fracture chips in the stone's own
            // shades keep the dome in the frame's grain language; the regular
            // stripe bands never come back. Pure paint: reads k.col/k.row only.
            const rh = hash2(k.col * 31 + 5, k.row * 7 + 3)
            for (let i = 0; i < 10; i++) {
                const hh = hash2(rh + i * 17, k.row + i * 5)
                ctx.fillStyle = hh & 1 ? '#77839f' : '#a2aec8'
                ctx.fillRect(x + 1 + (hh % (CELL - 2)), y0 - 4 + ((hh >>> 4) % 11), 1, 1)
            }
            ctx.fillStyle = '#5b6884'
            ctx.fillRect(x + 3 + (rh % 8), y0 - 5 + ((rh >>> 6) % 3), 2, 1)
            ctx.fillRect(x + 9 + ((rh >>> 9) % 5), y0 - 1 + ((rh >>> 13) % 5), 2, 1)
            if ((k.state === 'warn' || k.state === 'fall') && (gs.tick >> 2) % 2 === 0) {
                ctx.fillStyle = '#ffd23f'
                ctx.fillRect(x + CELL / 2 - 1, yBase - CELL - 4, 2, 3)
            }
        }
        const drawVeggie = (v) => {
            if (!v.live || v.taken) return
            // last two seconds blink — the original's items simply vanish;
            // the blink is the warning, not a clock
            if (v.ttl <= CFG.veggieWarn && (gs.tick >> 3) % 2 === 0) return
            const x = cx(v.col), y = cy(v.row) + Math.sin((gs.tick + v.bob * 9) / 22)
            ctx.fillStyle = '#ff8a3f'
            ctx.beginPath(); ctx.moveTo(x - 4, y - 4); ctx.lineTo(x + 4, y - 4); ctx.lineTo(x, y + 7); ctx.closePath(); ctx.fill()
            ctx.fillStyle = '#5dff8f'
            ctx.fillRect(x - 3, y - 7, 2, 3); ctx.fillRect(x + 1, y - 7, 2, 3)
        }
        const drawPlayer = () => {
            const p = gs.player
            if (p.deadT > 0) {
                // Death beat (ART.md rule 2 — hurt is a pose, not a poof; the
                // old single ring read as a stray blob in the sky band): the
                // digger staggers with the pump wrenched overhead, the wrench
                // drops and bounces, the suit folds to the knees and the dome
                // tips off, then shards and the flash ring settle. Everything
                // reads from deadT; the sim only counts it down (the 'death'
                // event owns the shake and the cry).
                const t = (90 - p.deadT) / 90
                if (t < 0.34) {
                    // stagger: two-tone flash on a 4-tick cadence, 1px sway,
                    // pump gun wrenched up over the dome
                    const fl = (gs.tick >> 2) % 2 === 0
                    const sw = fl ? 1 : -1
                    ctx.fillStyle = fl ? '#ffffff' : '#2a5fd0'
                    ctx.fillRect(p.x - 4 + sw, p.y - 3, 8, 8)
                    ctx.fillStyle = fl ? '#ffffff' : '#e9f7ff'
                    ctx.beginPath(); ctx.arc(p.x + sw, p.y - 4, 5, Math.PI, 0); ctx.fill()
                    ctx.fillRect(p.x - 5 + sw, p.y - 4, 10, 2)
                    ctx.fillStyle = '#0b0b1c'
                    ctx.fillRect(p.x + (sw > 0 ? 1 : -3) + sw, p.y - 3, 2, 2)
                    ctx.fillStyle = '#9fb0d0'
                    ctx.fillRect(p.x + 3 + sw, p.y - 12, 2, 7)
                    ctx.fillStyle = '#e9f7ff'
                    ctx.fillRect(p.x + 2 + sw, p.y - 14, 4, 2)
                } else {
                    // fold: the suit sinks to the knees, the dome tips off to
                    // the side and keeps its eye slit
                    const fold = Math.min(1, (t - 0.34) / 0.22)
                    const h = 8 - fold * 5
                    ctx.fillStyle = '#2a5fd0'
                    ctx.fillRect(p.x - 4, p.y + 5 - h, 8, h)
                    ctx.fillStyle = '#e9f7ff'
                    ctx.beginPath(); ctx.arc(p.x - 7, p.y + 3, 4, Math.PI * 0.5, Math.PI * 1.5); ctx.fill()
                    ctx.fillStyle = '#0b0b1c'
                    ctx.fillRect(p.x - 8, p.y + 2, 2, 2)
                }
                // the wrenched pump falls and bounces once where it lands
                if (t >= 0.34) {
                    const ft = (t - 0.34) / 0.66
                    const fy = Math.min(p.y + 4, p.y - 12 + ft * ft * 64)
                    const bounce = ft > 0.55 && ft < 0.75 ? -Math.sin(((ft - 0.55) / 0.2) * Math.PI) * 3 : 0
                    ctx.fillStyle = '#9fb0d0'
                    ctx.fillRect(p.x + 6, fy + bounce, 2, 5)
                    ctx.fillStyle = '#e9f7ff'
                    ctx.fillRect(p.x + 5, fy + bounce + 4, 4, 2)
                }
                // shards: six deterministic specks of suit, dome and sash fly
                // out and settle (ART.md rule 2 — settles after the motion)
                if (t > 0.5) {
                    const st = (t - 0.5) / 0.5
                    for (let i = 0; i < 6; i++) {
                        const ang = i * 1.047 + 0.5
                        const d = st * 18
                        ctx.globalAlpha = 1 - st
                        ctx.fillStyle = ['#2a5fd0', '#e9f7ff', '#ffd23f'][i % 3]
                        ctx.fillRect(p.x + Math.cos(ang) * d - 1, p.y + Math.sin(ang) * d * 0.5 + st * st * 14 - 1, 2, 2)
                        ctx.globalAlpha = 1
                    }
                }
                // the flash ring closes the beat instead of being the whole of it
                if (t > 0.55) {
                    const rt = (t - 0.55) / 0.45
                    ctx.fillStyle = '#e9f7ff'
                    ctx.beginPath(); ctx.arc(p.x, p.y, 6 + rt * 14, 0, Math.PI * 2); ctx.globalAlpha = (1 - rt) * 0.8; ctx.fill(); ctx.globalAlpha = 1
                }
                return
            }
            // Digging is the whole game (ART.md rule 2 — everything that moves
            // animates): while the pump works a cell the digger thrusts 1px into
            // the dirt on a 5-tick pump cycle, feet alternating, gun riding the
            // thrust. The sim owns digT; we only read it.
            const digging = p.digT > 0
            const pump = digging ? Math.floor(gs.tick / 5) % 2 : -1
            const th = digging && pump === 1 ? 1 : 0
            const bx = p.x + p.dir[0] * th, by = p.y + p.dir[1] * th
            const stepF = digging ? pump : (p.moving ? Math.floor(gs.tick / 7) % 2 : 0)
            ctx.fillStyle = '#2a5fd0'
            ctx.fillRect(bx - 4, by - 3, 8, 8)
            ctx.fillStyle = '#e9f7ff'
            ctx.beginPath(); ctx.arc(bx, by - 4, 5, Math.PI, 0); ctx.fill()
            ctx.fillRect(bx - 5, by - 4, 10, 2)
            ctx.fillStyle = '#0b0b1c'
            ctx.fillRect(bx + (p.dir[0] >= 0 ? 1 : -3), by - 3, 2, 2)
            ctx.fillStyle = '#ffd23f'
            if (stepF === 0) ctx.fillRect(bx - 5, by + 5, 3, 2); else ctx.fillRect(bx + 2, by + 5, 3, 2)
            // the pump gun (#5851): steel barrel + pump block carried in the
            // facing hand, held in the idle and run pose (1px bob on the step);
            // drawn over the suit so the harpoon leaves along the barrel
            const fd = p.dir[0] >= 0 ? 1 : -1
            const gy = by - 1 + stepF
            ctx.fillStyle = '#2a5fd0'
            ctx.fillRect(bx + (fd > 0 ? 2 : -4), gy, 2, 3)
            ctx.fillStyle = '#9fb0d0'
            ctx.fillRect(bx + (fd > 0 ? 4 : -10), gy, 6, 2)
            ctx.fillStyle = '#5b6884'
            ctx.fillRect(bx + (fd > 0 ? 4 : -10), gy + 2, 6, 1)
            ctx.fillStyle = '#e9f7ff'
            ctx.fillRect(bx + (fd > 0 ? 10 : -12), gy, 2, 2)
            ctx.fillStyle = '#ffd23f'
            ctx.fillRect(bx + (fd > 0 ? 1 : -3), gy + 2, 2, 2)
            // Wind sash (ART.md rule 2 — something trails the hero): a two-block
            // yellow streamer off the back of the dome. It flutters while the
            // digger moves and settles straight when he stops (sashAmp decays),
            // and only shows where the cell behind is open space — dug, air or
            // sky — never buried in the strata.
            const drive = (digging || p.moving) ? 1 : 0
            sashAmp += (drive - sashAmp) * 0.12
            const sr = Math.floor((by - FIELD_Y0) / CELL)
            const sc = Math.floor((bx - fd * 6) / CELL)
            if (sr < 0 || !gs.dirt[sr] || !gs.dirt[sr][sc]) {
                const fl = Math.round(Math.sin(gs.tick / 4) * sashAmp)
                ctx.fillStyle = '#ffd23f'
                ctx.fillRect(bx - fd * 5, by - 5, 2, 2)
                ctx.fillRect(bx - fd * 7, by - 5 + fl, 2, 2)
            }
        }
        const drawEnemy = (e) => {
            if (e.state === 'gone') return
            const puffed = e.stage
            if (e.ghost && puffed === 0) {
                const blink = (gs.tick >> 3) % 4 !== 0
                if (blink) { ctx.fillStyle = '#ffffff'; ctx.fillRect(e.x - 4, e.y - 1, 3, 3); ctx.fillRect(e.x + 1, e.y - 1, 3, 3) }
                return
            }
            const r = 7 + puffed * 2.5
            const fd = Math.sign(gs.player.x - e.x) || 1
            if (e.kind === 'pooka') {
                const body = e.flee && (gs.tick >> 3) % 2 === 0 ? '#ff8a5d' : '#e05d3a'
                ctx.fillStyle = body
                ctx.beginPath(); ctx.arc(e.x, e.y, r, 0, Math.PI * 2); ctx.fill()
                // feet: a real 2-frame walk (#9118) — one foot plants, the
                // other lifts a pixel, alternating on a 6-tick cadence with
                // the digger's step; the darker tone keeps them off the body
                const wf = Math.floor(gs.tick / 6) % 2
                const fy = Math.round(e.y + r - 2)
                ctx.fillStyle = shade(body, 0.5)
                if (wf === 0) {
                    ctx.fillRect(Math.round(e.x - r * 0.62), fy, 3, 3)
                    ctx.fillRect(Math.round(e.x + r * 0.62) - 3, fy - 1, 3, 2)
                } else {
                    ctx.fillRect(Math.round(e.x - r * 0.62), fy - 1, 3, 2)
                    ctx.fillRect(Math.round(e.x + r * 0.62) - 3, fy, 3, 3)
                }
                // mask face-plate (#5851): a pale plate on the facing side with
                // dark eye slits — the Pooka reads as a masked face, not a ball
                // with eyes, and the plate gives it its own silhouette
                const pw = Math.round(r * 1.1), ph = Math.round(r * 0.9)
                const px = Math.round(e.x + fd * r * 0.22) - (pw >> 1)
                const py = Math.round(e.y - r * 0.5)
                ctx.fillStyle = '#f4e9d8'
                ctx.fillRect(px, py, pw, ph)
                ctx.fillStyle = shade('#f4e9d8', 0.78)
                ctx.fillRect(px, py + ph - 1, pw, 1)
                ctx.fillStyle = '#0b0b1c'
                const sl = px + (pw >> 1) - 3, sr = px + (pw >> 1) + 1
                ctx.fillRect(sl, py + 2, 2, 3)
                ctx.fillRect(sr, py + 2, 2, 3)
                if (puffed > 0) { ctx.strokeStyle = 'rgba(255,255,255,0.5)'; ctx.beginPath(); ctx.arc(e.x - r * 0.35, e.y - r * 0.35, r * 0.4, 0, Math.PI * 2); ctx.stroke() }
            } else {
                const body = e.flee && (gs.tick >> 3) % 2 === 0 ? '#7dff9f' : '#3fae5c'
                ctx.fillStyle = body
                ctx.beginPath(); ctx.arc(e.x, e.y, r, 0, Math.PI * 2); ctx.fill()
                // crest spikes + snout (#5851): a horned, snouted head so the
                // Fygar never reads as the Pooka's ball in another colour; the
                // snout also anchors the fire breath at its mouth
                // #12616: during the wind-up the crest spines flare in the
                // fire palette — the tell the later cabinets gave before the
                // exhale, drawn here in Fygar's own jet colours.
                const telling = e.tellT > 0
                ctx.fillStyle = telling ? ((gs.tick >> 2) % 2 === 0 ? '#ffd23f' : '#ff5d2f') : shade(body, 0.72)
                ctx.fillRect(Math.round(e.x - 4), Math.round(e.y - r - 2), 2, 3)
                ctx.fillRect(Math.round(e.x + 2), Math.round(e.y - r - 2), 2, 3)
                const fd2 = e.fireDir >= 0 || gs.player.x >= e.x ? 1 : -1
                ctx.fillStyle = body
                ctx.fillRect(Math.round(e.x + (fd2 > 0 ? r - 3 : -r - 2)), Math.round(e.y - 2), 5, 4)
                ctx.fillStyle = '#0b0b1c'
                ctx.fillRect(Math.round(e.x + (fd2 > 0 ? r - 1 : -r - 2)), Math.round(e.y), 3, 1)
                if (telling) {
                    // the mouth glows hotter while the wind-up runs (#12616)
                    ctx.globalAlpha = 0.5 + 0.5 * Math.abs(Math.sin(gs.tick / 3))
                    ctx.fillStyle = '#ffd23f'
                    ctx.fillRect(Math.round(e.x + (fd2 > 0 ? r - 2 : -r - 2)), Math.round(e.y - 2), 4, 5)
                    ctx.globalAlpha = 1
                }
                ctx.fillStyle = '#2c7d41'
                ctx.beginPath(); ctx.arc(e.x - r * 0.4, e.y - r * 0.6, 3.4, 0, Math.PI * 2); ctx.fill()
                ctx.fillStyle = '#fff'
                ctx.fillRect(e.x + (fd2 >= 0 ? 2 : -6), e.y - 2, 4, 3)
                ctx.fillStyle = '#0b0b1c'
                ctx.fillRect(e.x + (fd2 >= 0 ? 2 : -6), e.y - 3, 4, 1)
                ctx.fillRect(e.x + (fd2 >= 0 ? 4 : -4), e.y - 1, 1.6, 1.6)
                // feet: the same 2-frame lift/plant walk as the Pooka (#9118)
                const wf2 = Math.floor(gs.tick / 6) % 2
                const fy2 = Math.round(e.y + r - 2)
                ctx.fillStyle = '#ffd23f'
                if (wf2 === 0) {
                    ctx.fillRect(Math.round(e.x - r), fy2, 3, 3)
                    ctx.fillRect(Math.round(e.x + r - 3), fy2 - 1, 3, 2)
                } else {
                    ctx.fillRect(Math.round(e.x - r), fy2 - 1, 3, 2)
                    ctx.fillRect(Math.round(e.x + r - 3), fy2, 3, 3)
                }
                if (e.fireT > 0) {
                    const dir = e.fireDir || 1
                    const frow = Math.floor((e.y - FIELD_Y0) / CELL)
                    for (let i = 0; i < e.fireLen; i += 3) {
                        const fx = e.x + dir * (r + i)
                        const fc = Math.floor(fx / CELL)
                        // the jet burns THROUGH dirt (sim rule #12611); only a
                        // held rock in the row stops it, same as the sim tip.
                        if (gs.rocks.some((k) => k.state === 'held' && k.row === frow && k.col === fc)) break
                        const g = i / Math.max(1, e.fireLen)
                        ctx.fillStyle = g < 0.5 ? '#ffd23f' : '#ff5d2f'
                        ctx.globalAlpha = 1 - g * 0.6
                        ctx.fillRect(fx - 1.5, e.y - 4 + Math.sin((gs.tick + i) / 3), 3, 7 - g * 3)
                        ctx.globalAlpha = 1
                    }
                }
            }
        }
        const drawHarpoon = () => {
            const h = gs.harpoon
            if (!h) return
            ctx.strokeStyle = '#e9f7ff'
            ctx.lineWidth = 2
            ctx.beginPath()
            ctx.moveTo(gs.player.x + h.dx * 6, gs.player.y + h.dy * 6)
            ctx.lineTo(gs.player.x + h.dx * h.len, gs.player.y + h.dy * h.len)
            ctx.stroke()
            ctx.fillStyle = '#cfd8ff'
            ctx.fillRect(gs.player.x + h.dx * h.len - 2, gs.player.y + h.dy * h.len - 2, 4, 4)
        }

        const draw = () => {
            ctx.fillStyle = '#05050f'
            ctx.fillRect(0, 0, W, H)
            ctx.save()
            if (shake > 0) { ctx.translate((Math.random() - 0.5) * shake, (Math.random() - 0.5) * shake); shake -= 0.5 }

            // The air band is the first thing the frame shows, and a flat void
            // made the whole scene feel unfinished (ART.md rule 3 — skies have
            // gradients): a navy-to-violet gradient with sparse deterministic
            // stars and a small moon, then the HUD band flat above it.
            const SKY_TOP = FIELD_Y0 + AIR_TOP * CELL
            const SKY_BOT = FIELD_Y0 + DIRT_TOP * CELL
            const sky = ctx.createLinearGradient(0, SKY_TOP, 0, SKY_BOT)
            sky.addColorStop(0, '#06061a')
            sky.addColorStop(0.6, '#100e30')
            sky.addColorStop(1, '#241e4c')
            ctx.fillStyle = sky
            ctx.fillRect(0, SKY_TOP, W, SKY_BOT - SKY_TOP)
            for (let i = 0; i < 16; i++) {
                const sx = hash2(i, 91) % (W - 6) + 3
                const sy = SKY_TOP + 3 + (hash2(i, 17) % (SKY_BOT - SKY_TOP - 6))
                const blink = (gs.tick >> 5) % 5 === i % 5
                ctx.fillStyle = blink ? '#e8ecff' : '#8f99cc'
                ctx.fillRect(sx, sy, i % 5 === 0 ? 2 : 1, i % 5 === 0 ? 2 : 1)
            }
            // a small pixel moon, upper right — the era's simple disc
            ctx.fillStyle = '#e8e4d0'
            ctx.beginPath(); ctx.arc(W - 24, SKY_TOP + 10, 5, 0, Math.PI * 2); ctx.fill()
            ctx.fillStyle = '#b8b39c'
            ctx.fillRect(W - 27, SKY_TOP + 8, 2, 2)
            ctx.fillRect(W - 23, SKY_TOP + 12, 2, 2)
            // horizon glow strip right over the grass
            ctx.fillStyle = '#3a3162'
            ctx.fillRect(0, SKY_BOT - 2, W, 2)

            ctx.fillStyle = '#0b0b1c'
            ctx.fillRect(0, 0, W, SKY_TOP)

            drawDirt()
            drawTunnelWalls()
            for (const v of gs.veggies) drawVeggie(v)
            for (const k of gs.rocks) drawRock(k)
            for (const e of gs.enemies) drawEnemy(e)
            drawHarpoon()
            drawPlayer()

            for (const p of parts) {
                p.x += p.vx; p.y += p.vy; p.t++
                ctx.fillStyle = p.col
                if (p.t < 18) ctx.fillRect(p.x, p.y, 2, 2)
            }
            while (parts.length && parts[0].t >= 18) parts.shift()
            ctx.restore()

            // the last survivor runs: a brief warm flash while it does
            if (tintT > 0) {
                ctx.fillStyle = 'rgba(255,93,47,0.10)'
                ctx.fillRect(0, 0, W, H)
                tintT--
            }

            const sc = screenRef.current
            // ART.md rule 6 — attract keeps the HUD band clean: the demo's live
            // SCORE/HI/lives pips would ghost through the title (text under
            // text). The band lives in play mode only.
            if (sc !== 'attract') {
                text(`1UP ${String(gs.score).padStart(6, '0')}`, 44, 11, 9, '#ff5d5d', 3)
                text(`HI ${String(Math.max(gs.score, board()[0]?.score || 0)).padStart(6, '0')}`, W - 44, 11, 9, '#ffd23f', 3)
                text(roundName(gs.round), W / 2, 11, 8, '#8fa3d8', 0)
                for (let i = 0; i < gs.lives; i++) {
                    ctx.fillStyle = '#e9f7ff'
                    ctx.beginPath(); ctx.arc(8 + i * 10, H - 7, 3, 0, Math.PI * 2); ctx.fill()
                }
                text(`${gs.kills}/${roundAt(gs.seed, gs.round).goal}`, W - 16, H - 4, 8, '#5dff8f', 3)
            }
            if (toast > 0) { text(toastMsg, W / 2, H / 2 - 26, 10, '#e9f7ff', 6); toast-- }
            // score popups: float up from the kill/pickup point and fade.
            // Clamped below the HUD band and inside the frame (ART.md rule 6):
            // a kill in the air rows must never write +points over SCORE/HI/round.
            // Same-band popups (a veggie + a kill landing together) slide sideways
            // apart so two messages never print on top of each other.
            const taken = []
            for (const q of pops) {
                q.t++
                if (q.t < 70) {
                    ctx.globalAlpha = q.t > 40 ? (70 - q.t) / 30 : 1
                    const py = Math.max(q.y - 10 - q.t * 0.35, FIELD_Y0 + 8)
                    ctx.font = 'bold 8px monospace'
                    const half = (ctx.measureText(q.msg).width + 6) / 2
                    const free = (cx) => cx - half >= 24 && cx + half <= W - 24 &&
                        !taken.some((s) => Math.abs(s.py - py) < 10 && cx - half < s.b && cx + half > s.a)
                    const home = Math.min(Math.max(q.x, 24), W - 24)
                    // first free slot near the kill point — scan right then left,
                    // never ping-pong (bouncing between two taken slots can end
                    // the scan on top of a neighbour)
                    let px = null
                    for (let k = 0; k <= 12 && px === null; k++) {
                        for (const o of (k === 0 ? [0] : [k * 2 * half + 2, -k * 2 * half - 2])) {
                            if (free(home + o)) { px = home + o; break }
                        }
                    }
                    if (px === null) px = home // band fully packed: fade in place
                    taken.push({ a: px - half, b: px + half, py })
                    text(q.msg, px, py, 8, q.col, 2)
                    ctx.globalAlpha = 1
                }
            }
            while (pops.length && pops[0].t >= 70) pops.shift()

            if (sc === 'attract') {
                ctx.fillStyle = 'rgba(3,3,12,0.62)'
                ctx.fillRect(0, 0, W, H)
                text('DIG DUG', W / 2, 74, 26, '#5dff8f', 12)
                // one informational message at a time, cycling (ART.md rule 6)
                text(cycleAttract(gs.tick, ['PUMP THE POOKAS — DROP THE ROCKS', 'DEMO PLAYS THE PROVEN FULL CLEAR'], 144), W / 2, 110, 8, '#8fa3d8', 0)
                if (Math.floor(gs.tick / 24) % 2 === 0) text('PRESS ANY KEY TO START', W / 2, 150, 9, '#ffd23f', 5)
            }
            if (sc === 'over') {
                ctx.fillStyle = 'rgba(3,3,12,0.72)'
                ctx.fillRect(0, 0, W, H)
                text('GAME OVER', W / 2, 80, 16, '#ff5d5d', 10)
                text(`SCORE ${String(gs.score).padStart(6, '0')}`, W / 2, 106, 10, '#ffd23f', 4)
                // the dig is endless (#10871) — the run is judged by how deep it got
                text(`DEPTH: ROUND ${gs.round + 1}`, W / 2, 124, 8, '#5dff8f', 0)
                if (Math.floor(gs.tick / 24) % 2 === 0) text('PRESS ANY KEY', W / 2, 148, 9, '#e9f7ff', 4)
            }
        }

        // ---------------------------------------------------------------- loop ----
        const frame = (now) => {
            raf = requestAnimationFrame(frame)
            const dt = Math.min(now - last, 250)
            last = now
            if (pausedRef.current) return
            if (contractHoldsLoop()) { acc = 0 }
            else {
                acc += dt
                while (acc >= SIM_MS) { doFrameSim(); acc -= SIM_MS }
            }
            draw()
            // the walking tune: notes only while the digger moves
            const walking = screenRef.current === 'play' && gs.player.moving && gs.player.deadT === 0
            if (walking) {
                walkNote++
                if (walkNote % 8 === 0) audioController.playTone(196 * Math.pow(2, [0, 2, 4, 7, 9, 7, 4, 2][Math.floor(walkNote / 8) % 8] / 12), 0.07, 'square', 0.035)
            } else walkNote = 0
        }

        // ---------------------------------------------------------------- input ----
        const startPlay = () => {
            const pin = seedFromQuery()
            gs = makeGame(pin != null ? pin >>> 0 : 0)
            watchingRef.current = false // #1637 a new run starts with the stick in your hand
            setWatching(false)
            setMode('play')
            say(roundName(0))
            audioController.playSweep(330, 660, 0.2, 'square', 0.07)
        }
        const onKeyDown = (ev) => {
            if (ev.code === 'ArrowLeft') keys.l = true
            if (ev.code === 'ArrowRight') keys.r = true
            if (ev.code === 'ArrowUp') keys.u = true
            if (ev.code === 'ArrowDown') keys.d = true
            if (ev.code === 'Space') keys.fEdge = true
            if (ev.code === 'Escape' || ev.code === 'Backquote') { ev.preventDefault(); setPaused((p) => !p) }
            if (screenRef.current === 'attract') { startPlay(); return }
            if (screenRef.current === 'over' && performance.now() - overAtRef.current > 900) { startPlay(); return }
            // #1637 WATCH: Y hands the tunnels to the prover; any driving key takes it back.
            if (isWatchKey(ev)) { watchingRef.current = !watchingRef.current; setWatching(watchingRef.current); if (watchingRef.current) playWatchStart(); else playWatchStop(); return }
            if (watchingRef.current && isTakeoverKey(ev)) { watchingRef.current = false; setWatching(false); playWatchStop() }
        }
        const onKeyUp = (ev) => {
            if (ev.code === 'ArrowLeft') keys.l = false
            if (ev.code === 'ArrowRight') keys.r = false
            if (ev.code === 'ArrowUp') keys.u = false
            if (ev.code === 'ArrowDown') keys.d = false
        }
        const onPad = (ev) => {
            const d = ev.detail
            if (!d) return
            keys.l = !!d.left; keys.r = !!d.right; keys.u = !!d.up; keys.d = !!d.down
            if (d.action) keys.fEdge = true
            if (screenRef.current === 'attract') startPlay()
        }
        window.addEventListener('keydown', onKeyDown)
        window.addEventListener('keyup', onKeyUp)
        window.addEventListener('virtualcontrols', onPad)

        // ------------------------------------------------------------- DEV hook ----
        if (import.meta.env.DEV) {
            window.__dugTest = {
                state: () => gs,
                hash: () => stateHash(gs),
                step: (n = 1) => { for (let i = 0; i < n; i++) doSim({ left: false, right: false, up: false, down: false, fire: false }) },
                stepWith: (inp) => doSim(inp),
                setKeys: (k) => { keys.l = !!k.l; keys.r = !!k.r; keys.u = !!k.u; keys.d = !!k.d; if (k.f) keys.fEdge = true },
                plan: (seed = 0, opts) => plan(seed, opts),
                decide: (seedlessState) => decide(seedlessState || gs),
                watching: () => watchingRef.current, // #1637 watchcheck: is the prover digging?
                restart: () => { gs = makeGame(0) },
                events: () => evLog,
                probe: () => ({
                    tick: gs.tick, screen: screenRef.current, score: gs.score, lives: gs.lives, round: gs.round, kills: gs.kills,
                    hash: stateHash(gs),
                    player: { x: gs.player.x, y: gs.player.y, deadT: gs.player.deadT, moving: gs.player.moving },
                    enemies: gs.enemies.map((e) => ({ kind: e.kind, x: e.x, y: e.y, stage: e.stage, ghost: e.ghost, flee: e.flee })),
                    rocks: gs.rocks.map((k) => ({ col: k.col, state: k.state })),
                    veggies: gs.veggies.map((v) => ({ col: v.col, row: v.row, live: v.live, taken: !!v.taken, ttl: v.ttl, kind: v.kind, pts: v.pts })),
                    end: gs.end,
                }),
                gameTime: () => gs.tick / 60,
            }
            mountDbg({
                title: 'DIG DUG',
                getState: () => [
                    `round ${gs.round + 1} kills ${gs.kills}/${roundAt(gs.seed, gs.round).goal} score ${gs.score} lives ${gs.lives}`,
                    `player ${gs.player.x.toFixed(0)},${gs.player.y.toFixed(0)} dir ${gs.player.dir} deadT ${gs.player.deadT}`,
                    `harpoon ${gs.harpoon ? gs.harpoon.state + '->' + gs.harpoon.attached : 'idle'}  rocksDropped ${gs.rocksDropped}`,
                    gs.enemies.map((e) => `${e.kind}@${e.x.toFixed(0)},${e.y.toFixed(0)} s${e.stage}${e.ghost ? ' GHOST' : ''}${e.flee ? ' FLEE' : ''}`).join('\n') || 'no enemies',
                ],
                actions: [
                    { label: 'PROGNOSIS', run: () => { const r = plan(gs.seed, { maxTicks: 40000 }); return r.won ? `fresh sim still winnable (deaths ${r.deaths})` : 'fresh sim NOT winnable' } },
                    { label: 'drop rock', run: () => { const k = gs.rocks.find((x) => x.state === 'held'); if (!k) return 'none'; for (let r = 3; r < k.row; r++) gs.dirt[r][k.col] = false; return `col ${k.col} unsupported` } },
                    { label: 'kill all', run: () => { gs.enemies = []; gs.queue = []; return 'cleared (cheat)' } },
                ],
            })
            let prevA = false
            exposeGame({
                watchSfx: watchSfxLog, // #1654 the shared handoff blip log
                id: 'dig-dug',
                buttons: ['left', 'right', 'up', 'down', 'a'],
                reset: (seed) => {
                    gs = makeGame(seed >>> 0)
                    evLog.length = 0; parts.length = 0
                    keys.l = keys.r = keys.u = keys.d = keys.fEdge = false
                    prevA = false; demoAt = 0
                    setMode('play')
                },
                tick: (pad) => {
                    if (gs.end) { gs.tick += 1; return }
                    const fire = !!pad.a && !prevA
                    prevA = !!pad.a
                    doSim({ left: !!pad.left, right: !!pad.right, up: !!pad.up, down: !!pad.down, fire })
                },
                state: () => ({
                    tick: gs.tick, score: gs.score, done: gs.end !== null,
                    seed: gs.seed, lives: gs.lives, round: gs.round,
                    x: gs.player.x, y: gs.player.y, enemies: gs.enemies.length, hash: stateHash(gs),
                }),
                canvas: () => canvas,
                snapshot: () => JSON.parse(JSON.stringify(gs)),
                restore: (s) => { gs = s },
            })
        }

        // #1473 seedpin: pure sim with a seed parameter — report it every build
        // and honor ?seed=N at startPlay so filed notes replay the exact tunnel.
        exposeFeedbackState(() => ({
            tick: gs.tick, score: gs.score, done: gs.end !== null,
            seed: gs.seed, lives: gs.lives, round: gs.round,
        }))

        last = performance.now()
        raf = requestAnimationFrame(frame)
        return () => {
            cancelAnimationFrame(raf)
            unexposeFeedbackState()
            if (canvas.parentNode === wrap) wrap.removeChild(canvas)
            window.removeEventListener('keydown', onKeyDown)
            window.removeEventListener('keyup', onKeyUp)
            window.removeEventListener('virtualcontrols', onPad)
            if (import.meta.env.DEV) { unmountDbg(); unexposeGame(); delete window.__dugTest }
        }
    }, [setMode])

    useEffect(() => { pausedRef.current = paused }, [paused])

    const entry = GAMES.find((g) => g.label === 'DIG DUG')

    return (
        <div className="relative w-full h-full flex flex-col items-center justify-center bg-[#050510] select-none">
            <div ref={stageRef} className="relative w-full max-w-[640px] aspect-[288/224] shadow-[0_0_40px_rgba(63,174,76,0.30)]">
                {/* #5853 — cabinet glass: a 1-on/2-off scan field drawn in DEVICE
                    space. It used to be 1px lines every 3px on the 288×224 canvas,
                    but at a non-integer CSS scale (640px stage → 2.22×) the period
                    beat unevenly. A gradient renders at the element's resolution,
                    so the rhythm stays true at any width — and it sits above the
                    whole frame (tint flash included), like real glass. */}
                <div aria-hidden className="pointer-events-none absolute inset-0 z-10"
                    style={{ background: 'repeating-linear-gradient(to bottom, rgba(0,0,0,0.18) 0, rgba(0,0,0,0.18) 0.4464%, transparent 0.4464%, transparent 1.3393%)' }} />
            </div>
            {/* #1637 WATCH — the prover digs the round; any key takes over. */}
            {screen === 'play' && watching && (
                <WatchToast className="absolute z-50" />
            )}
            {/* #1656 — the forgotten-how-to-play tap: start AND watch, one button. */}
            {screen === 'attract' && (<div className="absolute inset-x-0 z-[70] flex flex-col items-center gap-2 pointer-events-none" style={{ bottom: '24%' }}><span className="text-emerald-200/70 font-mono text-[11px] tracking-widest">{WATCH_ATTRACT_HINT}</span><AttractWatchButton /></div>)}
            {screen === 'play' && !paused && (
                <div className="absolute z-50 pointer-events-auto" style={{ top: 'calc(4.75rem + var(--sat, 0px))', right: 'calc(0.75rem + var(--sar, 0px))' }}>
                    <WatchButton on={watching} />
                </div>
            )}
            <VirtualControls visible={screen === 'play' && !paused} />
            {paused && <PauseOverlay game={entry} onResume={() => setPaused(false)} />}
        </div>
    )
}

export default DigDugGame
