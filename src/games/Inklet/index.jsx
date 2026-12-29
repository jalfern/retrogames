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
import { createSim, solveLevel, stateHash, W, H, DROPLET_R } from './physics.js'
import { LEVELS } from './levels.js'
import { newSketch, bakeSketch, clampInk, starsFor, playableReason, codeFromSketch, sketchFromCode, validateSketch, newShelfId, SHELF_KEY, SHELF_CAP, SKETCH_KINDS, SKETCH_WELL_R } from './userlevels.js'
import { PALETTE, HAND, makePaper, drawStroke, drawSeg, drawWind, drawWell, drawDroplet, drawTrail, splatter, seedRng, wobblyPath } from './art.js'
import { held } from '../../utils/onePad'

const SIM_MS = 1000 / 60
const ROMAN = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII']
const starsKey = 'inklet.stars'
// the sketchbook tab on the attract sheet: tap it (or press S) to walk the map
const MAPTAB = { x: W - 214, y: 14, w: 198, h: 38 }
// the second tab (#9798): the player's own pages — tap it (or press K)
const SKETCHTAB = { x: W - 424, y: 14, w: 198, h: 38 }
const loadStars = () => { try { const s = JSON.parse(localStorage.getItem(starsKey) || '[]'); return Array.from({ length: LEVELS.length }, (_, i) => s[i] || 0) } catch { return LEVELS.map(() => 0) } }
// the shelf of user sketches: the sketch is the source of truth, every entry
// is validated on the way in (an old or hand-edited save can never crash play)
const loadShelf = () => {
    try {
        const s = JSON.parse(localStorage.getItem(SHELF_KEY) || '[]')
        if (!Array.isArray(s)) return []
        return s.filter((e) => e && e.sketch && validateSketch(e.sketch).ok).slice(0, SHELF_CAP)
    } catch { return [] }
}
const saveShelf = (sh) => { try { localStorage.setItem(SHELF_KEY, JSON.stringify(sh)) } catch { /* private mode */ } }

let cachedSolves = null
const levelSolves = () => { if (!cachedSolves) cachedSolves = LEVELS.map((l) => solveLevel(l)); return cachedSolves }

// #12224: portrait phones. The stage is width-capped at the 8/5 aspect, so an
// upright phone letterboxes the diorama to a ~244px band in a sea of the
// game's own cream root. Under this query the play screen grows two DOM
// furniture strips in the reclaimed margin (the canvas HUD's 12–19px type
// lands at ~5–8px on a 390px screen — unreadable), and drawHud hands over.
const COMPACT_MQ = '(orientation: portrait) and (max-width: 640px)'
// #12260: touch devices. The canvas legend named keys (Z/R/A) that a phone
// has none of; under (pointer: coarse) it reads the pad's verbs instead.
// Mirrored to a ref because drawHud runs inside the loop's closure.
const COARSE_MQ = '(pointer: coarse)'
// #12260: the pointer pad's RESET face. The full pad carries □ RESET
// (the registry's pad: 2 slot); the DEFAULT pointer pad has no slot for it,
// so the face fires the same KeyR the R key fires (edge-triggered doReset).
// Module scope: a stable identity, so a re-render never rebuilds the pad.
const RESET_ACTION = { label: 'RESET', code: 'KeyR' }

const InkletGame = () => {
    const stageRef = useRef(null)
    const [screen, setScreen] = useState('attract')
    const [paused, setPaused] = useState(false)
    const screenRef = useRef('attract')
    const pausedRef = useRef(false)
    const setMode = useCallback((m) => { screenRef.current = m; setScreen(m) }, [])
    const [compact, setCompact] = useState(() =>
        typeof window !== 'undefined' && window.matchMedia?.(COMPACT_MQ).matches === true)
    const compactRef = useRef(compact)
    useEffect(() => { compactRef.current = compact }, [compact])
    useEffect(() => {
        if (typeof window === 'undefined' || !window.matchMedia) return undefined
        const mq = window.matchMedia(COMPACT_MQ)
        const on = (e) => setCompact(e.matches)
        mq.addEventListener('change', on)
        setCompact(mq.matches)
        return () => mq.removeEventListener('change', on)
    }, [])
    const [coarse, setCoarse] = useState(() =>
        typeof window !== 'undefined' && window.matchMedia?.(COARSE_MQ).matches === true)
    const coarseRef = useRef(coarse)
    useEffect(() => { coarseRef.current = coarse }, [coarse])
    useEffect(() => {
        if (typeof window === 'undefined' || !window.matchMedia) return undefined
        const mq = window.matchMedia(COARSE_MQ)
        const on = (e) => setCoarse(e.matches)
        mq.addEventListener('change', on)
        setCoarse(mq.matches)
        return () => mq.removeEventListener('change', on)
    }, [])
    // the furniture DOM nodes (written by the loop, change-cached) and the
    // loop's verbs the slips call — see writeFurniture / doReset
    const furnRef = useRef({})
    const actionsRef = useRef({})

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
        // onePad holder edges. The phone pad's GO/UNDO have no KeyboardEvent
        // path: VirtualControls writes press('a')/press('b') into the holder
        // for pointer-method titles (the actzone hit-tests, it never fires
        // keys), so the rising edge here is the only place those two verbs
        // exist on a real phone. TidalRush reads the same holder the same way.
        const padEdge = { a: false, b: false }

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

        // ------------------------------------------------- user sketches ---- (#9798)
        // the shelf, the editor's sketch under the nib, and the playtest's
        // context. A playtest rides the SAME sim as the campaign — userPlay
        // is the only difference, and every campaign path clears it.
        let shelf = loadShelf()
        let shelfSel = 0
        let sk = null            // the sketch being edited (null = not in the editor)
        let skEditing = -1       // shelf index being edited, -1 = a fresh sketch
        let skKind = 'ink'       // the nib: what the next stroke is made of
        let skDirty = false      // unsaved changes since the last save/open
        let leaveArm = 0         // two-step leave: when the "sure?" was armed
        const skLive = { active: false, pts: [] } // the stroke under the finger, editor-side
        let skDrag = null        // 'spawn' | 'well' — dragging a placement icon
        let userPlay = null      // {entry, from: 'editor'|'shelf', level} while playtesting
        let delArm = null        // two-step tear-up: {id, at}
        let clearArm = 0         // two-step wipe: when the "sure?" was armed
        // chips are rebuilt every frame and hit-tested by the pointer path —
        // the same language as MAPTAB, but listed instead of hard-coded.
        // Later chips win: the ✕ on a slip must beat the slip body under it.
        let chips = []
        const chipAt = (x, y) => {
            for (let i = chips.length - 1; i >= 0; i--) {
                const c = chips[i]
                if (x >= c.x && x <= c.x + c.w && y >= c.y && y <= c.y + c.h) return c
            }
            return null
        }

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
                    if (userPlay) {
                        // the sketch's own economy: no recipe, no campaign
                        // thresholds — stars follow the budget the player set
                        earned = starsFor(used, sim.level.ink)
                        if (userPlay.entry) {
                            const idx = shelf.findIndex((x) => x.id === userPlay.entry.id)
                            if (idx >= 0 && earned > shelf[idx].best) { shelf[idx].best = earned; saveShelf(shelf) }
                        }
                    } else {
                        earned = used <= sim.level.stars[0] ? 3 : used <= sim.level.stars[1] ? 2 : 1
                        const stars = loadStars()
                        if (earned > stars[li]) { stars[li] = earned; try { localStorage.setItem(starsKey, JSON.stringify(stars)) } catch { /* private mode */ } }
                    }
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
            else if (userPlay) {
                // the proof is in: a playtest from the editor returns to the
                // nib (tweak or save), one from the shelf returns to the shelf
                const from = userPlay.from
                const idx = userPlay.entry ? shelf.findIndex((x) => x.id === userPlay.entry.id) : -1
                userPlay = null
                if (from === 'editor') { setMode('sketch'); say(`PROVEN ${'★'.repeat(earned)}${'☆'.repeat(3 - earned)} — TWEAK IT OR SAVE IT`) }
                else { if (idx >= 0) shelfSel = idx; setMode('shelf') }
            }
            else if (li + 1 < LEVELS.length) loadLevel(li + 1)
            else setMode('clear')
            return false
        }

        // ------------------------------------------------------------- sim ----
        const doSim = () => {
            if (outcome) return
            handleEvents(sim.step())
            // the wet trail: a stain every few ticks while moving, fades into
            // paper — close enough that the wet trace behind the droplet reads
            // as one settling line (drawTrail capsules consecutive blots), and
            // sparse enough that the dry washes stay discrete stains, not a
            // stacked grey wash (overlapping translucent ellipses sum alphas)
            if (sim.tick % 4 === 0 && Math.hypot(sim.vx, sim.vy) > 40) {
                trail.push({ x: sim.x, y: sim.y + sim.r * 0.6, r: 3 + Math.random() * 3, rot: Math.random() * 3, life: 130 })
                if (trail.length > 90) trail.splice(0, trail.length - 90)
            }
        }

        const loadLevel = (i) => {
            li = i
            userPlay = null // a campaign page is never a sketch playtest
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

        // ------------------------------------------------ user sketches ---- (#9798)
        const openShelf = () => { shelfSel = Math.min(shelfSel, Math.max(0, shelf.length - 1)); setMode('shelf') }

        const openEditor = (i = -1) => {
            skEditing = i
            // a deep copy: the nib never mutates the shelf until SAVE says so
            sk = i >= 0 && shelf[i] ? JSON.parse(JSON.stringify(shelf[i].sketch)) : newSketch(shelf.length + 1)
            skKind = 'ink'; skDirty = false; leaveArm = 0; delArm = null
            skLive.active = false; skLive.pts = []; skDrag = null
            audioController.playTone(520, 0.09, 'triangle', 0.05)
            setMode('sketch')
        }

        const leaveEditor = (force = false) => {
            // unsaved work asks twice — the same two-step language as tearing
            // a slip up, so neither action is ever a single mis-tap
            const armed = leaveArm && performance.now() - leaveArm < 4000
            if (!force && skDirty && !armed) { leaveArm = performance.now(); say('UNSAVED — ESC AGAIN TO LEAVE'); return }
            sk = null; skEditing = -1; skDirty = false; leaveArm = 0
            skLive.active = false; skLive.pts = []; skDrag = null
            openShelf()
        }

        const editorUndo = () => {
            if (!sk || !sk.strokes.length) return
            sk.strokes.pop(); skDirty = true
            audioController.playSweep(700, 320, 0.08, 'sine', 0.03)
        }

        const saveSketch = () => {
            const why = playableReason(sk)
            if (why) { say(why.toUpperCase()); return false }
            const copy = JSON.parse(JSON.stringify(sk))
            if (skEditing >= 0 && shelf[skEditing]) { shelf[skEditing].sketch = copy; shelf[skEditing].at = Date.now() }
            else {
                if (shelf.length >= SHELF_CAP) { say('THE SHELF IS FULL — TEAR ONE UP FIRST'); return false }
                shelf.push({ id: newShelfId(), at: Date.now(), best: 0, sketch: copy })
                skEditing = shelf.length - 1
            }
            saveShelf(shelf)
            skDirty = false; leaveArm = 0
            audioController.playTone(659, 0.09, 'triangle', 0.05)
            audioController.playTone(988, 0.13, 'triangle', 0.05, 0.08)
            say('SAVED TO THE SHELF')
            return true
        }

        const shareSketch = () => {
            const code = codeFromSketch(sk)
            const done = () => { audioController.playTone(880, 0.07, 'triangle', 0.05); say('CODE COPIED — PASTE IT ANYWHERE') }
            if (navigator.clipboard && navigator.clipboard.writeText) {
                navigator.clipboard.writeText(code).then(done, () => { try { window.prompt('copy your sketch code:', code) } catch { /* blocked */ } })
            } else { try { window.prompt('copy your sketch code:', code) } catch { /* blocked */ } }
        }

        const ingestSketchCode = (code) => {
            const r = sketchFromCode(code)
            if (!r.ok) { say(`BAD CODE — ${String(r.why).toUpperCase()}`); return false }
            if (shelf.length >= SHELF_CAP) { say('THE SHELF IS FULL'); return false }
            shelf.push({ id: newShelfId(), at: Date.now(), best: 0, sketch: r.sketch })
            saveShelf(shelf)
            audioController.playTone(659, 0.09, 'triangle', 0.05)
            audioController.playTone(1318, 0.14, 'triangle', 0.05, 0.08)
            say('SKETCH INKED ONTO THE SHELF')
            return true
        }

        const promptImport = () => {
            let code = null
            try { code = window.prompt('paste a sketch code (INK1.…):', '') } catch { code = null }
            if (code == null || !code.trim()) return
            ingestSketchCode(code)
        }

        // the playtest: the same createSim the campaign rides, on a level
        // baked from the sketch. entry null = a fresh unsaved page (a win
        // proves it, but writes nothing). from = where the win returns to.
        const startSketchPlay = (sketch, entry, from) => {
            const level = bakeSketch(sketch)
            if (!level) { say('PLACE THE WELL FIRST'); return false }
            userPlay = { entry: entry || null, from, level }
            sim = createSim(level)
            runTick = 0
            trail.length = 0; parts = []
            outcome = null; outT = 0; earned = 0
            inkFlash = 0; squash = 0; bandRing = null; hintOn = true
            live.active = false; live.pts = []; live.moved = false
            tapCand = null
            audioController.playSweep(520, 940, 0.09, 'triangle', 0.05)
            setMode('play')
            return true
        }

        // the two chip boards: every tap on the editor or the shelf resolves
        // here (chipAt matched the last-drawn chip under the finger)
        const sketchChip = (id) => {
            if (!sk) return
            if (id === 'back') { leaveEditor(); return }
            if (id.startsWith('nib:')) {
                const k = id.slice(4)
                if (SKETCH_KINDS.includes(k)) { skKind = k; audioController.playTone(430 + SKETCH_KINDS.indexOf(k) * 90, 0.06, 'triangle', 0.04) }
                return
            }
            if (id === 'ink-') { sk.ink = clampInk(sk.ink - 100); skDirty = true; return }
            if (id === 'ink+') { sk.ink = clampInk(sk.ink + 100); skDirty = true; return }
            if (id === 'well') {
                if (!sk.well) { sk.well = { x: W / 2, y: H - 140 }; skDirty = true; audioController.playTone(520, 0.08, 'triangle', 0.05) }
                else say('THE WELL IS SET — DRAG IT ANYWHERE')
                return
            }
            if (id === 'play') { startSketchPlay(sk, skEditing >= 0 ? shelf[skEditing] : null, 'editor'); return }
            if (id === 'save') { saveSketch(); return }
            if (id === 'share') { shareSketch(); return }
            if (id === 'clear') {
                // wiping a page of ink is never one mis-tap
                const armed = clearArm && performance.now() - clearArm < 4000
                if (!armed) { clearArm = performance.now(); say('TAP CLEAR AGAIN TO WIPE THE PAGE'); return }
                clearArm = 0
                sk.strokes = []; skDirty = true
                audioController.playSweep(700, 260, 0.12, 'sine', 0.04)
                say('PAGE WIPED — THE PLACEMENTS STAY')
            }
        }

        const shelfChip = (id) => {
            if (id === 'back') { setMode('attract'); demo.sim = null; return }
            if (id === 'import') { promptImport(); return }
            if (id === 'new') { openEditor(-1); return }
            if (id.startsWith('play:')) {
                const i = shelf.findIndex((e) => e.id === id.slice(5))
                if (i >= 0) { shelfSel = i; startSketchPlay(shelf[i].sketch, shelf[i], 'shelf') }
                return
            }
            if (id.startsWith('edit:')) {
                const i = shelf.findIndex((e) => e.id === id.slice(5))
                if (i >= 0) openEditor(i)
                return
            }
            if (id.startsWith('del:')) {
                const eid = id.slice(4)
                const i = shelf.findIndex((e) => e.id === eid)
                if (i < 0) return
                const armed = delArm && delArm.id === eid && performance.now() - delArm.at < 4000
                if (!armed) { delArm = { id: eid, at: performance.now() }; say('TAP ✕ AGAIN TO TEAR THIS SLIP UP'); return }
                delArm = null
                shelf.splice(i, 1)
                saveShelf(shelf)
                shelfSel = Math.min(shelfSel, Math.max(0, shelf.length - 1))
                audioController.playSweep(500, 180, 0.12, 'sine', 0.04)
                say('SLIP TORN UP')
            }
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
                // a sketch playtest draws its own strokes with hand art below —
                // the machine geometry is physics-only, never double-drawn
                if (userPlay && s.user) continue
                // the ring is matched by geometry, not identity (#9757 #2)
                const ring = bandRing && bandRing.x1 === s.x1 && bandRing.y1 === s.y1 &&
                    bandRing.x2 === s.x2 && bandRing.y2 === s.y2 ? bandRing : null
                drawSeg(ctx, s, ring, ring ? (runTick - ring.born) / 60 : 0)
            }
            drawWell(ctx, view.well, view.tick)
            drawTrail(ctx, trail)
            for (const st of view.strokes) drawStroke(ctx, st.pts, 's' + st.pts.length + st.cost)
            // the sketch's own strokes: the editor's WYSIWYG — what the nib
            // drew is exactly what the playtest shows
            if (userPlay) for (const st of userPlay.level.userStrokes) drawUserStroke(ctx, st)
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

        // ------------------------------------------------- portrait furniture ---- (#12224)
        // The canvas HUD's twin for portrait phones: the same information,
        // written into the DOM strips in the reclaimed margin at legible DOM
        // sizes instead of 12–19px backing type. Change-cached (a 60 fps loop
        // costs nothing when nothing moved) and node-identity aware: the
        // strips unmount between screens, so a remounted node forces a rewrite
        // even when the value matches the cache.
        const fc = { plate: null, stars: null, ink: null, hint: null, toast: null, frac: -1, flash: null }
        const fcReset = () => { fc.plate = null; fc.stars = null; fc.ink = null; fc.hint = null; fc.toast = null; fc.frac = -1; fc.flash = null }
        furnRef.current.rekey = fcReset
        const writeFurniture = () => {
            if (toast > 0) toast--
            if (inkFlash > 0) inkFlash--
            const furn = furnRef.current
            const lv = userPlay
                ? { name: userPlay.entry ? userPlay.entry.sketch.name : 'FRESH SKETCH', hint: userPlay.level.hint, ink: userPlay.level.ink }
                : LEVELS[li]
            const plate = userPlay ? `${userPlay.from === 'editor' ? 'PLAYTEST' : 'SKETCH'} · ${lv.name}` : `${ROMAN[li]} · ${lv.name}`
            if (furn.plate && fc.plate !== plate) { furn.plate.textContent = plate; fc.plate = plate }
            const best = userPlay ? (userPlay.entry ? userPlay.entry.best : 0) : loadStars()[li]
            const stars = best > 0 ? '★'.repeat(best) + '☆'.repeat(3 - best) : ''
            if (furn.stars && fc.stars !== stars) { furn.stars.textContent = stars; fc.stars = stars }
            const frac = Math.max(0, Math.min(1, sim.ink / lv.ink))
            if (furn.meter && Math.abs(fc.frac - frac) > 0.004) {
                furn.meter.style.width = `calc((100% - 4px) * ${frac.toFixed(3)})`
                fc.frac = frac
            }
            const ink = `INK ${Math.round(sim.ink)}`
            if (furn.ink && fc.ink !== ink) { furn.ink.textContent = ink; fc.ink = ink }
            const flash = inkFlash > 0
            if (fc.flash !== flash) {
                fc.flash = flash
                const col = flash ? PALETTE.vermilion : PALETTE.ink
                if (furn.meterBox) furn.meterBox.style.borderColor = col
                if (furn.meter) furn.meter.style.background = flash ? 'rgba(214,69,36,0.5)' : 'rgba(38,49,94,0.75)'
                if (furn.ink) furn.ink.style.color = col
            }
            const hint = hintOn && screenRef.current === 'play' && !outcome ? lv.hint : ''
            if (furn.hint && fc.hint !== hint) { furn.hint.textContent = hint; fc.hint = hint }
            const t = toast > 0 ? toastMsg : ''
            if (furn.toast && fc.toast !== t) {
                furn.toast.textContent = t
                furn.toast.style.display = t ? '' : 'none'
                fc.toast = t
            }
        }

        const drawHud = () => {
            // portrait phones wear the DOM strips instead — the canvas HUD's
            // type is unreadable at the band's 0.406× scale (#12224)
            if (compactRef.current) { writeFurniture(); return }
            // a playtest wears the sketch's own paper: name, hint, budget
            const lv = userPlay
                ? { name: userPlay.entry ? userPlay.entry.sketch.name : 'FRESH SKETCH', hint: userPlay.level.hint, ink: userPlay.level.ink }
                : LEVELS[li]
            // the paper band: the spike beds run under the HUD row on some
            // dioramas — the meter and the verbs need clean paper to read on,
            // but the band stays translucent so the hazards stay legible
            ctx.fillStyle = 'rgba(246,239,220,0.62)'
            ctx.fillRect(0, H - 46, W, 46)
            text(userPlay ? `${userPlay.from === 'editor' ? 'PLAYTEST' : 'SKETCH'} · ${lv.name}` : `${ROMAN[li]} · ${lv.name}`, 16, 30, 19, PALETTE.ink)
            const best = userPlay ? (userPlay.entry ? userPlay.entry.best : 0) : loadStars()[li]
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
            // #12260: the legend names what the device HAS. A coarse pointer
            // has no Z/R/A — the pad's faces carry the verbs (and now a RESET
            // face), so the line reads them; a fine pointer keeps the keys.
            text(coarseRef.current ? 'UNDO · RESET · GO' : 'UNDO Z · RESET R · GO A', W - 16, H - 18, 12, PALETTE.graphite, 'right')
            if (toast > 0) { text(toastMsg, W / 2, H - 60, 16, PALETTE.vermilion, 'center', 4); toast-- }
        }

        const drawInterstitial = () => {
            ctx.fillStyle = 'rgba(246,239,220,0.62)'
            ctx.fillRect(0, 0, W, H)
            if (outcome === 'win') {
                text('WELL FILLED', W / 2, H / 2 - 30, 34, PALETTE.vermilion, 'center', 8)
                text('★'.repeat(earned) + '☆'.repeat(3 - earned), W / 2, H / 2 + 14, 26, PALETTE.ink, 'center')
                if (userPlay) text(userPlay.from === 'editor' ? 'your sketch is proven — back to the nib…' : 'back to the shelf…', W / 2, H / 2 + 48, 14, PALETTE.graphite, 'center')
                else text(li + 1 < LEVELS.length ? 'inking the next page…' : 'the sketchbook is full', W / 2, H / 2 + 48, 14, PALETTE.graphite, 'center')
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

        // ------------------------------------------------ user screens ---- (#9798)
        // a toast that rides any screen (the play HUD keeps its own)
        const drawToast = (y) => { if (toast > 0) { text(toastMsg, W / 2, y, 15, PALETTE.vermilion, 'center', 4); toast-- } }

        // a hand-drawn chip — the editor's and the shelf's whole vocabulary:
        // one wobbly rect, one label, hit-tested by chipAt(). Later chips win
        // (the ✕ on a slip must beat the slip body under it).
        const chip = (id, label, x, y, w, h = 24, on = false, col = null) => {
            chips.push({ id, x, y, w, h })
            const rect = [[x, y], [x + w, y + 1], [x + w - 1, y + h], [x + 1, y + h - 1], [x, y]]
            ctx.save()
            ctx.fillStyle = on ? 'rgba(255,252,242,0.96)' : 'rgba(246,239,220,0.9)'
            wobblyPath(ctx, rect, 'chip-' + id, 1.3)
            ctx.fill()
            ctx.strokeStyle = col || (on ? PALETTE.vermilion : PALETTE.ink)
            ctx.lineWidth = on ? 2.2 : 1.5
            ctx.stroke()
            ctx.restore()
            if (label) text(label, x + w / 2, y + h / 2 + 4.5, h >= 28 ? 14 : 12, col || (on ? PALETTE.vermilion : PALETTE.ink), 'center')
        }
        const chipZone = (id, x, y, w, h) => { chips.push({ id, x, y, w, h }) }

        // the hand art of one stroke — the editor AND the playtest share it,
        // so the page never changes between the two. Ink is the wobbly line
        // (the game's signature); a band gets a second faint strand (two
        // lines read as rubber); ground and spikes are machines, drawn as
        // machines — the same art the campaign's own geometry wears.
        const drawUserStroke = (c, st) => {
            if (st.kind === 'ink' || st.kind === 'bounce') {
                drawStroke(c, st.pts, 'u-' + st.kind + '-' + st.pts.length)
                if (st.kind === 'bounce') {
                    const off = st.pts.map((p, i) => {
                        const a = st.pts[Math.max(0, i - 1)], b = st.pts[Math.min(st.pts.length - 1, i + 1)]
                        const dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy) || 1
                        return [p[0] - (dy / l) * 4.5, p[1] + (dx / l) * 4.5]
                    })
                    drawStroke(c, off, 'u-b2-' + st.pts.length)
                }
                return
            }
            for (let i = 1; i < st.pts.length; i++) {
                drawSeg(c, { x1: st.pts[i - 1][0], y1: st.pts[i - 1][1], x2: st.pts[i][0], y2: st.pts[i][1], r: 5, kind: st.kind })
            }
        }

        // THE EDITOR: the same paper, the same machines — but every stroke is
        // the player's, placed for free, and the droplet and the well are
        // theirs to position. The budget is the playtest's ink for mid-flight
        // catches; building the page costs nothing (it is a sketch).
        const drawEditor = () => {
            chips = []
            ctx.drawImage(paper, 0, 0)
            for (const st of sk.strokes) drawUserStroke(ctx, st)
            if (skLive.active && skLive.pts.length >= 2) drawStroke(ctx, skLive.pts, 'live', { live: true })
            if (sk.well) drawWell(ctx, { x: sk.well.x, y: sk.well.y, r: SKETCH_WELL_R }, runTick)
            // the droplet ghost at the spawn: the same hero, held by its clip
            drawDroplet(ctx, { x: sk.spawn.x, y: sk.spawn.y, r: DROPLET_R, vx: 0, vy: 0, spin: 0, angle: 0 }, { squash: 0, pinned: true })
            // top row: back, the nib, the title
            chip('back', '← BACK', 16, 16, 96, 30)
            const nibs = [['ink', 'INK'], ['ground', 'GROUND'], ['bounce', 'BAND'], ['spike', 'SPIKE']]
            for (let i = 0; i < nibs.length; i++) chip('nib:' + nibs[i][0], nibs[i][1], 584 + i * 92, 16, 84, 30, skKind === nibs[i][0])
            text('MY SKETCH', W / 2, 36, 21, PALETTE.ink, 'center', 0, true)
            text(`${sk.strokes.length} STROKES · NIB ${skKind.toUpperCase()}${skDirty ? ' · UNSAVED' : ''}`, W / 2, 54, 11, skDirty ? PALETTE.vermilion : PALETTE.graphite, 'center', 0, true)
            // bottom band: the budget, the well, the verbs
            ctx.fillStyle = 'rgba(246,239,220,0.72)'
            ctx.fillRect(0, H - 46, W, 46)
            chip('ink-', '−', 16, H - 34, 26)
            chip('ink+', '+', 46, H - 34, 26)
            text(`BUDGET ${sk.ink}`, 82, H - 17, 12.5, PALETTE.ink)
            chip('well', sk.well ? 'WELL SET' : 'PLACE WELL', 200, H - 34, 110, 24, !!sk.well)
            chip('play', '▶ PLAYTEST', 322, H - 36, 128, 28)
            chip('save', 'SAVE', 460, H - 34, 70)
            chip('share', 'SHARE', 538, H - 34, 70)
            chip('clear', 'CLEAR', 616, H - 34, 70)
            text('Z UNDO · ESC BACK · DRAG THE DROPLET OR THE WELL TO PLACE THEM', W - 16, H - 56, 10.5, PALETTE.graphite, 'right')
            drawToast(80)
        }

        // THE SHELF: paper slips, one per saved sketch — tap a slip to play
        // it, ✎ to re-ink it, ✕ to tear it up (twice: tearing up is never a
        // single mis-tap). The last slot is always the blank page.
        const drawShelf = () => {
            chips = []
            ctx.drawImage(paper, 0, 0)
            chip('back', '← BACK', 16, 16, 96, 30)
            chip('import', 'IMPORT CODE', W - 16 - 128, 16, 128, 30)
            text('MY SKETCHES', W / 2, 40, 26, PALETTE.ink, 'center', 0, true)
            text(`${shelf.length} / ${SHELF_CAP} SLIPS · TAP A SLIP TO PLAY IT`, W / 2, 60, 11, PALETTE.graphite, 'center', 0, true)
            const sw = 208, sh = 148, gx = 21, gy = 22
            const x0 = (W - (4 * sw + 3 * gx)) / 2, y0 = 92
            for (let i = 0; i < SHELF_CAP; i++) {
                const x = x0 + (i % 4) * (sw + gx), y = y0 + Math.floor(i / 4) * (sh + gy)
                if (i < shelf.length) {
                    const e = shelf[i]
                    const rect = [
                        [x, y], [x + sw / 2, y - 2], [x + sw, y], [x + sw + 2, y + sh / 2],
                        [x + sw, y + sh], [x + sw / 2, y + sh + 2], [x, y + sh], [x - 2, y + sh / 2], [x, y],
                    ]
                    ctx.save()
                    ctx.fillStyle = i === shelfSel ? 'rgba(255,252,242,0.96)' : 'rgba(250,244,226,0.92)'
                    wobblyPath(ctx, rect, 'inklet-slip' + e.id, 1.8)
                    ctx.closePath()
                    ctx.fill()
                    ctx.strokeStyle = i === shelfSel ? PALETTE.vermilion : PALETTE.ink
                    ctx.lineWidth = i === shelfSel ? 2.4 : 1.6
                    ctx.stroke()
                    ctx.restore()
                    chipZone('play:' + e.id, x, y, sw, sh)
                    text(e.sketch.name.length > 18 ? e.sketch.name.slice(0, 17) + '…' : e.sketch.name, x + sw / 2, y + 32, 14, PALETTE.ink, 'center')
                    text(e.best > 0 ? '★'.repeat(e.best) + '☆'.repeat(3 - e.best) : '—', x + sw / 2, y + 62, 16, e.best > 0 ? PALETTE.vermilion : PALETTE.inkFaint, 'center')
                    text(`${e.sketch.strokes.length} STROKES · BUDGET ${e.sketch.ink}`, x + sw / 2, y + 88, 10, PALETTE.graphite, 'center')
                    chip('edit:' + e.id, '✎', x + sw - 62, y + sh - 32, 26, 24)
                    const armed = delArm && delArm.id === e.id && performance.now() - delArm.at < 4000
                    chip('del:' + e.id, '✕', x + sw - 32, y + sh - 32, 26, 24, !!armed, armed ? PALETTE.vermilion : null)
                } else if (i === shelf.length) {
                    // the blank page: a dashed slip, the invitation
                    const rect = [
                        [x, y], [x + sw / 2, y - 2], [x + sw, y], [x + sw + 2, y + sh / 2],
                        [x + sw, y + sh], [x + sw / 2, y + sh + 2], [x, y + sh], [x - 2, y + sh / 2], [x, y],
                    ]
                    ctx.save()
                    ctx.setLineDash([7, 5])
                    ctx.strokeStyle = PALETTE.inkFaint
                    ctx.lineWidth = 2
                    wobblyPath(ctx, rect, 'inklet-newslip', 1.8)
                    ctx.stroke()
                    ctx.setLineDash([])
                    ctx.restore()
                    chipZone('new', x, y, sw, sh)
                    text('+ NEW SKETCH', x + sw / 2, y + sh / 2 - 2, 15, PALETTE.ink, 'center')
                    text('a blank page', x + sw / 2, y + sh / 2 + 18, 10.5, PALETTE.graphite, 'center')
                }
            }
            if (!shelf.length) text('the shelf is bare — ink your first sketch', W / 2, y0 + sh + 64, 14, PALETTE.graphite, 'center')
            text('← → CHOOSE · ENTER PLAYS · N NEW · ESC BACK', W / 2, H - 20, 12, PALETTE.graphite, 'center')
            drawToast(80)
        }

        const draw = () => {
            const sc = screenRef.current
            if (sc === 'map') { drawMap(); return }
            if (sc === 'sketch') { drawEditor(); return }
            if (sc === 'shelf') { drawShelf(); return }
            drawWorld()
            if (sc === 'play') drawHud()
            if (outcome) drawInterstitial()
            if (sc === 'attract') {
                ctx.fillStyle = 'rgba(246,239,220,0.14)'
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
                // the second tab (#9798): the player's own sketches
                const stab = [[SKETCHTAB.x, SKETCHTAB.y], [SKETCHTAB.x + SKETCHTAB.w, SKETCHTAB.y + 1], [SKETCHTAB.x + SKETCHTAB.w - 1, SKETCHTAB.y + SKETCHTAB.h], [SKETCHTAB.x + 1, SKETCHTAB.y + SKETCHTAB.h - 1], [SKETCHTAB.x, SKETCHTAB.y]]
                ctx.save()
                ctx.fillStyle = 'rgba(246,239,220,0.92)'
                ctx.strokeStyle = PALETTE.ink
                ctx.lineWidth = 1.6
                wobblyPath(ctx, stab, 'inklet-sketchtab', 1.4)
                ctx.fill()
                ctx.stroke()
                ctx.restore()
                text(`MY SKETCHES · K${shelf.length ? ` (${shelf.length})` : ''}`, SKETCHTAB.x + SKETCHTAB.w / 2, SKETCHTAB.y + 25, 13, PALETTE.ink, 'center')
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
            // pad verbs from the holder, rising edge only: a held GO releases
            // once, lifting it and tapping again releases again — the same
            // one-per-press feel the Space key and the droplet tap give. The
            // edge is tracked on EVERY screen so a button held across an
            // interstitial or a pause never fires stale on the next level.
            const ga = held.a, gb = held.b
            const ea = ga && !padEdge.a, eb = gb && !padEdge.b
            padEdge.a = ga; padEdge.b = gb
            if (sc === 'attract') { tickDemo(); return }
            if (sc !== 'play') return
            if (outcome) { settleOutcome(); return }
            if (ea) { sim.release(); handleEvents(sim.events.splice(0)) }
            if (eb) doUndo()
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
                if (p && p[0] >= SKETCHTAB.x && p[0] <= SKETCHTAB.x + SKETCHTAB.w && p[1] >= SKETCHTAB.y && p[1] <= SKETCHTAB.y + SKETCHTAB.h) { openShelf(); return }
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
            if (sc === 'sketch') {
                // the editor: chips first, then the placement icons, then ink
                if (!sk) { setMode('shelf'); return }
                const p = canvasPoint(e)
                if (!p) return
                const hit = chipAt(p[0], p[1])
                if (hit) { sketchChip(hit.id); return }
                if (Math.hypot(p[0] - sk.spawn.x, p[1] - sk.spawn.y) < 30) { skDrag = 'spawn'; return }
                if (sk.well && Math.hypot(p[0] - sk.well.x, p[1] - sk.well.y) < 34) { skDrag = 'well'; return }
                skLive.active = true; skLive.pts = [p]
                return
            }
            if (sc === 'shelf') {
                const p = canvasPoint(e)
                if (!p) { setMode('attract'); demo.sim = null; return }
                const hit = chipAt(p[0], p[1])
                if (hit) shelfChip(hit.id)
                return
            }
            if (pausedRef.current || outcome) return
            const p = canvasPoint(e)
            if (!p) return
            if (sim.pinned && Math.hypot(p[0] - sim.x, p[1] - sim.y) < 36) { tapCand = { x: p[0], y: p[1], at: performance.now() }; return }
            live.active = true; live.moved = false; live.pts = [p]
        }
        const onPointerMove = (e) => {
            // the editor's finger: dragging a placement icon moves it, any
            // other drag is ink — and ink here is free (the budget is the
            // playtest's, not the page's)
            if (screenRef.current === 'sketch') {
                if (!sk || pausedRef.current) return
                const p = canvasPoint(e)
                if (!p) return
                if (skDrag === 'spawn') {
                    sk.spawn.x = Math.max(20, Math.min(W - 20, p[0]))
                    sk.spawn.y = Math.max(20, Math.min(H - 60, p[1]))
                    return
                }
                if (skDrag === 'well' && sk.well) {
                    sk.well.x = Math.max(20, Math.min(W - 20, p[0]))
                    sk.well.y = Math.max(20, Math.min(H - 60, p[1]))
                    return
                }
                if (skLive.active) {
                    const last = skLive.pts[skLive.pts.length - 1]
                    if (Math.hypot(p[0] - last[0], p[1] - last[1]) < 5) return
                    skLive.pts.push(p)
                    if (++nibAt % 3 === 0) audioController.playNoise(0.03, 0.012)
                }
                return
            }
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
            if (screenRef.current === 'sketch') {
                if (skDrag) { skDrag = null; skDirty = true; return }
                if (skLive.active) {
                    skLive.active = false
                    const pts = skLive.pts
                    skLive.pts = []
                    if (pts.length >= 2) {
                        sk.strokes.push({ kind: skKind, pts })
                        skDirty = true
                        audioController.playTone(300 + sk.strokes.length * 14, 0.05, 'triangle', 0.035)
                    }
                }
                return
            }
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
        // the portrait strip's RESET slip calls the same page re-ink as R (#12224)
        actionsRef.current.reset = doReset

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
            // a sketch playtest leaves on ESC — back to the nib or the shelf
            // it came from ('?' still pauses it, like any page)
            if (userPlay && screenRef.current === 'play' && ev.code === 'Escape' && !outcome) {
                ev.preventDefault()
                const from = userPlay.from
                userPlay = null; outcome = null; trail.length = 0; parts = []
                live.active = false; live.pts = []
                if (from === 'editor') setMode('sketch')
                else setMode('shelf')
                return
            }
            if (screenRef.current === 'shelf') {
                if (ev.code === 'ArrowLeft' || ev.code === 'KeyA') { if (shelf.length) shelfSel = (shelfSel + shelf.length - 1) % shelf.length; audioController.playTone(340, 0.05, 'triangle', 0.04) }
                else if (ev.code === 'ArrowRight' || ev.code === 'KeyD') { if (shelf.length) shelfSel = (shelfSel + 1) % shelf.length; audioController.playTone(380, 0.05, 'triangle', 0.04) }
                else if (ev.code === 'Enter' || ev.code === 'Space') { ev.preventDefault(); if (shelf[shelfSel]) startSketchPlay(shelf[shelfSel].sketch, shelf[shelfSel], 'shelf') }
                else if (ev.code === 'KeyN') openEditor(-1)
                else if (ev.code === 'Escape') { ev.preventDefault(); setMode('attract'); demo.sim = null }
                return
            }
            if (screenRef.current === 'sketch') {
                if (ev.code === 'Escape') { ev.preventDefault(); leaveEditor(); return }
                if (ev.code === 'KeyZ') { ev.preventDefault(); editorUndo(); return }
                if (ev.code === 'Digit1') skKind = 'ink'
                else if (ev.code === 'Digit2') skKind = 'ground'
                else if (ev.code === 'Digit3') skKind = 'bounce'
                else if (ev.code === 'Digit4') skKind = 'spike'
                return
            }
            if (ev.key === '?' || ev.code === 'Escape' || ev.code === 'Backquote') { ev.preventDefault(); setPaused((p) => !p); return }
            const sc = screenRef.current
            if (sc === 'attract') { if (ev.code === 'KeyS') { openMap(); return } if (ev.code === 'KeyK') { openShelf(); return } goPlay(); return }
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
                    sketchPlay: userPlay ? userPlay.from : null,
                }),
                gameTime: () => sim.tick / 60,
                // #12260: the legend line drawHud is printing right now — the
                // device-aware branch is a ref the canvas reads, so a check
                // asks the hook instead of OCR-ing pixels
                legend: () => (coarseRef.current ? 'UNDO · RESET · GO' : 'UNDO Z · RESET R · GO A'),
                // the sketch mode's own door: a QA bot drives the editor
                // through these, never through pixels (#9798)
                sketch: {
                    open: (i) => openEditor(i != null ? i | 0 : -1),
                    state: () => ({
                        screen: screenRef.current, editing: skEditing, kind: skKind,
                        strokes: sk ? sk.strokes.length : 0, dirty: skDirty,
                        spawn: sk ? { x: sk.spawn.x, y: sk.spawn.y } : null,
                        well: sk && sk.well ? { x: sk.well.x, y: sk.well.y } : null,
                        ink: sk ? sk.ink : 0, shelf: shelf.length,
                        playing: !!userPlay, from: userPlay ? userPlay.from : null,
                    }),
                    kind: (k) => { if (SKETCH_KINDS.includes(k)) skKind = k; return skKind },
                    draw: (kind, pts) => {
                        if (!sk || !SKETCH_KINDS.includes(kind) || !Array.isArray(pts) || pts.length < 2) return { ok: false }
                        sk.strokes.push({ kind, pts: pts.map((p) => [Number(p[0]), Number(p[1])]) })
                        skDirty = true
                        return { ok: true }
                    },
                    spawn: (x, y) => { if (!sk || !Number.isFinite(x) || !Number.isFinite(y)) return false; sk.spawn = { x, y }; skDirty = true; return true },
                    place: (x, y) => { if (!sk || !Number.isFinite(x) || !Number.isFinite(y)) return false; sk.well = { x, y }; skDirty = true; return true },
                    budget: (n) => { if (!sk) return 0; sk.ink = clampInk(n); skDirty = true; return sk.ink },
                    undo: () => editorUndo(),
                    wipe: () => { if (sk) { sk.strokes = []; skDirty = true } },
                    playtest: () => startSketchPlay(sk, skEditing >= 0 ? shelf[skEditing] : null, 'editor'),
                    save: () => saveSketch(),
                    code: () => (sk ? codeFromSketch(sk) : null),
                    ingest: (code) => ingestSketchCode(code),
                    shelf: () => shelf.map((e, i) => ({ i, id: e.id, name: e.sketch.name, best: e.best, strokes: e.sketch.strokes.length })),
                    playFromShelf: (i) => { if (!shelf[i]) return false; shelfSel = i; return startSketchPlay(shelf[i].sketch, shelf[i], 'shelf') },
                    leave: () => leaveEditor(true),
                    toShelf: () => setMode('shelf'),
                    toAttract: () => { setMode('attract'); demo.sim = null },
                },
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

    // the strips anchor to the band (bottom-full / top-full of the stage
    // wrapper), so they move with it on every viewport — no pixel math against
    // the fixed pills above or the pad chip below (#12224)
    const furnNode = (key) => (el) => { furnRef.current[key] = el; furnRef.current.rekey?.() }

    return (
        <div className="relative w-full h-full flex flex-col items-center justify-center bg-[#efe6cf] select-none">
            <div className="relative w-full">
                {/* mx-auto: the wrapper is a block child of the root flex, so the
                    capped stage needs its own centering (the root's items-center
                    used to do it when the stage was the flex child itself).
                    #12260: height-capped too — the width-only cap let a landscape
                    phone (844×390) push a 528px-tall 8/5 canvas past a 390px
                    viewport and crop the WHOLE canvas HUD (hint above, ink meter
                    and legend below). min(100%, 100dvh * 8/5) keeps the aspect
                    (the pointer map is rect-ratio based, so a stretched box would
                    mis-aim every stroke) and letterboxes the sides; where the old
                    cap already fit, the min() picks the same width as before. */}
                <div
                    ref={stageRef}
                    className="relative mx-auto aspect-[8/5] shadow-[0_0_44px_rgba(90,70,40,0.25)]"
                    style={{ width: 'min(100%, calc(100dvh * 1.6))', maxWidth: '960px' }}
                />
                {compact && screen === 'play' && (
                    <>
                        {/* top strip: the page plate + stars, the ink meter, the toast */}
                        <div data-furniture="top" className="pointer-events-none absolute inset-x-0 bottom-full z-10 mb-2 flex flex-col items-center gap-1 px-6 text-center" style={{ fontFamily: HAND }}>
                            <div className="flex w-full max-w-[300px] items-baseline justify-between gap-3">
                                <span ref={furnNode('plate')} className="text-[15px] font-bold tracking-wide" style={{ color: PALETTE.ink, transform: 'rotate(-0.5deg)' }} />
                                <span ref={furnNode('stars')} className="text-[15px]" style={{ color: PALETTE.vermilion }} />
                            </div>
                            <div className="flex w-full max-w-[300px] items-center gap-2">
                                <div ref={furnNode('meterBox')} className="relative h-[12px] flex-1 border-2" style={{ borderColor: PALETTE.ink, transform: 'rotate(0.4deg)' }}>
                                    <div ref={furnNode('meter')} className="absolute bottom-[2px] left-[2px] top-[2px]" style={{ width: 'calc((100% - 4px) * 1)', background: 'rgba(38,49,94,0.75)' }} />
                                </div>
                                <span ref={furnNode('ink')} className="text-[12px] font-semibold" style={{ color: PALETTE.ink }} />
                            </div>
                            <span ref={furnNode('toast')} className="text-[13px] font-bold" style={{ color: PALETTE.vermilion, display: 'none' }} />
                        </div>
                        {/* bottom strip: the hint line and the pad's missing verb */}
                        <div data-furniture="bottom" className="pointer-events-none absolute inset-x-0 top-full z-10 mt-2 flex flex-col items-center gap-2 px-6 text-center" style={{ fontFamily: HAND }}>
                            <p ref={furnNode('hint')} className="max-w-[340px] text-[12.5px] leading-snug" style={{ color: PALETTE.graphite }} />
                            <button
                                type="button"
                                data-furniture-reset="1"
                                onClick={() => actionsRef.current.reset?.()}
                                className="pointer-events-auto rounded-[6px] border-2 px-4 py-1 text-[13px] font-bold tracking-[0.18em] active:translate-y-[1px]"
                                style={{ borderColor: PALETTE.ink, color: PALETTE.ink, background: '#faf6e8', transform: 'rotate(-0.8deg)' }}
                            >
                                RESET
                            </button>
                        </div>
                    </>
                )}
            </div>
            {/* #12260: the pointer pad's RESET face beside the actzone. On the
                full pad the diamond branch wins and the □ slot (registry pad: 2)
                already carries RESET — VirtualControls suppresses thirdAction
                there, so no duplicate button. */}
            <VirtualControls visible={screen === 'play' && !paused} thirdAction={RESET_ACTION} />
            {paused && <PauseOverlay game={entry} onResume={() => setPaused(false)} />}
        </div>
    )
}

export default InkletGame
