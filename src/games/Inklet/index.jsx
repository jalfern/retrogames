// INKLET — the cabinet shell. A draw-to-life physics puzzle: the droplet is
// pinned on the paper, you draw ink strokes with your finger (they become
// solid), then release — tap the droplet, press GO. Drawing stays live
// mid-flight: a stroke under a falling droplet is a catch. All art and audio
// are synthesized at runtime — see art.js / AudioController. The attract demo
// is the audit's own solver solution, replayed move for move (inkletcheck).
//
// Layout: 1. setup 2. events/juice 3. render 4. loop 5. input 6. DEV hook
// + DebugKit 7. React.

import React, { useEffect, useRef, useState, useCallback } from 'react'
import PauseOverlay from '../../components/PauseOverlay'
import VirtualControls from '../../components/VirtualControls'
import { GAMES } from '../../config/games'
import { audioController } from '../../utils/AudioController'
import { mountDbg, unmountDbg } from '../../utils/DebugKit'
import { exposeGame, unexposeGame, contractHoldsLoop, exposeFeedbackState, unexposeFeedbackState, seedFromQuery } from '../../utils/gameContract'
import { createSim, solveLevel, stateHash, W, H } from './physics.js'
import { LEVELS } from './levels.js'
import { PALETTE, HAND, makePaper, drawStroke, drawSeg, drawWind, drawWell, drawDroplet, drawTrail, splatter, seedRng, wobblyPath } from './art.js'

const SIM_MS = 1000 / 60
const ROMAN = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII']
const starsKey = 'inklet.stars'
// the sketchbook tab on the attract sheet: tap it (or press S) to walk the map
const MAPTAB = { x: W - 214, y: 14, w: 198, h: 38 }
const loadStars = () => { try { const s = JSON.parse(localStorage.getItem(starsKey) || '[]'); return Array.from({ length: LEVELS.length }, (_, i) => s[i] || 0) } catch { return LEVELS.map(() => 0) } }

let cachedSolves = null
const levelSolves = () => { if (!cachedSolves) cachedSolves = LEVELS.map((l) => solveLevel(l)); return cachedSolves }

const InkletGame = () => {
    const stageRef = useRef(null)
    const [screen, setScreen] = useState('attract')
    const [paused, setPaused] = useState(false)
    const screenRef = useRef('attract')
    const pausedRef = useRef(false)
    const setMode = useCallback((m) => { screenRef.current = m; setScreen(m) }, [])

    useEffect(() => {
        const wrap = stageRef.current
        if (!wrap) return undefined
        const canvas = document.createElement('canvas')
        canvas.dataset.inkletStage = '1'
        canvas.width = W; canvas.height = H
        canvas.className = 'block w-full h-full object-contain'
        canvas.style.touchAction = 'none'
        wrap.appendChild(canvas)
        const ctx = canvas.getContext('2d')
        const paper = makePaper(W, H)

        let li = 0
        let sim = createSim(LEVELS[0])
        // the contract counts SHELL ticks: the interstitials freeze the sim
        // (a dead droplet must not keep falling), but a held-loop run must
        // still bank 600 ticks. runTick is the harness-visible clock; sim.tick
        // stays the pure sim's own counter, and the hash rides on it.
        let runTick = 0
        let raf = 0, last = 0, acc = 0
        const trail = []      // paper stains: {x,y,r,rot,life}
        let parts = []        // splatter juice
        let outcome = null    // null | 'win' | 'dead'
        let outT = 0          // interstitial countdown
        let earned = 0        // stars earned this win
        let inkFlash = 0      // meter flash on a refused stroke
        let squash = 0        // landing squash timer
        let bandRing = null   // struck-band ring: {x1,y1,x2,y2,u,amp,dx,dy,born} (#9757 #2)
        let hintOn = true     // the level's hint line until the first verb
        let toast = 0, toastMsg = ''
        let nibAt = 0         // nib-scratch throttle
        const say = (m) => { toastMsg = m; toast = 110 }

        // the live stroke under the finger
        const live = { active: false, pts: [], moved: false }
        let tapCand = null    // {x, y, at} — a tap near the droplet, may release

        // contract-pad drawing state (tick(pad) is the scripted finger)
        const padState = { down: false, pts: [], aPrev: false, bPrev: false }

        // attract demo state
        const demo = { li: 0, phase: 'draw', si: 0, pi: 0, pts: [], sim: null, hold: 0 }

        // the sketchbook: one hand-drawn trail strings the seven pages, each
        // page a wobbly rect with its earned stars; the selected page rides a
        // vermilion ring with the droplet perched on top (#9769)
        let mapSel = 0
        const mapNodes = LEVELS.map((_, i) => {
            const rng = seedRng('inklet-map-page-' + i)
            return [105 + i * 125 + (rng() - 0.5) * 14, 290 - Math.cos(i * Math.PI) * 95 + (rng() - 0.5) * 22]
        })

        // ------------------------------------------------------------ juice ----
        // seed the ring on the segment a bounce struck (#9757 #2). Geometry is
        // stored, NOT the seg reference: physics collides against clones of
        // level.segs while drawWorld draws the originals, so identity would
        // never match — drawWorld matches by coordinates instead.
        const ringBand = (e) => {
            if (!e.seg || e.seg.kind !== 'bounce') return
            const s = e.seg
            const dx = s.x2 - s.x1, dy = s.y2 - s.y1
            const len2 = dx * dx + dy * dy || 1
            const u = Math.max(0, Math.min(1, ((e.x - s.x1) * dx + (e.y - s.y1) * dy) / len2))
            bandRing = {
                x1: s.x1, y1: s.y1, x2: s.x2, y2: s.y2, u,
                amp: Math.max(1.2, Math.min(6.5, e.speed * 0.006)),
                dx: -e.nx, dy: -e.ny, // pushed away from the droplet, then it rings
                born: runTick,
            }
        }

        const handleEvents = (evts) => {
            for (const e of evts) {
                if (e.kind === 'stroke') {
                    audioController.playTone(880, 0.06, 'triangle', 0.05)
                    audioController.playTone(1318, 0.05, 'triangle', 0.03, 0.045)
                } else if (e.kind === 'release') {
                    audioController.playSweep(520, 940, 0.09, 'triangle', 0.05)
                    hintOn = false
                } else if (e.kind === 'undo') {
                    audioController.playSweep(700, 320, 0.08, 'sine', 0.03)
                } else if (e.kind === 'land') {
                    audioController.playNoise(0.05, 0.028)
                    squash = 1
                } else if (e.kind === 'bounce') {
                    if (e.seg && e.seg.kind === 'bounce') {
                        // the band twang (#9757 #3): a speed-keyed string pluck —
                        // a triangle voice falling to a third plus a quiet
                        // fifth overtone a hair late. Distinct from the land
                        // thud's noise; harder hits ring higher and louder.
                        const f0 = 200 + Math.min(320, e.speed * 0.5)
                        audioController.playSweep(f0, f0 * 0.32, 0.14, 'triangle', 0.045)
                        audioController.playSweep(f0 * 1.5, f0 * 0.45, 0.09, 'sine', 0.02, null, 0.012)
                        ringBand(e)
                    } else {
                        audioController.playSweep(260 + e.speed * 0.25, 140, 0.08, 'sine', 0.04)
                    }
                    squash = 1
                } else if (e.kind === 'die') {
                    audioController.playNoise(0.3, 0.09)
                    audioController.playSweep(420, 70, 0.28, 'sawtooth', 0.06)
                    parts = parts.concat(splatter(e.x, e.y, [PALETTE.ink, PALETTE.vermilion, PALETTE.inkSoft], 34, 260))
                    outcome = 'dead'; outT = 85
                    say(e.reason === 'spike' ? 'SPIKES — RE-INKING' : 'INTO THE PIT — RE-INKING')
                } else if (e.kind === 'win') {
                    const used = Math.round(sim.level.ink - sim.ink)
                    earned = used <= sim.level.stars[0] ? 3 : used <= sim.level.stars[1] ? 2 : 1
                    const stars = loadStars()
                    if (earned > stars[li]) { stars[li] = earned; try { localStorage.setItem(starsKey, JSON.stringify(stars)) } catch { /* private mode */ } }
                    audioController.playTone(659, 0.1, 'triangle', 0.06)
                    audioController.playTone(880, 0.1, 'triangle', 0.06, 0.09)
                    audioController.playTone(1318, 0.2, 'triangle', 0.06, 0.18)
                    audioController.playTone(1760, 0.32, 'sine', 0.05, 0.3)
                    parts = parts.concat(splatter(e.x, e.y, [PALETTE.vermilion, PALETTE.ink], 22, 190))
                    outcome = 'win'; outT = 115
                } else if (e.kind === 'reset') {
                    audioController.playNoise(0.12, 0.04)
                }
            }
        }

        // attract events: heard, never graded — no outcome, no stars, no toast.
        // The demo may not write the player's save file or freeze the play state.
        const demoEvents = (evts) => {
            for (const e of evts) {
                if (e.kind === 'stroke') {
                    audioController.playTone(880, 0.06, 'triangle', 0.04)
                    audioController.playTone(1318, 0.05, 'triangle', 0.025, 0.045)
                } else if (e.kind === 'release') {
                    audioController.playSweep(520, 940, 0.09, 'triangle', 0.04)
                } else if (e.kind === 'win') {
                    audioController.playTone(880, 0.1, 'triangle', 0.04)
                    audioController.playTone(1318, 0.16, 'triangle', 0.04, 0.09)
                    parts = parts.concat(splatter(e.x, e.y, [PALETTE.vermilion, PALETTE.ink], 18, 170))
                } else if (e.kind === 'bounce') {
                    // the attract hears the band too (#9757): half-volume
                    // twang + the ring — heard, never graded
                    if (e.seg && e.seg.kind === 'bounce') {
                        const f0 = 200 + Math.min(320, e.speed * 0.5)
                        audioController.playSweep(f0, f0 * 0.32, 0.14, 'triangle', 0.022)
                        audioController.playSweep(f0 * 1.5, f0 * 0.45, 0.09, 'sine', 0.01, null, 0.012)
                        ringBand(e)
                    }
                } else if (e.kind === 'die') {
                    parts = parts.concat(splatter(e.x, e.y, [PALETTE.ink, PALETTE.vermilion], 26, 220))
                }
            }
        }

        // the interstitial: shared by the rAF loop AND the contract tick —
        // contract-hold mode never runs doFrameSim, so a death or a win must
        // resolve through whichever driver is live
        const settleOutcome = () => {
            if (--outT > 0) return true
            if (outcome === 'dead') { sim.reset(); handleEvents(sim.events.splice(0)); outcome = null; trail.length = 0 }
            else if (li + 1 < LEVELS.length) loadLevel(li + 1)
            else setMode('clear')
            return false
        }

        // ------------------------------------------------------------- sim ----
        const doSim = () => {
            if (outcome) return
            handleEvents(sim.step())
            // the wet trail: a stain every few ticks while moving, fades into paper
            if (sim.tick % 3 === 0 && Math.hypot(sim.vx, sim.vy) > 40) {
                trail.push({ x: sim.x, y: sim.y + sim.r * 0.6, r: 3 + Math.random() * 3, rot: Math.random() * 3, life: 130 })
                if (trail.length > 90) trail.splice(0, trail.length - 90)
            }
        }

        const loadLevel = (i) => {
            li = i
            sim = createSim(LEVELS[i])
            runTick = 0
            trail.length = 0; parts = []
            outcome = null; outT = 0; earned = 0
            inkFlash = 0; squash = 0; bandRing = null; hintOn = true
            live.active = false; live.pts = []; live.moved = false
            tapCand = null
        }

        const goPlay = () => {
            const pin = seedFromQuery()
            loadLevel(pin != null ? (pin >>> 0) % LEVELS.length : 0)
            demo.sim = null
            setMode('play')
        }

        // the sketchbook opens on the first page not yet inked (the last one
        // when the journey is complete); inking a page is starting it fresh
        const openMap = () => {
            const stars = loadStars()
            const firstOpen = stars.findIndex((s) => s === 0)
            mapSel = firstOpen === -1 ? LEVELS.length - 1 : firstOpen
            setMode('map')
        }
        const startMapPage = (i = mapSel) => {
            loadLevel(Math.max(0, Math.min(LEVELS.length - 1, i)))
            demo.sim = null
            setMode('play')
        }

        // attract: the solver's cheapest proven route, drawn live stroke by
        // stroke, then released — the same script inkletcheck audits.
        const tickDemo = () => {
            const solves = levelSolves()
            if (!demo.sim) {
                demo.sim = createSim(LEVELS[demo.li])
                demo.phase = 'draw'; demo.si = 0; demo.pi = 0; demo.pts = []
            }
            const d = demo.sim
            if (demo.phase === 'draw') {
                const sol = solves[demo.li].solution
                if (demo.si >= sol.strokes.length) { demo.phase = 'fly'; d.release(); return }
                const stroke = sol.strokes[demo.si]
                const [a, b] = [stroke[0], stroke[stroke.length - 1]]
                const len = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1
                demo.pi += Math.max(5, len / 36)
                const t = Math.min(1, demo.pi / len)
                demo.pts = [[a[0], a[1]], [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]]
                if (demo.pi >= len) {
                    d.draw(stroke)
                    demoEvents(d.events.splice(0))
                    demo.si++; demo.pi = 0; demo.pts = []
                }
                return
            }
            if (demo.phase === 'fly') {
                demoEvents(d.step())
                if (d.won) { demo.phase = 'hold'; demo.hold = 85 }
                else if (d.dead) { demo.sim = null }
                return
            }
            if (--demo.hold <= 0) { demo.li = (demo.li + 1) % LEVELS.length; demo.sim = null }
        }

        // ----------------------------------------------------------- render ----
        const text = (s, x, y, size, col, align = 'left', glow = 0, halo = false) => {
            ctx.font = `${size >= 20 ? '700' : '600'} ${size}px ${HAND}`
            ctx.textAlign = align
            if (halo) {
                // paper halo: copy over ink lines stays readable
                ctx.strokeStyle = 'rgba(246,239,220,0.85)'
                ctx.lineWidth = 5
                ctx.lineJoin = 'round'
                ctx.strokeText(s, x, y)
            }
            if (glow) { ctx.shadowColor = col; ctx.shadowBlur = glow }
            ctx.fillStyle = col
            ctx.fillText(s, x, y)
            ctx.shadowBlur = 0
        }

        const drawWorld = () => {
            // attract renders the demo's world; play renders the player's
            ctx.drawImage(paper, 0, 0)
            const view = screenRef.current === 'attract' && demo.sim ? demo.sim : sim
            for (const w of view.winds) drawWind(ctx, w, view.tick)
            for (const s of view.level.segs) {
                // the ring is matched by geometry, not identity (#9757 #2)
                const ring = bandRing && bandRing.x1 === s.x1 && bandRing.y1 === s.y1 &&
                    bandRing.x2 === s.x2 && bandRing.y2 === s.y2 ? bandRing : null
                drawSeg(ctx, s, ring, ring ? (runTick - ring.born) / 60 : 0)
            }
            drawWell(ctx, view.well, view.tick)
            drawTrail(ctx, trail)
            for (const st of view.strokes) drawStroke(ctx, st.pts, 's' + st.pts.length + st.cost)
            if (live.active && live.pts.length >= 2) drawStroke(ctx, live.pts, 'live', { live: true })
            if (demo.phase === 'draw' && demo.pts.length >= 2 && screenRef.current === 'attract') drawStroke(ctx, demo.pts, 'demo', { live: true })
            drawDroplet(ctx, view, { squash, pinned: view.pinned && !outcome })
            for (let i = parts.length - 1; i >= 0; i--) {
                const p = parts[i]
                p.x += p.vx / 60; p.y += p.vy / 60; p.vy += 9; p.life--
                if (p.life <= 0) { parts.splice(i, 1); continue }
                ctx.globalAlpha = Math.min(1, p.life / 24)
                ctx.fillStyle = p.col
                ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2); ctx.fill()
                ctx.globalAlpha = 1
            }
            for (let i = trail.length - 1; i >= 0; i--) if (--trail[i].life <= 0) trail.splice(i, 1)
            if (squash > 0) squash = Math.max(0, squash - 0.08)
        }

        const drawHud = () => {
            const lv = LEVELS[li]
            // the paper band: the spike beds run under the HUD row on some
            // dioramas — the meter and the verbs need clean paper to read on,
            // but the band stays translucent so the hazards stay legible
            ctx.fillStyle = 'rgba(246,239,220,0.62)'
            ctx.fillRect(0, H - 46, W, 46)
            text(`${ROMAN[li]} · ${lv.name}`, 16, 30, 19, PALETTE.ink)
            const best = loadStars()[li]
            if (best > 0) text('★'.repeat(best) + '☆'.repeat(3 - best), W - 16, 30, 17, PALETTE.vermilion, 'right')
            if (hintOn && screenRef.current === 'play' && !outcome) {
                ctx.font = `500 13px ${HAND}`
                const words = lv.hint.split(' ')
                let line = '', y = 54
                for (const w of words) {
                    if (ctx.measureText(`${line} ${w}`).width > 560) { text(line, 16, y, 13, PALETTE.graphite); line = w; y += 17 }
                    else line = line ? `${line} ${w}` : w
                }
                if (line) text(line, 16, y, 13, PALETTE.graphite)
            }
            // the ink meter: a hand-ruled bar that fills with navy
            const mx = 16, my = H - 30, mw = 190
            const frac = Math.max(0, Math.min(1, sim.ink / lv.ink))
            ctx.save()
            ctx.strokeStyle = inkFlash > 0 ? PALETTE.vermilion : PALETTE.ink
            ctx.lineWidth = 2
            ctx.strokeRect(mx, my - 12, mw, 14)
            ctx.fillStyle = inkFlash > 0 ? 'rgba(214,69,36,0.5)' : 'rgba(38,49,94,0.75)'
            ctx.fillRect(mx + 2, my - 10, (mw - 4) * frac, 10)
            ctx.restore()
            text(`INK ${Math.round(sim.ink)}`, mx + mw + 12, my, 15, inkFlash > 0 ? PALETTE.vermilion : PALETTE.ink)
            if (inkFlash > 0) inkFlash--
            text('UNDO Z · RESET R · GO A', W - 16, H - 18, 12, PALETTE.graphite, 'right')
            if (toast > 0) { text(toastMsg, W / 2, H - 60, 16, PALETTE.vermilion, 'center', 4); toast-- }
        }

        const drawInterstitial = () => {
            ctx.fillStyle = 'rgba(246,239,220,0.62)'
            ctx.fillRect(0, 0, W, H)
            if (outcome === 'win') {
                text('WELL FILLED', W / 2, H / 2 - 30, 34, PALETTE.vermilion, 'center', 8)
                text('★'.repeat(earned) + '☆'.repeat(3 - earned), W / 2, H / 2 + 14, 26, PALETTE.ink, 'center')
                text(li + 1 < LEVELS.length ? 'inking the next page…' : 'the sketchbook is full', W / 2, H / 2 + 48, 14, PALETTE.graphite, 'center')
            } else if (outcome === 'dead') {
                text('SPLAT', W / 2, H / 2 - 20, 34, PALETTE.vermilion, 'center', 8)
                text('re-inking the page…', W / 2, H / 2 + 20, 14, PALETTE.graphite, 'center')
            }
        }

        // THE SKETCHBOOK: the campaign map in the game's own paper-and-ink
        // language — seven wobbly pages on one trail, each carrying its best
        // stars, the journey's running total in the corner (#9769)
        const drawMap = () => {
            ctx.drawImage(paper, 0, 0)
            const stars = loadStars()
            const total = stars.reduce((a, b) => a + b, 0)
            // the trail first: pages ride on top of it
            ctx.save()
            ctx.strokeStyle = PALETTE.ink
            ctx.lineWidth = 2.5
            ctx.lineCap = 'round'
            wobblyPath(ctx, mapNodes, 'inklet-trail', 3)
            ctx.stroke()
            ctx.restore()
            for (let i = 0; i < LEVELS.length; i++) {
                const [nx, ny] = mapNodes[i]
                const hw = 56, hh = 40
                const rect = [
                    [nx - hw, ny - hh], [nx, ny - hh - 2], [nx + hw, ny - hh], [nx + hw + 2, ny],
                    [nx + hw, ny + hh], [nx, ny + hh + 2], [nx - hw, ny + hh], [nx - hw - 2, ny], [nx - hw, ny - hh],
                ]
                ctx.save()
                ctx.fillStyle = i === mapSel ? 'rgba(255,252,242,0.95)' : 'rgba(250,244,226,0.9)'
                wobblyPath(ctx, rect, 'inklet-page' + i, 1.8)
                ctx.closePath()
                ctx.fill()
                ctx.strokeStyle = PALETTE.ink
                ctx.lineWidth = 1.8
                ctx.stroke()
                ctx.restore()
                text(ROMAN[i], nx, ny - 12, 15, PALETTE.ink, 'center')
                text(LEVELS[i].name, nx, ny + 9, 10.5, PALETTE.graphite, 'center')
                for (let k = 0; k < 3; k++) {
                    text(k < stars[i] ? '★' : '☆', nx - 16 + k * 16, ny + 31, 14, k < stars[i] ? PALETTE.vermilion : PALETTE.inkFaint, 'center')
                }
            }
            // the selected page: a vermilion ring and the droplet perched above
            const [sx, sy] = mapNodes[mapSel]
            const ring = []
            for (let k = 0; k <= 14; k++) {
                const a = (k / 14) * Math.PI * 2
                ring.push([sx + Math.cos(a) * 72, sy + Math.sin(a) * 54])
            }
            ctx.save()
            ctx.strokeStyle = PALETTE.vermilion
            ctx.lineWidth = 2.2
            wobblyPath(ctx, ring, 'inklet-ring' + mapSel, 2.2)
            ctx.stroke()
            ctx.restore()
            ctx.fillStyle = PALETTE.ink
            ctx.beginPath(); ctx.arc(sx, sy - 62, 7, 0, Math.PI * 2); ctx.fill()
            ctx.beginPath(); ctx.moveTo(sx - 4.5, sy - 65); ctx.quadraticCurveTo(sx, sy - 78, sx + 4.5, sy - 65); ctx.closePath(); ctx.fill()
            ctx.fillStyle = 'rgba(246,239,220,0.85)'
            ctx.beginPath(); ctx.arc(sx - 2.5, sy - 64, 2, 0, Math.PI * 2); ctx.fill()
            // title, the journey's total, the verbs
            text('THE SKETCHBOOK', W / 2, 66, 38, PALETTE.ink, 'center', 0, true)
            text('seven dioramas, one ink trail', W / 2, 94, 13, PALETTE.graphite, 'center', 0, true)
            text(`★ ${total} / ${LEVELS.length * 3}`, W - 24, 48, 24, PALETTE.vermilion, 'right', 0, true)
            text('the journey so far', W - 24, 68, 12, PALETTE.graphite, 'right', 0, true)
            text('← → CHOOSE · ENTER INKS · TAP A PAGE · ESC BACK', W / 2, H - 20, 12, PALETTE.graphite, 'center')
        }

        const draw = () => {
            const sc = screenRef.current
            if (sc === 'map') { drawMap(); return }
            drawWorld()
            if (sc === 'play') drawHud()
            if (outcome) drawInterstitial()
            if (sc === 'attract') {
                ctx.fillStyle = 'rgba(246,239,220,0.55)'
                ctx.fillRect(0, 0, W, H)
                text('INKLET', W / 2, H / 2 - 64, 52, PALETTE.ink, 'center', 6, true)
                text('draw the road — release the droplet', W / 2, H / 2 - 18, 18, PALETTE.vermilion, 'center', 0, true)
                text('every stroke you draw becomes real machinery on the paper', W / 2, H / 2 + 12, 13, PALETTE.graphite, 'center', 0, true)
                if (Math.floor(sim.tick / 26) % 2 === 0) text('TAP OR PRESS ANY KEY', W / 2, H / 2 + 62, 15, PALETTE.ink, 'center', 3, true)
                text('the demo is the audit\u2019s own solution, replayed', W / 2, H - 24, 12, PALETTE.graphite, 'center')
                // the sketchbook tab: tap it (or press S) to walk the map
                const tab = [[MAPTAB.x, MAPTAB.y], [MAPTAB.x + MAPTAB.w, MAPTAB.y + 1], [MAPTAB.x + MAPTAB.w - 1, MAPTAB.y + MAPTAB.h], [MAPTAB.x + 1, MAPTAB.y + MAPTAB.h - 1], [MAPTAB.x, MAPTAB.y]]
                ctx.save()
                ctx.fillStyle = 'rgba(246,239,220,0.92)'
                ctx.strokeStyle = PALETTE.ink
                ctx.lineWidth = 1.6
                wobblyPath(ctx, tab, 'inklet-maptab', 1.4)
                ctx.fill()
                ctx.stroke()
                ctx.restore()
                text('THE SKETCHBOOK · S', MAPTAB.x + MAPTAB.w / 2, MAPTAB.y + 25, 13, PALETTE.ink, 'center')
            } else if (sc === 'clear') {
                ctx.fillStyle = 'rgba(246,239,220,0.72)'
                ctx.fillRect(0, 0, W, H)
                text('ALL SEVEN DIORAMAS INKED', W / 2, H / 2 - 34, 34, PALETTE.ink, 'center', 8)
                const stars = loadStars()
                text(`★ ${stars.reduce((a, b) => a + b, 0)} / ${LEVELS.length * 3}`, W / 2, H / 2 + 12, 24, PALETTE.vermilion, 'center')
                text('tap to open a fresh sketchbook', W / 2, H / 2 + 52, 14, PALETTE.graphite, 'center')
            }
        }

        // -------------------------------------------------------------- loop ----
        const frame = (now) => {
            raf = requestAnimationFrame(frame)
            const dt = Math.min(now - last, 250); last = now
            if (pausedRef.current) return
            if (contractHoldsLoop()) { acc = 0 }
            else { acc += dt; while (acc >= SIM_MS) { doFrameSim(); acc -= SIM_MS } }
            draw()
        }
        const doFrameSim = () => {
            runTick++
            const sc = screenRef.current
            if (sc === 'attract') { tickDemo(); return }
            if (sc !== 'play') return
            if (outcome) { settleOutcome(); return }
            doSim()
        }

        // ------------------------------------------------------------- input ----
        const canvasPoint = (e) => {
            const r = canvas.getBoundingClientRect()
            if (!r.width) return null
            const x = ((e.clientX - r.left) / r.width) * W
            const y = ((e.clientY - r.top) / r.height) * H
            if (x < -40 || y < -40 || x > W + 40 || y > H + 40) return null
            return [Math.max(0, Math.min(W, x)), Math.max(0, Math.min(H, y))]
        }

        const commitStroke = () => {
            if (!live.active) return
            live.active = false
            const pts = live.pts
            live.pts = []
            if (!live.moved || pts.length < 2) return
            const r = sim.draw(pts)
            if (!r.ok) { inkFlash = 34; audioController.playTone(150, 0.12, 'square', 0.05); say(r.reason === 'ink' ? 'THE INK WELL IS EMPTY' : 'TOO SHORT TO BE REAL') }
        }

        const onPointerDown = (e) => {
            const sc = screenRef.current
            if (sc === 'attract') {
                const p = canvasPoint(e)
                if (p && p[0] >= MAPTAB.x && p[0] <= MAPTAB.x + MAPTAB.w && p[1] >= MAPTAB.y && p[1] <= MAPTAB.y + MAPTAB.h) { openMap(); return }
                goPlay(); return
            }
            if (sc === 'map') {
                // tap a page to ink it; tap the paper to close the book
                const p = canvasPoint(e)
                if (!p) { setMode('attract'); demo.sim = null; return }
                const hit = mapNodes.findIndex(([nx, ny]) => Math.abs(p[0] - nx) < 66 && Math.abs(p[1] - ny) < 50)
                if (hit >= 0) { mapSel = hit; audioController.playTone(520, 0.09, 'triangle', 0.05); startMapPage(hit) }
                else { setMode('attract'); demo.sim = null }
                return
            }
            if (sc === 'clear') { setMode('attract'); demo.sim = null; return }
            if (pausedRef.current || outcome) return
            const p = canvasPoint(e)
            if (!p) return
            if (sim.pinned && Math.hypot(p[0] - sim.x, p[1] - sim.y) < 36) { tapCand = { x: p[0], y: p[1], at: performance.now() }; return }
            live.active = true; live.moved = false; live.pts = [p]
        }
        const onPointerMove = (e) => {
            // a drag that started on the droplet becomes a stroke once the
            // finger travels — the tap candidate was a release, this is ink
            if (tapCand && !live.active) {
                const p0 = canvasPoint(e)
                if (!p0) return
                if (Math.hypot(p0[0] - tapCand.x, p0[1] - tapCand.y) > 12) {
                    live.active = true; live.moved = true; live.pts = [[tapCand.x, tapCand.y], p0]
                    tapCand = null
                    return
                }
            }
            if (!live.active || pausedRef.current) return
            const p = canvasPoint(e)
            if (!p) return
            const last = live.pts[live.pts.length - 1]
            if (Math.hypot(p[0] - last[0], p[1] - last[1]) < 5) return
            // never draw past the well: the meter refuses, the nib stops
            let len = 0
            for (let i = 1; i < live.pts.length; i++) len += Math.hypot(live.pts[i][0] - live.pts[i - 1][0], live.pts[i][1] - live.pts[i - 1][1])
            if (len + Math.hypot(p[0] - last[0], p[1] - last[1]) > sim.ink) { inkFlash = Math.max(inkFlash, 10); return }
            live.pts.push(p)
            live.moved = true
            hintOn = false
            if (++nibAt % 3 === 0) audioController.playNoise(0.03, 0.012)
        }
        const onPointerUp = () => {
            if (live.active) { commitStroke(); return }
            // a tap that began on the droplet and stayed a tap: release it
            if (tapCand && screenRef.current === 'play' && !outcome && sim.pinned) {
                if (performance.now() - tapCand.at < 350) { sim.release(); handleEvents(sim.events.splice(0)) }
            }
            tapCand = null
        }

        const doRelease = () => {
            if (screenRef.current !== 'play' || outcome || !sim.pinned) return
            sim.release(); handleEvents(sim.events.splice(0))
        }
        const doUndo = () => {
            if (screenRef.current !== 'play' || outcome) return
            const r = sim.undo()
            if (r.ok) handleEvents(sim.events.splice(0))
        }
        const doReset = () => {
            if (screenRef.current !== 'play') return
            sim.reset(); handleEvents(sim.events.splice(0))
            outcome = null; trail.length = 0; parts = []
            live.active = false; live.pts = []; hintOn = true
        }

        const onKeyDown = (ev) => {
            // the sketchbook takes the keyboard first: ESC leaves it rather
            // than pausing over it
            if (screenRef.current === 'map') {
                if (ev.code === 'ArrowLeft' || ev.code === 'KeyA') { mapSel = (mapSel + LEVELS.length - 1) % LEVELS.length; audioController.playTone(340, 0.05, 'triangle', 0.04) }
                else if (ev.code === 'ArrowRight' || ev.code === 'KeyD') { mapSel = (mapSel + 1) % LEVELS.length; audioController.playTone(380, 0.05, 'triangle', 0.04) }
                else if (ev.code === 'Enter' || ev.code === 'Space') { ev.preventDefault(); audioController.playTone(520, 0.09, 'triangle', 0.05); startMapPage() }
                else if (ev.code === 'Escape' || ev.key === '?') { ev.preventDefault(); setMode('attract'); demo.sim = null }
                return
            }
            if (ev.key === '?' || ev.code === 'Escape' || ev.code === 'Backquote') { ev.preventDefault(); setPaused((p) => !p); return }
            const sc = screenRef.current
            if (sc === 'attract') { if (ev.code === 'KeyS') { openMap(); return } goPlay(); return }
            if (sc === 'clear') { setMode('attract'); demo.sim = null; return }
            if (ev.code === 'Space' || ev.code === 'Enter') { ev.preventDefault(); doRelease(); return }
            if (ev.code === 'KeyZ') { ev.preventDefault(); doUndo(); return }
            if (ev.code === 'KeyR') { ev.preventDefault(); doReset(); return }
        }

        window.addEventListener('keydown', onKeyDown)
        window.addEventListener('pointerdown', onPointerDown)
        window.addEventListener('pointermove', onPointerMove)
        window.addEventListener('pointerup', onPointerUp)
        window.addEventListener('pointercancel', onPointerUp)

        // ---------------------------------------------------------- DEV hook ----
        if (import.meta.env.DEV) {
            window.__inkletTest = {
                state: () => sim,
                hash: () => stateHash(sim),
                step: (n = 1) => { for (let i = 0; i < n; i++) doSim() },
                start: () => goPlay(),
                level: (i) => loadLevel(Math.max(0, Math.min(LEVELS.length - 1, i | 0))),
                draw: (pts) => { const r = sim.draw(pts); if (r.ok) handleEvents(sim.events.splice(0)); return r },
                release: () => { sim.release(); handleEvents(sim.events.splice(0)) },
                undo: () => doUndo(),
                reset: () => doReset(),
                probe: () => ({
                    tick: sim.tick, screen: screenRef.current, level: li, name: LEVELS[li].name,
                    x: +sim.x.toFixed(1), y: +sim.y.toFixed(1), ink: +sim.ink.toFixed(1),
                    strokes: sim.strokes.length, pinned: sim.pinned, dead: sim.dead, won: sim.won,
                    outcome, hash: stateHash(sim),
                }),
                gameTime: () => sim.tick / 60,
            }
            exposeGame({
                id: 'inklet',
                method: 'pointer',
                reads: ['pointer', 'a', 'b'],
                buttons: ['a', 'b'],
                reset: (seed) => {
                    loadLevel(seed != null ? (seed >>> 0) % LEVELS.length : 0)
                    padState.down = false; padState.pts = []; padState.aPrev = false; padState.bPrev = false
                    setMode('play')
                },
                tick: (pad) => {
                    runTick++
                    // the scripted finger: pointer samples drive the same stroke
                    // machine as the real touch path, edges included
                    const pt = pad.pointer || {}
                    const x = (pt.x || 0) * W, y = (pt.y || 0) * H
                    if (pt.down && !padState.down) {
                        padState.pts = [[x, y]]
                        padState.down = true
                    } else if (pt.down && padState.down) {
                        const last = padState.pts[padState.pts.length - 1]
                        if (Math.hypot(x - last[0], y - last[1]) >= 5) {
                            let len = 0
                            for (let i = 1; i < padState.pts.length; i++) len += Math.hypot(padState.pts[i][0] - padState.pts[i - 1][0], padState.pts[i][1] - padState.pts[i - 1][1])
                            if (len < sim.ink) padState.pts.push([x, y])
                        }
                    } else if (!pt.down && padState.down) {
                        padState.down = false
                        if (padState.pts.length >= 2) {
                            const r = sim.draw(padState.pts)
                            if (r.ok) { handleEvents(sim.events.splice(0)); hintOn = false }
                        }
                        padState.pts = []
                    }
                    const aNow = !!pad.a, bNow = !!pad.b
                    if (aNow && !padState.aPrev) doRelease()
                    if (bNow && !padState.bPrev) doUndo()
                    padState.aPrev = aNow; padState.bPrev = bNow
                    if (outcome) settleOutcome()
                    else doSim()
                },
                state: () => ({
                    tick: runTick, done: outcome === 'win' && li === LEVELS.length - 1,
                    seed: li, level: li, name: LEVELS[li].name,
                    x: +sim.x.toFixed(3), y: +sim.y.toFixed(3),
                    vx: +sim.vx.toFixed(3), vy: +sim.vy.toFixed(3),
                    pinned: sim.pinned, dead: sim.dead, won: sim.won,
                    ink: +sim.ink.toFixed(2), strokes: sim.strokes.length,
                    outcome, hash: stateHash(sim),
                }),
                canvas: () => canvas,
            })
            mountDbg({
                title: 'INKLET',
                getState: () => [
                    `${ROMAN[li]} ${LEVELS[li].name}  ink ${Math.round(sim.ink)}/${LEVELS[li].ink}  strokes ${sim.strokes.length}`,
                    `(${sim.x.toFixed(0)},${sim.y.toFixed(0)}) v(${sim.vx.toFixed(0)},${sim.vy.toFixed(0)})  ${sim.pinned ? 'pinned' : sim.dead ? 'dead' : sim.won ? 'won' : 'rolling'}  ${outcome || ''}`,
                    `hash ${stateHash(sim)}  tick ${sim.tick}`,
                ],
                actions: [
                    { label: 'SOLVE', run: () => { const r = solveLevel(LEVELS[li]); return r.win ? `cheapest route costs ${r.cost} (budget ${LEVELS[li].ink})` : 'NO ROUTE' } },
                    { label: 'next page', run: () => { loadLevel((li + 1) % LEVELS.length); return `level ${li + 1}` } },
                    { label: '+100 ink', run: () => { sim.ink += 100; return 'ink +100 (cheat)' } },
                ],
            })
        }

        last = performance.now()
        raf = requestAnimationFrame(frame)
        exposeFeedbackState(() => ({
            tick: runTick, seed: li, level: li, ink: +sim.ink.toFixed(1),
            done: outcome === 'win' && li === LEVELS.length - 1, hash: stateHash(sim),
        }))

        return () => {
            unexposeFeedbackState()
            cancelAnimationFrame(raf)
            if (canvas.parentNode === wrap) wrap.removeChild(canvas)
            window.removeEventListener('keydown', onKeyDown)
            window.removeEventListener('pointerdown', onPointerDown)
            window.removeEventListener('pointermove', onPointerMove)
            window.removeEventListener('pointerup', onPointerUp)
            window.removeEventListener('pointercancel', onPointerUp)
            if (import.meta.env.DEV) { unmountDbg(); unexposeGame(); delete window.__inkletTest }
        }
    }, [setMode])

    useEffect(() => { pausedRef.current = paused }, [paused])

    const entry = GAMES.find((g) => g.label === 'INKLET')

    return (
        <div className="relative w-full h-full flex flex-col items-center justify-center bg-[#efe6cf] select-none">
            <div ref={stageRef} className="relative w-full max-w-[960px] aspect-[8/5] shadow-[0_0_44px_rgba(90,70,40,0.25)]" />
            <VirtualControls visible={screen === 'play' && !paused} />
            {paused && <PauseOverlay game={entry} onResume={() => setPaused(false)} />}
        </div>
    )
}

export default InkletGame
