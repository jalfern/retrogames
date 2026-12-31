// MINESWEEPER — the arcade shell over ./minefield.js (the pure board, the
// rules, and the fairness referee). The issue's muscle is FAIRNESS AS AN
// AUDITABLE PROPERTY: every board is generated under a zero-guess gate and
// re-proved with the player's strongest shortcut (chording) taken away.
// This file only paints and listens; every verdict comes from the same
// module Node audits, and the attract demo plays with the gate's own
// autopilot (nextDigs) — the demo can never cheat with a rule the gate
// did not certify.
//
// Cursor-play so one code path serves keyboard, mouse and phone: arrows/WASD
// move the cursor, Space/A digs (auto-chord on a satisfied number), B/
// Shift/⚑ flags. A left click/tap digs the cell under it; a right click (or
// a long-press on touch) flags it, like the original (#1353).

import React, { useEffect, useRef, useState, useCallback } from 'react'
import PauseOverlay from '../../components/PauseOverlay'
import VirtualControls from '../../components/VirtualControls'
import AttractMessage from '../../components/AttractMessage'
import { MESSAGES, PRESS } from './attract.js'
import { GAMES } from '../../config/games'
import { audioController } from '../../utils/AudioController'
import { mountDbg, unmountDbg } from '../../utils/DebugKit'
import { DIFFS, FIXED_DT, newGame, newCustomGame, customMaxMines, CUSTOM_BOUNDS, dig, flag, chord, step, solve, nextDigs, cloneGame, stateHash, idx, neighbors, mineCounter, recordWin, readBest } from './minefield.js'
import { exposeFeedbackState, unexposeFeedbackState, seedFromQuery } from '../../utils/gameContract'
import WatchButton, { WatchToast, AttractWatchButton } from '../../components/WatchButton'
import { isWatchKey, isTakeoverKey, playWatchStart, playWatchStop, watchSfxLog, WATCH_ATTRACT_HINT } from '../../utils/watch'

const SIM_MS = 1000 * FIXED_DT
const PAD_TOP = 72 // px of fixed chrome band above the board (ARCADE / FEEDBACK)
const HUD_H = 32 // px reserved for the mine-count/timer bar riding above the board
// #12775: the HUD's real stack — its height plus the mb-1.5 (6px) margin below
// it. resize() used to reserve HUD_H alone, a 6px underestimate that stayed
// invisible while the board was letterboxed; once the landscape side layout
// (#10073) releases the pad band and the board fills its budget, the slack
// would push the last clue row under the pad's bottom edge.
const HUD_STACK = HUD_H + 6
// #12780: input-device detection for the copy verbs — capability-based (the
// SSX convention), never event-based: a coarse pointer or touch support means
// the player's hand has no right button, so mouse verbs would be lies.
const TOUCH = typeof window !== 'undefined' && (window.matchMedia?.('(pointer: coarse)')?.matches === true || 'ontouchstart' in window)
const CUR = {
    l: ['ArrowLeft', 'KeyA'], r: ['ArrowRight', 'KeyD'],
    u: ['ArrowUp', 'KeyW'], d: ['ArrowDown', 'KeyS'],
}
const MOVE_KEYS = new Set([...CUR.l, ...CUR.r, ...CUR.u, ...CUR.d])
const DIG_KEYS = new Set(['Space', 'Enter', 'NumpadEnter', 'KeyE'])
const FLAG_KEYS = new Set(['KeyB', 'ShiftLeft', 'ShiftRight'])
// #10944: F2 arms flag mode (the dig verb flags instead of digs). In KEY_SET
// so the browser never gets a chance to eat it for chrome of its own.
const KEY_SET = new Set([...MOVE_KEYS, ...DIG_KEYS, ...FLAG_KEYS, 'F2'])

// #11036: the marquee wears its doors. The original (Windows Minesweeper,
// 1990) carries every difficulty in the menu at start; here the doors were
// keys only, so a phone — which has no keys — could reach COLT and nothing
// else. Each chip dispatches its door key on window (the single input path:
// the same handler a real key rides, the #4489 WATCH-pill pattern), and
// stopPropagation keeps the overlay's tap-to-start from firing a second
// start underneath. Desktop keys 1/2/3/4/C are unchanged.
const DOORS = [
    { code: 'Digit1', label: DIFFS[0].name },
    { code: 'Digit2', label: DIFFS[1].name },
    { code: 'Digit3', label: DIFFS[2].name },
    { code: 'Digit4', label: 'CUSTOM' },
]
const fireDoor = (code) => {
    window.dispatchEvent(new KeyboardEvent('keydown', { code, bubbles: true }))
    window.dispatchEvent(new KeyboardEvent('keyup', { code, bubbles: true }))
}

const NUM_COLORS = ['', '#4aa3ff', '#3fbf5f', '#ff5d6c', '#c07fff', '#ffb04a', '#3fd7d7', '#e8e8e8', '#ff8fb0']

// #1883(5): LED-flavoured 7-segment digits — the clue numbers and the HUD
// counters share one glyph, the arcade family look docs/ART.md asks for.
// Segments: 0 top, 1 top-right, 2 bottom-right, 3 bottom, 4 bottom-left,
// 5 top-left, 6 middle, 7 dot (HUD zero-placeholder ghosts, dim).
// #6543: the pin table was garbled for 0/3/4/5 (old d0 lit top+rights+
// bottom only, old d3 was zero's shape — a clue 3 read as a 0 on the board).
// Bits per the segment order above: 0 top, 1 TR, 2 BR, 3 bottom, 4 BL,
// 5 TL, 6 middle.
const SEG_PINS = [0b00111111, 0b00000110, 0b01011011, 0b01001111, 0b01100110, 0b01011101, 0b01111101, 0b00000111, 0b01111111]
const drawDigit7 = (g, chPx, cyPx, h, color, ghost) => {
    const w = h * 0.58
    const t = Math.max(1.6, h * 0.16)
    const x0 = chPx - w / 2, y0 = cyPx - h / 2, x1 = chPx + w / 2, y1 = cyPx + h / 2
    const ym = cyPx
    // #6543: lit is the caller's word, not a bit inside the segment code.
    // The old `d & 0b100` test read the per-kind codes wrong, so top, middle
    // and left segments ghosted on every digit and the verticals sat in the
    // wrong corners — half-lit glyphs that read as confetti at cell size.
    // The dispatch gate also swallowed segment 6 (middle) into the dot:
    // `k < 6` made every middle a bottom-right pip, so 2/3/5/6/8 lost their
    // waist and 4 grew a stray dot. Gate is `k < 7` now.
    // Verticals now span the full half-height and overlap the horizontals
    // they join, so a clue reads as one connected LED digit.
    const seg = (kind, k, lit) => {
        g.fillStyle = lit ? color : ghost
        g.globalAlpha = lit ? 1 : 0.14
        const ov = t * 0.5
        if (kind === 'h') {
            const y = k === 0 ? y0 : k === 3 ? y1 - t : ym - t / 2
            g.fillRect(x0 + t / 2, y, w - t, k === 6 ? t * 0.85 : t)
        } else if (kind === 'v') {
            const right = k === 1 || k === 2
            const top = k === 1 || k === 5
            const x = right ? x1 - t : x0
            const yA = top ? y0 + ov : ym - t / 2
            const yB = top ? ym + t / 2 : y1 - ov
            g.fillRect(x, yA, t, yB - yA)
        } else {
            g.fillRect(x1 - t, y1 - t, t, t)
        }
        g.globalAlpha = 1
    }
    return {
        on: (k, lit = true) => seg(k < 7 ? (k === 0 || k === 3 || k === 6 ? 'h' : 'v') : 'd', k, lit),
    }
}
// Paint an integer right-aligned in n digits; `ghost` draws the dim
// unlit segments of a VFD panel (the HUD counters), cells pass none.
// #3021: negatives get a real minus glyph in the leading slot and the
// magnitude zero-pads into the remaining digits ("-05"), like the original's
// over-flag warning. Positive output is byte-identical to before.
const drawNum7 = (g, val, n, cxPx, cyPx, digitH, color, ghost) => {
    const v = Math.max(-99, Math.min(999, val))
    const neg = v < 0
    const str = neg
        ? '-' + String(-v).padStart(n - 1, '0')
        : String(v).padStart(n, ' ')
    const stepX = digitH * 0.74
    const x0 = cxPx - (n - 1) * stepX / 2
    for (let k = 0; k < n; k++) {
        const chr = str[k]
        if (chr === '-') {
            // the minus bar, same segment stock: mid-height horizontal,
            // sized like the middle segment of a digit in this slot
            const w = digitH * 0.58
            const t = Math.max(1.6, digitH * 0.16)
            g.fillStyle = color
            g.globalAlpha = 1
            g.fillRect(x0 + k * stepX - w / 2 + t / 2, cyPx - t / 2, w - t, t)
            continue
        }
        const d = drawDigit7(g, x0 + k * stepX, cyPx, digitH, color, ghost)
        if (chr === ' ') {
            // #6543: the placeholder slot is all-ghost — every segment dim.
            if (ghost) for (let s = 0; s < 8; s++) d.on(s, false)
            continue
        }
        const pins = SEG_PINS[+chr]
        for (let s = 0; s < 7; s++) if (pins & (1 << s)) d.on(s)
        if (ghost && +chr === 0) d.on(7)
    }
}

// #1883(2): the reactive face cell — the original's smiley. Presentation
// only: it reads the board state, never writes it.
const FACE_BG = '#ffd23e', FACE_INK = '#171d33', FACE_GLASS = '#222b4d', FACE_RED = '#ff5d6c'
const drawFace = (g, v) => {
    const S = 28, cx = 14, cy = 14
    g.clearRect(0, 0, S, S)
    g.fillStyle = FACE_BG
    g.beginPath(); g.arc(cx, cy, 12, 0, 7); g.fill()
    if (v === 'dead') {
        g.strokeStyle = FACE_INK; g.lineWidth = 2
        g.beginPath(); g.moveTo(6, 7); g.lineTo(11, 12); g.moveTo(11, 7); g.lineTo(6, 12); g.stroke()
        g.beginPath(); g.moveTo(17, 7); g.lineTo(22, 12); g.moveTo(22, 7); g.lineTo(17, 12); g.stroke()
        g.beginPath(); g.arc(cx, 20, 3.4, 0, 7); g.stroke(); g.lineWidth = 1
    } else if (v === 'cool') {
        g.fillStyle = FACE_GLASS
        g.fillRect(4, 9.5, 20, 5)
        g.fillRect(6, 11, 6, 4.5); g.fillRect(16, 11, 6, 4.5)
        g.strokeStyle = FACE_INK; g.lineWidth = 1.6
        g.beginPath(); g.arc(cx, 15, 7, 0.35, Math.PI - 0.35); g.stroke(); g.lineWidth = 1
    } else if (v === 'press') {
        // #3032: the concentrating face — the original puts it on while the
        // mouse button holds a cell down. Eyes narrow to dashes, mouth flattens.
        g.fillStyle = FACE_INK
        g.fillRect(7.5, 10.5, 5, 2); g.fillRect(15.5, 10.5, 5, 2)
        g.fillRect(10, 19, 8, 2)
    } else if (v === 'win') {
        g.fillStyle = FACE_INK
        g.fillRect(7, 10, 4, 2); g.fillRect(17, 10, 4, 2)
        g.strokeStyle = FACE_RED; g.lineWidth = 2
        g.beginPath(); g.arc(cx, 14, 8, 0.3, Math.PI - 0.3); g.stroke()
        g.strokeStyle = FACE_INK; g.lineWidth = 1.6
        g.beginPath(); g.arc(cx, 15, 7, 0.35, Math.PI - 0.35); g.stroke(); g.lineWidth = 1
    } else {
        g.fillStyle = FACE_INK
        g.beginPath(); g.arc(10, 11, 1.7, 0, 7); g.fill()
        g.beginPath(); g.arc(18, 11, 1.7, 0, 7); g.fill()
        g.strokeStyle = FACE_INK; g.lineWidth = 1.6
        g.beginPath(); g.arc(cx, 14, 7, 0.35, Math.PI - 0.35); g.stroke(); g.lineWidth = 1
    }
}

const nextSeed = (s) => (Math.imul(s, 1664525) + 1013904223) >>> 0

// #3026 — the tab's hall-of-fame hardware. The rules live in minefield.js
// (recordWin/readBest, Node-audited); this is only the box the times live in.
const LS = {
    get: (k) => localStorage.getItem(k),
    set: (k, v) => localStorage.setItem(k, v),
}

// #12780 reseat helpers — both measure live DOM rects at call time (resize,
// the per-frame syncHud, the attract-entry rAF), never at render time, and
// both write their style only when the target changes so a per-frame caller
// never thrashes layout.
const rectsIntersect = (a, b) => a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom

// Bullet 1: at 844x390 the toast's 26% top lands it 13px inside the HUD bar.
// When the two rects intersect, drop the toast just below the bar; otherwise
// restore the house 26% explicitly — an empty string would clear React's
// inline style and the wrapper would fall to its static position.
const reseatToast = () => {
    const tw = document.querySelector('[data-sweep-toast="1"]')
    const hud = document.querySelector('[data-sweep-hud="1"]')
    if (!tw || !hud) return
    const hit = rectsIntersect(tw.getBoundingClientRect(), hud.getBoundingClientRect())
    const want = hit ? `${Math.round(hud.getBoundingClientRect().bottom) + 6}px` : '26%'
    if (tw.style.top !== want) tw.style.top = want
}

// Bullet 2: the attract copy stack is one measurable block. In landscape the
// bottom-anchored stack sits on the demo canvas, so when a copy line's rect
// intersects the canvas rect the whole stack scales into the wider side band
// (no pad clusters mount during attract — VirtualControls is play/custom
// only — so both bands are clear chrome). Portrait keeps the stack as-is:
// ruled out of #12780. pb-24's 96px bottom lift rides the transform so the
// stack stays bottom-anchored at any scale.
const reseatAttract = () => {
    const stack = document.querySelector('[data-sweep-attract-stack="1"]')
    const cv = document.querySelector('canvas[data-sweep-stage="1"]')
    if (!stack || !cv) return
    stack.style.transform = ''
    const W = window.innerWidth
    const H = window.innerHeight
    if (W <= H) return
    const cr = cv.getBoundingClientRect()
    let contentW = 0
    let hit = false
    for (const kid of stack.children) {
        const kr = kid.getBoundingClientRect()
        if (!kr.width || !kr.height) continue
        contentW = Math.max(contentW, kr.width)
        if (rectsIntersect(kr, cr)) hit = true
    }
    if (!hit || !contentW) return
    const band = cr.left >= W - cr.right ? { l: 0, w: cr.left } : { l: cr.right, w: W - cr.right }
    const s = Math.min((band.w * 0.92) / contentW, 1)
    if (s < 0.55) return // the band cannot hold readable copy — leave it alone
    const tx = (band.l + band.w / 2) - (W / 2) * s
    const ty = (H - 96) * (1 - s)
    stack.style.transformOrigin = '0 0'
    stack.style.transform = `translate(${tx.toFixed(1)}px, ${ty.toFixed(1)}px) scale(${s.toFixed(3)})`
}

const MinesweeperGame = () => {
    const stageRef = useRef(null)
    const groundRef = useRef(null)
    const [screen, setScreen] = useState('attract')
    const [paused, setPaused] = useState(false)
    const [watching, setWatching] = useState(false) // #1637 WATCH: mirrors the seat flag for the chrome
    const watchingRef = useRef(false)
    const [endInfo, setEndInfo] = useState(null)
    const [diffIdx, setDiffIdx] = useState(0)
    const screenRef = useRef('attract')
    // #10944: shell-side UI state, like screenRef — the engine never sees it.
    const flagModeRef = useRef(false)
    const pausedRef = useRef(false)
    const diffRef = useRef(0)
    // #10954: the custom-density surface. The setup steppers live in a ref
    // (the key handler mutates outside render) with a tick that re-renders
    // the overlay; customSpecRef carries the live spec while a CUSTOM board
    // runs, so "run it back" (R, the over screen, the DEV hook) replays the
    // same field. startCustomRef/toAttractRef bridge the effect's closures
    // to the overlay's tap targets.
    // #10954: the default mine count is the cap FOR those dimensions, computed
    // — a hardcoded 24 went stale when the bounds moved to the proven envelope
    // (cap 18 at 16x12), and the surface displayed a spec the engine rewrote.
    const customSetupRef = useRef({ w: 16, h: 12, mines: customMaxMines(16, 12), row: 0 })
    const [, setSetupTick] = useState(0)
    const [customErr, setCustomErr] = useState('')
    const customSpecRef = useRef(null)
    const startCustomRef = useRef(null)
    const toAttractRef = useRef(null)
    const bumpSetup = useCallback(() => setSetupTick((t) => t + 1), [])
    const setupStep = useCallback((dir, big) => {
        const cu = customSetupRef.current
        const step = big ? 5 : 1
        if (cu.row === 0) cu.w = Math.max(CUSTOM_BOUNDS.w[0], Math.min(CUSTOM_BOUNDS.w[1], cu.w + dir * step))
        else if (cu.row === 1) cu.h = Math.max(CUSTOM_BOUNDS.h[0], Math.min(CUSTOM_BOUNDS.h[1], cu.h + dir * step))
        // #10954: the MINES row steps too — the browser leg caught it dead
        // (arrows played a tone and re-clamped a value they never moved),
        // and the original's Custom carries an arbitrary mine count.
        else cu.mines = Math.max(1, cu.mines + dir * step)
        cu.mines = Math.max(1, Math.min(customMaxMines(cu.w, cu.h), cu.mines))
        audioController.playTone(dir > 0 ? 520 : 480, 0.03, 'square', 0.02)
        setCustomErr('')
        bumpSetup()
    }, [bumpSetup])
    const setupMove = useCallback((d) => {
        const cu = customSetupRef.current
        cu.row = (cu.row + d + 3) % 3
        audioController.playTone(600, 0.03, 'square', 0.02)
        bumpSetup()
    }, [bumpSetup])
    const setupConfirm = () => {
        const cu = customSetupRef.current
        startCustomRef.current?.({ w: cu.w, h: cu.h, mines: cu.mines })
    }
    const setupExit = () => { setCustomErr(''); toAttractRef.current?.() }
    const overAtRef = useRef(0)
    const hudRef = useRef({})
    const setHud = (k) => (el) => { hudRef.current[k] = el }

    // #8917: the minefield sits ON ground, not in a void. The ground wears the
    // dug cells' own material language — dark earth, speckle grain off the same
    // LCG family paintOpen uses, a soft light pool under the board and a vignette
    // at the field's edges. The grain tile is generated once in code (fixed seed,
    // no assets, no per-frame randomness) and tiled at 1:1, so the speckle stays
    // pixel-fine instead of stretching with the viewport.
    useEffect(() => {
        const el = groundRef.current
        if (!el) return
        const t = document.createElement('canvas')
        t.width = 128; t.height = 128
        const g = t.getContext('2d')
        if (!g) return
        let h = 0x9e3779b9
        for (let k = 0; k < 460; k++) {
            h = (Math.imul(h, 1664525) + 1013904223) >>> 0
            const s = 1 + (k & 1)
            g.fillStyle = k % 3 ? 'rgba(4,8,18,0.45)' : 'rgba(140,160,210,0.05)'
            g.fillRect(h & 127, (h >>> 7) & 127, s, s)
        }
        el.style.backgroundImage = [
            `url(${t.toDataURL()})`,
            'radial-gradient(120% 95% at 50% 46%, rgba(74,88,132,0.30) 0%, rgba(36,44,74,0.16) 40%, rgba(10,13,26,0) 72%)',
            'radial-gradient(90% 70% at 50% 44%, rgba(255,196,110,0.07) 0%, rgba(255,196,110,0) 55%)',
            'radial-gradient(140% 115% at 50% 50%, rgba(0,0,0,0) 52%, rgba(0,0,0,0.58) 100%)',
        ].join(', ')
    }, [])

    // #12780: entering attract mounts the copy stack, but nothing resizes then —
    // toAttract does not fire a window resize and syncHud is dormant (gs is
    // null). One rAF past the mount, re-scale the stack against the canvas.
    useEffect(() => {
        if (screen !== 'attract') return undefined
        const id = requestAnimationFrame(reseatAttract)
        return () => cancelAnimationFrame(id)
    }, [screen])

    useEffect(() => {
        const wrap = stageRef.current
        if (!wrap) return undefined
        const setSc = (s) => { screenRef.current = s; setScreen(s) }
        const setDiff = (i) => { diffRef.current = i; setDiffIdx(i) }

        let canvas = null, ctx = null
        let raf = 0, last = 0, acc = 0
        let gs = null
        let plantMs = 0
        let seed = 20261012
        let toast = 0, toastMsg = ''
        let plantPending = null
        let overDelay = 0
        let lastPadEl = null, lastPadH = 0, lastPadBand = -1
        const say = (m) => { toastMsg = m; toast = 100 }
        // #3026 hall of fame: this board's verdict (the DEV probe reads it),
        // and the pending-record flag the over-screen reveal rings the jingle
        // from — the fanfare owns the win tick; the jingle is the name going
        // into the book, so it waits for the screen the record lands on.
        let lastRec = null
        let pendingRecord = false
        // #1637 batch 16 — the seat's plan queue and pacing (6 ticks ≈ 100 ms
        // per dig so the sweep reads as logic, not a flash). The plan is
        // recomputed reactively, never replayed blind.
        let watchPlan = [], watchWait = 0
        // #1883 presentation-only layers (the referee in ./minefield.js never
        // sees any of them — s.flag/s.open/stateHash stay byte-identical):
        // marks[i]: 2 = "?" the player parked on a covered cell (the original's
        // empty -> flag -> ? cycle lives HERE because s.flag is a hard fact the
        // solver and the mine counter read).
        let marks = null
        // cascade: on the win, march a flag onto every unflagged mine one at a
        // time (the original's ~50 ms beat) before the over screen.
        let cascade = []
        let cascTotal = 0
        let cascWait = 0
        let cascDone = false
        const CASCADE_TICKS = 3
        // stagger: a chord's fresh ring opens flicker-cell-by-cell instead of
        // one paint (2 ticks per cell); sim truth opened instantly.
        const stagger = new Map()
        // #3011: rejected chords park their deficit (missing flag count) here —
        // i -> ticks left to flash the pips under the clue (~0.8 s).
        const need = new Map()
        // #3032 press feel — the original answers the PRESS, previews the
        // chord, and commits on RELEASE. Mouse-only: touch already commits on
        // release (the long-press-flag architecture). Presentation + input
        // timing; the referee (minefield.js, stateHash) never sees `press`.
        // preview holds the covered ring the chord would open, so cellPaint
        // can flatten it while the button is down.
        let press = null // { x, y, cx, cy, inside, preview: Set<number> } | null
        const clearPress = () => { press = null }
        // #5180 death juice — presentation only, the referee never sees any of
        // it: the shake clock, the exploded cell, the flash clock and the
        // debris field. All four ride the fixed sim step and reset with the
        // board (newBoard) and with clearPresentation (attract/demo).
        let shakeT = 0
        let flashT = 0
        let boomAt = -1
        let debris = [] // { x, y, vx, vy, life, col } in canvas pixels

        // The play board and the attract demo share one canvas and one cell
        // painter — the demo must never inherit a play board's flags, press,
        // stagger, cascade or dim marks (the attract paints demoG through the
        // same cellPaint). Presentation only; the sim is untouched.
        const clearPresentation = () => {
            marks = null
            cascade = []; cascTotal = 0; cascWait = 0; cascDone = false
            stagger.clear(); need.clear()
            press = null
            shakeT = 0; flashT = 0; boomAt = -1; debris = [] // #5180
        }

        const toAttract = () => { clearPresentation(); setSc('attract') }
        toAttractRef.current = toAttract // #10954: the setup surface's ESC rides the same door

        const buildCanvas = (d) => {
            if (canvas) canvas.remove()
            canvas = document.createElement('canvas')
            canvas.dataset.sweepStage = '1'
            // the board rescales to fit any aspect — letterboxing never
            // happens here, so the rotate prompt has nothing to say (#1353)
            canvas.dataset.adaptive = '1'
            canvas.width = d.w * d.cell
            canvas.height = d.h * d.cell
            canvas.className = 'block'
            canvas.style.imageRendering = 'pixelated'
            canvas.style.touchAction = 'none'
            // #8917: the board rests ON its ground — a contact shadow under the
            // field, so the lit minefield reads as a table the board sits on
            // instead of a sticker on the void. Presentation only: the shadow
            // paints outside the border box, so readback and layout are untouched.
            canvas.style.boxShadow = '0 16px 48px rgba(0,0,0,0.62), 0 4px 12px rgba(0,0,0,0.5)'
            wrap.appendChild(canvas)
            ctx = canvas.getContext('2d')
            ctx.imageSmoothingEnabled = false
            // right-click must not open the browser menu over the board
            canvas.addEventListener('contextmenu', (e) => e.preventDefault())
            resize()
        }

        const newBoard = (di, sd, spec) => {
            seed = sd >>> 0
            // #10954: a custom spec paints its own board; the presets keep
            // the DIFFS path untouched.
            if (spec) {
                gs = newCustomGame(spec, seed)
                buildCanvas(gs)
            } else {
                const d = DIFFS[((di % DIFFS.length) + DIFFS.length) % DIFFS.length]
                gs = newGame(di, seed)
                buildCanvas(d)
            }
            plantMs = 0
            watchPlan = []; watchWait = 0
            marks = new Uint8Array(gs.w * gs.h)
            cascade = []; cascTotal = 0; cascWait = 0; cascDone = false
            stagger.clear(); need.clear()
            press = null // #3032: a new board holds nothing down
            shakeT = 0; flashT = 0; boomAt = -1; debris = [] // #5180: and holds no blast
            lastRec = null; pendingRecord = false // #3026: a new board is a clean sheet at the hall
        }

        // ------------------------------------------------------- audio ----
        const handleEvents = (s) => {
            let floods = 0, floodDug = 0
            while (s.events.length) {
                const e = s.events.shift()
                if (e.t === 'plant') audioController.playSweep(180, 520, 0.22, 'square', 0.06)
                else if (e.t === 'flood') {
                    // #3011: one burst per strum. A chord (or a big zero-zone)
                    // can free several flood regions in the same tick; stacking
                    // every region's sweep machine-gunned the phone speaker. The
                    // total dug still rides the pitch, so a bigger burst still
                    // sounds bigger — it just doesn't stutter.
                    floods++
                    floodDug += e.dug
                }
                else if (e.t === 'flag') audioController.playTone(560, 0.05, 'square', 0.05)
                else if (e.t === 'unflag') audioController.playTone(300, 0.05, 'square', 0.04)
                else if (e.t === 'chord') {
                    audioController.playSweep(420, 780, 0.1, 'square', 0.05)
                    // #1883(4): queue the fresh ring for the staggered paint.
                    // The map is cleared at the chord entry (before minefield
                    // opens anything), so by now it holds exactly this ring.
                    const i0 = idx(s, e.x, e.y)
                    neighbors(s, e.x, e.y, (nx, ny) => {
                        const j = idx(s, nx, ny)
                        if (j !== i0 && s.open[j]) stagger.set(j, stagger.size * 2)
                    })
                }
                else if (e.t === 'dry') audioController.playTone(140, 0.04, 'square', 0.025)
                else if (e.t === 'nope') {
                    // #3011: the reject blip was the quietest sound on the board
                    // (0.03) — under phone volume it read as silence, so a wrong
                    // shield looked like a dead button. At dig level now, and the
                    // engine's deficit paints as pips under the clue (see cellPaint)
                    // so "needs N more flags" lands even with the sound off.
                    audioController.playTone(110, 0.06, 'sawtooth', 0.045)
                    if (e.deficit > 0) need.set(idx(s, e.x, e.y), 48)
                }
                else if (e.t === 'boom') {
                    audioController.playNoise(0.5, 0.16)
                    // #5180: the boom finally looks like one. Shake, flash and
                    // debris are shell-side clocks — minefield.js still only
                    // ever emits { t:'boom', x, y }.
                    boomAt = idx(s, e.x, e.y)
                    shakeT = 20
                    flashT = 10
                    const bx = e.x * s.cell + s.cell / 2
                    const by = e.y * s.cell + s.cell / 2
                    for (let k = 0; k < 12; k++) {
                        const ang = (Math.PI * 2 * k) / 12 + Math.random() * 0.5
                        const spd = 1.1 + Math.random() * 2.1
                        debris.push({
                            x: bx, y: by,
                            vx: Math.cos(ang) * spd,
                            vy: Math.sin(ang) * spd - 1.1,
                            life: 22 + ((Math.random() * 10) | 0),
                            col: k % 3 === 0 ? '#ffb04a' : k % 3 === 1 ? '#ff5d6c' : '#8a93b8',
                        })
                    }
                }
                else if (e.t === 'win') audioController.playSweep(320, 980, 0.6, 'square', 0.08)
            }
            if (floods) audioController.playSweep(300 + (floods === 1 ? floodDug : Math.min(floodDug, 40)) * 6, 640, 0.12, 'triangle', floods > 1 ? 0.055 : 0.045)
        }

        // #3026: the single play→over reveal. A new record rings the hall
        // jingle here — three rising notes after the fanfare has had its
        // moment — because the record is what the player came for.
        const toOver = () => {
            if (pendingRecord) {
                pendingRecord = false
                audioController.playTone(880, 0.07, 'square', 0.05, 0)
                audioController.playTone(1174, 0.07, 'square', 0.05, 0.09)
                audioController.playTone(1568, 0.14, 'square', 0.05, 0.18)
            }
            setSc('over')
        }

        const finish = (s) => {
            if (s.end !== 'win' && s.end !== 'dead') return
            // #3026 honesty gate: read the seat flag BEFORE the racer-rule
            // release. A field the prover swept (WATCH, #1637) is the
            // referee's sweep, not the player's, and never enters the hall.
            // The attract demo needs no gate: it drives demoG, which never
            // reaches this function.
            const wasSeated = watchingRef.current
            // racer rule: the route's end releases the seat, silently
            if (watchingRef.current) { watchingRef.current = false; setWatching(false) }
            overAtRef.current = performance.now()
            let wrong = 0
            for (let i = 0; i < s.w * s.h; i++) if (s.flag[i] && !s.mines[i]) wrong++
            // #3026 — the verdict of this win against the stored best times.
            let best = null, record = false
            // #10954: custom runs keep their own honest time — the shared
            // book is keyed by difficulty name, and one "CUSTOM" name would
            // mix a 4x4 warm-up with a 30x16 monster under one entry.
            if (s.end === 'win' && !wasSeated && s.diff !== 'CUSTOM') {
                const rec = recordWin(LS.get, LS.set, s.diff, s.sec)
                best = rec.best
                record = rec.record
                if (record) pendingRecord = true
            } else if (s.end === 'win' && s.diff !== 'CUSTOM') {
                best = readBest(LS.get, s.diff) // the seat swept it — show the book, don't write it
            }
            lastRec = s.end === 'win' ? { diff: s.diff, sec: s.sec, best, record, seated: wasSeated } : null
            setEndInfo({
                end: s.end, why: s.why, sec: s.sec, score: s.score,
                mines: s.totalMines, diff: s.diff, wrong, best, record,
            })
            if (s.end === 'win') {
                // #1883(3): the original flagged the leftovers one tile at a
                // time before the fanfare; the over screen waits for the
                // march (any key or tap skips it — it stays skippable).
                cascade = []
                for (let i = 0; i < s.w * s.h; i++) if (s.mines[i] && !s.flag[i]) cascade.push(i)
                cascTotal = cascade.length
                cascWait = CASCADE_TICKS
                say('FIELD SWEPT')
                if (!cascade.length) toOver()
            } else overDelay = 40
        }        // The one dig path: keyboard, tap and the DEV hook all land here so
        // the harness and the player never drive different code.
        const actDig = (x, y) => {
            clearPress() // #3032: any committed dig outranks a held press visual
            if (!gs || gs.end || screenRef.current !== 'play' || plantPending) return
            if (gs.planted) {
                stagger.clear() // a fresh action outranks the last flicker
                const i = idx(gs, x, y)
                if (marks) marks[i] = 0 // a dig takes the cell out of the cycle
                const openedNum = gs.open[i] && gs.clue[i] > 0
                if (openedNum) {
                    // #3011: EVERY tap on a live clue goes to the engine's chord,
                    // satisfied or not. The duplicated satisfaction pre-check here
                    // sent the unsatisfied case on to dig(), whose generic dry-dig
                    // blip was all a phone player ever heard — the engine's distinct
                    // nope (and its deficit) never reached them. The engine owns
                    // the verdict: chord opens, nope says why.
                    chord(gs, x, y)
                    handleEvents(gs)
                    finish(gs)
                    return
                }
                dig(gs, x, y)
                handleEvents(gs)
                finish(gs)
                return
            }
            say('SCANNING MINEFIELD...')
            paint()
            plantPending = { x, y }
            setTimeout(() => {
                const p = plantPending
                plantPending = null
                if (!p || screenRef.current !== 'play' || gs.planted) return
                const t0 = performance.now()
                try {
                    dig(gs, p.x, p.y)
                } catch {
                    // #10954: a custom density the slack solver cannot prove
                    // is an honest refusal, not a crash — the player goes
                    // back to the steppers with the reason on the surface.
                    setCustomErr('NO FAIR BOARD AT THIS DENSITY — LOWER THE MINES')
                    setSc('custom')
                    return
                }
                plantMs = Math.round(performance.now() - t0)
                handleEvents(gs)
                finish(gs)
                // #1353: the plant timing was dev text a first-time player
                // could not parse; the honest line teaches the verbs.
                // #12780: the verbs follow the hand — a finger has no right
                // button, so the touch page says TAP / HOLD; the desktop line
                // is byte-identical to the one sweepplay pins.
                say(TOUCH ? 'TAP A TILE TO DIG · HOLD TO FLAG' : 'CLICK TO DIG · RIGHT-CLICK TO FLAG')
            }, 30)
        }

        const actFlag = (x, y) => {
            if (!gs || gs.end || screenRef.current !== 'play' || !gs.planted) return
            const i = idx(gs, x, y)
            if (gs.open[i]) return
            // #1883(1): the original's three-state cycle on one verb —
            // empty -> flag -> "?" -> empty. The "?" is the shell's, never
            // the board's: s.flag stays the solver's hard fact and the mine
            // counter (totalMines - s.flags) ignores it by construction.
            const m = marks ? marks[i] : 0
            if (m === 2) {
                // ? -> empty: the board never held this mark, so the shell owns
                // the sound (flag/unflag blips stay tied to s.flag moves).
                audioController.playTone(360, 0.04, 'square', 0.03)
                if (marks) marks[i] = 0
                return
            }
            flag(gs, x, y)
            if (marks) marks[i] = gs.flag[i] ? 1 : 2
            handleEvents(gs)
        }

        const moveCursor = (dx, dy) => {
            if (!gs) return
            gs.cursor.x = Math.max(0, Math.min(gs.w - 1, gs.cursor.x + dx))
            gs.cursor.y = Math.max(0, Math.min(gs.h - 1, gs.cursor.y + dy))
        }

        // #1637 WATCH: the prover at the controls. nextDigs is the gate's OWN
        // autopilot — the same solver the fairness gate certifies every board
        // with (subset-core, chord-forbidden) and the attract demo runs — fed
        // into the real dig path (actDig, auto-chord intact), so the seat can
        // only dig what the referee proved safe. First action digs the center,
        // as in the demo: the original guarantees the first click is safe, and
        // the gate plants AT that click.
        const watchTick = () => {
            if (!gs || gs.end || screenRef.current !== 'play' || plantPending) return
            if (!gs.planted) { actDig(gs.w >> 1, gs.h >> 1); return }
            if (watchWait > 0) { watchWait--; return }
            while (watchPlan.length && gs.open[idx(gs, watchPlan[0].x, watchPlan[0].y)]) watchPlan.shift()
            if (!watchPlan.length) watchPlan = nextDigs(gs)
            if (!watchPlan.length) return // a gated board empties the plan only at the sweep
            const p = watchPlan.shift()
            if (gs.open[idx(gs, p.x, p.y)]) return
            gs.cursor.x = p.x; gs.cursor.y = p.y
            watchWait = 6
            actDig(p.x, p.y)
        }

        // ------------------------------------------------------- paint ----
        // #8012: the dug cell wears its own material — recessed earth, not a
        // void. The covered slate is raised (light rim top/left, shadow bottom/
        // right, per-tile tint + grain + mortar seam, #6862/#5946); the opened
        // cell inverts the bevel and keeps the same seed family, so the board
        // reads as one material dug INTO rather than a flat hole beside raised
        // tiles (docs/ART.md criterion 3: texture, not flat fills). The chord
        // preview (#3032) paints through this same helper — the preview must
        // stay pixel-identical to what the release opens. The cell centre stays
        // clean (tint within ±6, grain snapped out of the centre box) because
        // sweepplay samples the centre pixel of a previewed ring cell.
        const paintOpen = (px, py, c, i) => {
            const seed = (i * 2654435761 + 0x9e3779b9) >>> 0
            const tint = (((seed >>> 16) & 0xff) / 255 - 0.5) * 10 // ±5 per channel
            ctx.fillStyle = `rgb(${16 + tint | 0},${21 + tint | 0},${39 + tint | 0})`
            ctx.fillRect(px, py, c, c)
            // recessed bevel: shadow inside top+left, catch-light bottom/right.
            // Two-step bands (#10052): the old single 2px shadow / 1px α0.10
            // catch-light vanished at play scale, so dug cells read as flat
            // voids instead of earth sunk into the board. Every blend here —
            // and the grain below — stays under the 120 max-channel ink
            // threshold sweepplay uses to pin the 7-segment clue bars.
            ctx.fillStyle = 'rgba(4,7,16,0.85)'
            ctx.fillRect(px, py, c, 2)
            ctx.fillRect(px, py, 2, c)
            ctx.fillStyle = 'rgba(4,7,16,0.40)'
            ctx.fillRect(px, py + 2, c, 2)
            ctx.fillRect(px + 2, py, 2, c)
            // #12247: the catch-light band was α0.20 — at play scale it read as
            // nothing and the sunk earth still photographed as a flat void; the
            // declared overhead light needs its bottom-right face to land.
            ctx.fillStyle = 'rgba(126,146,196,0.32)'
            ctx.fillRect(px, py + c - 2, c, 2)
            ctx.fillRect(px + c - 2, py, 2, c)
            // soil grain: seeded speckles off the same LCG family as the slate,
            // snapped out of the centre box so the centre pixel stays the base
            // (sweepplay samples the centre pixel of a previewed ring cell)
            let h = seed
            const n = c >= 16 ? 6 : 3
            const lo = Math.round(c * 0.35), hi = Math.round(c * 0.65)
            for (let k = 0; k < n; k++) {
                h = (Math.imul(h, 1664525) + 1013904223) >>> 0
                const u = (h & 0xff) / 255, v = ((h >>> 8) & 0xff) / 255
                const sw = Math.max(1, Math.round(c * 0.12))
                let lx = 3 + Math.round(u * (c - 4 - sw))
                let ly = 3 + Math.round(v * (c - 4 - sw))
                if (lx + sw > lo && lx < hi && ly + sw > lo && ly < hi) {
                    lx = u < 0.5 ? Math.max(3, lo - sw - 1) : Math.min(c - 3 - sw, hi + 1)
                }
                // #12247: the light speckle was α0.15 — under the 120 max-channel
                // ink threshold sweepplay pins its clue bars at, and still read
                // as flat at play scale; 0.22 keeps the headroom (≈80 max).
                ctx.fillStyle = k % 2 === 0 ? 'rgba(4,8,18,0.55)' : 'rgba(150,170,220,0.22)'
                ctx.fillRect(px + lx, py + ly, sw, sw)
            }
            // mortar seam — same family as the covered tile's
            ctx.strokeStyle = 'rgba(6,10,22,0.6)'
            ctx.lineWidth = 1
            ctx.strokeRect(px + .5, py + .5, c - 1, c - 1)
        }
        const cellPaint = (s, x, y) => {
            const i = idx(s, x, y)
            const c = s.cell
            const px = x * c, py = y * c
            const revealed = !!s.open[i] && !stagger.has(i)
            const cascPaint = cascDone
                ? (s.mines[i] && !s.flag[i])
                : cascade.length > 0 && s.mines[i] && !s.flag[i] && cascade.indexOf(i) < cascTotal - cascWait
            const dead = s.end === 'dead'
            if (revealed) {
                paintOpen(px, py, c, i)
                if (s.mines[i]) {
                    if (i === boomAt) {
                        // #5180: the stepped-on mine wears the blast — white-hot
                        // for the first flashes (the flash clock, not s.tick:
                        // the sim stops stepping once dead), then a red wash
                        // under the glyph so it reads as THE mine, not one
                        // more revealed mine.
                        ctx.fillStyle = flashT > 0 ? (flashT % 4 < 2 ? '#ffe9a8' : '#ff5d6c') : 'rgba(255,60,80,0.30)'
                        ctx.fillRect(px, py, c, c)
                    }
                    ctx.fillStyle = '#ff5d6c'
                    ctx.beginPath(); ctx.arc(px + c / 2, py + c / 2, c * 0.32, 0, 7); ctx.fill()
                    ctx.fillStyle = '#000'
                    ctx.fillRect(px + c * .5 - 1, py + c * .18, 2, c * .64)
                    ctx.fillRect(px + c * .18, py + c * .5 - 1, c * .64, 2)
                } else if (s.clue[i] > 0) {
                    // #1883(5): the clue is a 7-segment glyph, not a font (the
                    // digits join the HUD counters as one LED family).
                    drawNum7(ctx, s.clue[i], 1, px + c / 2, py + c / 2 + 1, c * 0.62, NUM_COLORS[s.clue[i]] || '#fff', null)
                    if (need.has(i)) {
                        // #3011: deficit pips — the flags this chord still wants,
                        // amber (the "act on it" hue), one square per missing flag
                        // (capped at 4; COLT clues top out at 3, and >4 wants the
                        // count, not the pips). Blinks with the cursor's beat so
                        // it reads as an invitation, not a penalty.
                        const n = Math.min(need.get(i), 4)
                        const d = Math.max(2, Math.round(c * 0.12))
                        const y0 = py + c - d - 2
                        const x0 = px + (c - (n * d + (n - 1) * 2)) / 2
                        ctx.fillStyle = (s.tick >> 3) % 2 ? '#ffb04a' : '#7a5a26'
                        for (let k = 0; k < n; k++) ctx.fillRect(x0 + k * (d + 2), y0, d, d)
                    }
                }
            } else {
                // #3032 press feel: while the mouse holds a cell, the held tile
                // sinks (bevel flips) and, if the press sits on an opened
                // number, its whole covered ring flattens to the open look —
                // the original's chord preview. Both live only while the cursor
                // stays on the pressed cell (press.inside), so dragging off
                // un-flattens the ring ahead of the cancel.
                const pressing = press && press.inside && !s.end && screenRef.current === 'play'
                if (pressing && press.preview.has(i)) {
                    paintOpen(px, py, c, i)
                    return
                }
                const sunk = !!(pressing && i === idx(s, press.x, press.y))
                const lift = s.planted ? 0 : 1
                // #6862 texture: the slate itself is per-tile — every cell
                // draws its own slight tint off the same seed family, so the
                // board reads as a grid of physical tiles instead of one
                // flat sheet (docs/ART.md #3). The sunk press-hold tile is
                // deliberately exempt: it must stay a flat #2a3554 — the
                // sweepplay leg grades it flat against exactly that fill,
                // and a ±9 tint beside the planted-lift #333f5f would miss.
                const seed2 = (i * 2654435761 + 0x9e3779b9) >>> 0
                const tint = sunk ? 0 : (((seed2 >>> 16) & 0xff) / 255 - 0.5) * 18 // ±9 per channel
                const base = sunk ? [42, 53, 84] : lift ? [58, 70, 104] : [51, 63, 95]
                ctx.fillStyle = sunk ? '#2a3554' : `rgb(${base[0] + tint | 0},${base[1] + tint | 0},${base[2] + tint | 0})`
                ctx.fillRect(px, py, c, c)
                ctx.fillStyle = sunk ? '#232c47' : lift ? '#5e719e' : '#56679a'
                ctx.fillRect(px, py, c, 2); ctx.fillRect(px, py, 2, c)
                // #5946 texture: subtle deterministic per-cell grain so the
                // covered board reads as individual tiles instead of flat
                // slate (docs/ART.md #3). Seeded off the cell index — every
                // cell keeps its own speckle layout, no per-frame randomness,
                // purely cosmetic. The sunk press-hold tile stays clean flat.
                if (!sunk) {
                    let h = (i * 2654435761 + 0x9e3779b9) >>> 0
                    // mortar seam: a 1px inner line just inside the bevel rim,
                    // so each tile reads as its own physical tile — bricks
                    // have mortar. Sits just inside the 2px highlight and
                    // shadow, so the raised look is lighting + seam + grain
                    // rather than one flat fill.
                    ctx.strokeStyle = 'rgba(10,16,34,0.55)'
                    ctx.lineWidth = 1
                    ctx.strokeRect(px + 2.5, py + 2.5, c - 5, c - 5)
                    const n = c >= 16 ? 3 : 2
                    for (let k = 0; k < n; k++) {
                        h = (Math.imul(h, 1664525) + 1013904223) >>> 0
                        const u = (h & 0xff) / 255, v = ((h >>> 8) & 0xff) / 255
                        const sw = Math.max(1, Math.round(c * 0.10))
                        const sx = px + 3 + Math.round(u * (c - 4 - sw))
                        const sy = py + 3 + Math.round(v * (c - 4 - sw))
                        ctx.fillStyle = k % 2 === 0 ? 'rgba(8,13,28,0.38)' : 'rgba(255,255,255,0.09)'
                        ctx.fillRect(sx, sy, sw, sw)
                    }
                }
                ctx.fillStyle = sunk ? '#4d5c88' : '#232c47'
                ctx.fillRect(px, py + c - 2, c, 2); ctx.fillRect(px + c - 2, py, 2, c)
                if (s.flag[i] || cascPaint) {
                    const wrongFlag = dead && !s.mines[i]
                    ctx.fillStyle = wrongFlag ? '#888' : '#ff5d6c'
                    ctx.beginPath()
                    ctx.moveTo(px + c * .32, py + c * .22)
                    ctx.lineTo(px + c * .72, py + c * .38)
                    ctx.lineTo(px + c * .32, py + c * .54)
                    ctx.closePath(); ctx.fill()
                    ctx.fillStyle = '#ddd'
                    ctx.fillRect(px + c * .3, py + c * .22, 2, c * .55)
                    if (wrongFlag) {
                        ctx.strokeStyle = '#ff2244'; ctx.lineWidth = 2
                        ctx.beginPath(); ctx.moveTo(px + 3, py + 3); ctx.lineTo(px + c - 3, py + c - 3)
                        ctx.moveTo(px + c - 3, py + 3); ctx.lineTo(px + 3, py + c - 3); ctx.stroke()
                        ctx.lineWidth = 1
                    }
                } else if (marks && marks[i] === 2 && !s.flag[i] && !cascPaint) {
                    // #1883(1) + #3011: the dim "?" park — the original's note
                    // to self, NOT a claim. It started at #9fb0e8, as bright as
                    // a flag, and phone players tried to count it into chords
                    // (the engine has never read it — s.flag decides). Darker
                    // and grayer than the flag's red reads "memo", not "mine".
                    ctx.fillStyle = '#77819f'
                    ctx.font = `bold ${Math.round(c * 0.62)}px monospace`
                    ctx.textAlign = 'center'; ctx.textBaseline = 'middle'
                    ctx.fillText('?', px + c / 2, py + c / 2 + 1)
                } else if (dead && s.mines[i]) {
                    ctx.fillStyle = '#ff5d6c'
                    ctx.beginPath(); ctx.arc(px + c / 2, py + c / 2, c * 0.3, 0, 7); ctx.fill()
                }
            }
        }

        const paint = () => {
            if (!canvas || !gs) return
            const d = gs
            const c = gs.cell
            ctx.fillStyle = '#0b0e1d'
            ctx.fillRect(0, 0, canvas.width, canvas.height)
            for (let y = 0; y < gs.h; y++) for (let x = 0; x < gs.w; x++) cellPaint(gs, x, y)
            if (screenRef.current === 'play' && !gs.end) {
                const t = Math.floor(gs.tick / 8) % 2
                // #10944: the cursor names the verb you are about to commit —
                // amber/white digs, flag-red/white claims (docs/ART.md Rule 1).
                ctx.strokeStyle = flagModeRef.current ? (t ? '#ff5d6c' : '#fff') : (t ? '#ffd23e' : '#fff')
                ctx.lineWidth = 2
                ctx.strokeRect(gs.cursor.x * c + 1, gs.cursor.y * c + 1, c - 2, c - 2)
                ctx.lineWidth = 1
            }
            // #5180: boom debris drawn last — tiles kicked out of the
            // stepped-on mine fly over the board. Squares, no assets.
            for (let k = 0; k < debris.length; k++) {
                const p = debris[k]
                ctx.fillStyle = p.col
                const sz = p.life > 12 ? 3 : 2 // shrink as they die
                ctx.fillRect(Math.round(p.x), Math.round(p.y), sz, sz)
            }
            void d
        }

        // The attract marquee shows THE demo board — the same cells, the same
        // language, the same painter the play screen uses (docs/ART.md #6).
        // The amber scanlines and noise field are gone: the game is the art.
        const paintDemo = () => {
            if (!canvas || !demoG) return
            ctx.fillStyle = '#0b0e1d'
            ctx.fillRect(0, 0, canvas.width, canvas.height)
            for (let y = 0; y < demoG.h; y++)
                for (let x = 0; x < demoG.w; x++)
                    cellPaint(demoG, x, y)
        }

        // --------------------------------------------------- attract ----
        let demoG = null, demoTimer = 0, demoPlan = []
        const buildDemo = () => {
            // COLT/SAPPER only: GENERAL can cost ~2s to plant, and the
            // attract loop must never freeze the marquee mid-shuffle.
            const di = Math.floor(Date.now() / 25000) % 2
            demoG = newGame(di, (Date.now() >>> 4) ^ 0xbeef)
            buildCanvas(DIFFS[di])
            clearPresentation()
            const s = demoG
            const fx = s.w >> 1, fy = s.h >> 1
            try { dig(s, fx, fy) } catch { /* density always fine here */ }
            s.events.length = 0
            demoPlan = nextDigs(s)
            demoTimer = 0
        }

        const tickDemo = () => {
            demoTimer++
            if (!demoG || demoG.end || (demoPlan.length && demoTimer % 7)) {
                if (demoG && demoG.end && demoTimer > 90) buildDemo()
                return
            }
            if (!demoPlan.length) { demoTimer = demoTimer > 60 ? 91 : demoTimer; if (demoTimer > 60) buildDemo(); return }
            const p = demoPlan.shift()
            if (!p) return
            step(demoG)
            dig(demoG, p.x, p.y)
            demoG.events.length = 0
            if (!demoPlan.length) demoPlan = nextDigs(demoG)
        }

        // ------------------------------------------------------ frame ----
        const syncHud = () => {
            const h = hudRef.current
            const s = gs
            if (!s) return
            // #3021: the signed counter — over-flagging reads −05 like the
            // original, not 000. mineCounter clamps at the display floor.
            const left = mineCounter(s)
            const mcv = hudRef.current.mctx, tcv = hudRef.current.tctx, fcv = h.face
            if (mcv) { const g = mcv.getContext('2d'); g.clearRect(0, 0, 64, 20); drawNum7(g, left, 3, 32, 10, 14, '#ff6b7a', '#3a1015') }
            if (tcv) { const g = tcv.getContext('2d'); g.clearRect(0, 0, 64, 20); drawNum7(g, s.sec, 3, 32, 10, 14, '#5fd0ff', '#0f2836') }
            if (fcv) drawFace(fcv.getContext('2d'),
                s.end === 'dead' ? 'dead' : s.end === 'win' ? 'win'
                    : press && press.inside ? 'press' // #3032: concentrating while held
                        : s.opened > 1 ? 'cool' : 'smile')
            if (h.toast) { h.toast.textContent = toastMsg; h.toast.style.opacity = toast > 0 ? '1' : '0' }
            if (toast > 0 && !pausedRef.current) toast--
            // the pad mounts/unmounts on keyboard-vs-touch use without firing a
            // resize — watch its presence so the board refits the moment the
            // band appears or clears (#1353). #12775: the published band
            // (--vcpad-h) lands ~1 rAF AFTER the pad mounts (#9218/#12648), so
            // the watch reads it too — a landscape rotation whose publish says
            // 0 over the side layout would otherwise keep the raw-measured
            // reserve for the whole session (#10367's stale-stage trap).
            const pe = document.querySelector('[data-vc="1"]')
            const ph = pe ? Math.round(pe.getBoundingClientRect().height) : 0
            const pb = pe ? publishedBand() : -1
            if (pe !== lastPadEl || ph !== lastPadH || pb !== lastPadBand) { lastPadEl = pe; lastPadH = ph; lastPadBand = pb; resize() }
            // #12780: the toast's 26% top can land inside the HUD bar in short
            // landscape; re-measure every frame while the toast is up (the
            // helper writes only on change, so a quiet frame costs two rects).
            if (toast > 0) reseatToast()
        }

        const frame = (ts) => {
            raf = requestAnimationFrame(frame)
            if (!last) last = ts
            const ft = Math.min(ts - last, 250)
            last = ts
            const sc = screenRef.current
            if (pausedRef.current) return
            acc += ft
            while (acc >= SIM_MS) {
                acc -= SIM_MS
                if (sc === 'attract') tickDemo()
                else if (sc === 'play' && gs && gs.planted && !gs.end) step(gs)
                // #1883 presentation clocks (shell-side; the sim already banked
                // these states — this only paces what the eye gets).
                for (const [j, n] of stagger) { if (n <= 1) stagger.delete(j); else stagger.set(j, n - 1) }
                for (const [j, n] of need) { if (n <= 1) need.delete(j); else need.set(j, n - 1) }
                // #5180 death juice clocks: the engine stops stepping the
                // moment `end` latches, so the blast finishes on shell time —
                // shake, flash and debris run out while the board waits out
                // overDelay. Presentation only; the referee sees none of it.
                if (sc === 'play') {
                    if (shakeT > 0) shakeT--
                    if (flashT > 0) flashT--
                    for (let k = debris.length - 1; k >= 0; k--) {
                        const p = debris[k]
                        p.x += p.vx; p.y += p.vy; p.vy += 0.16; p.life--
                        if (p.life <= 0) debris.splice(k, 1)
                    }
                }
                if (cascade.length && sc === 'play' && --cascWait <= 0) {
                    cascade.shift()
                    audioController.playTone(560, 0.05, 'square', 0.05) // the shared flag blip
                    cascWait = CASCADE_TICKS
                    if (!cascade.length) { cascDone = true; overDelay = 24 }
                }
                if (sc === 'play' && watchingRef.current) watchTick()
                if (overDelay > 0 && --overDelay === 0 && gs && gs.end && screenRef.current === 'play') toOver()
            }
            if (sc === 'attract') paintDemo()
            else paint()
            // #5180: the shake rides the canvas CSS transform — the pixel
            // grid, bevels and flat fills stay untouched, and the offset
            // clears the instant the clock runs out.
            if (canvas && shakeT > 0 && sc === 'play') {
                const amp = shakeT > 13 ? 3 : shakeT > 6 ? 2 : 1
                canvas.style.transform = 'translate(' + ((Math.random() * 2 - 1) * amp).toFixed(1) + 'px,' + ((Math.random() * 2 - 1) * amp).toFixed(1) + 'px)'
            } else if (canvas && canvas.style.transform) canvas.style.transform = ''
            syncHud()
        }

        // #10954: the custom board's entry — same plumbing as startPlay,
        // with the spec carrying the field instead of a DIFFS index.
        const startCustom = (spec, sd) => {
            setDiff(3)
            customSpecRef.current = spec
            setCustomErr('')
            flagModeRef.current = false // #10944: a fresh field always starts in dig mode
            if (sd !== undefined) seed = sd >>> 0
            else {
                // #1473: honor ?seed=N so a filed report replays this exact board
                const pin = seedFromQuery()
                if (pin != null) seed = pin >>> 0
            }
            newBoard(3, seed, spec)
            setEndInfo(null)
            overDelay = 0
            setSc('play')
            audioController.playSweep(220, 660, 0.25, 'square', 0.07)
        }
        startCustomRef.current = startCustom

        const startPlay = (di, sd) => {
            // #10954: door 3 is the custom surface's board — every "run the
            // current difficulty back" call site (the over screen, R, the
            // DEV hook) lands here, so the delegation lives inside it.
            if (di === 3) return startCustom(customSpecRef.current || { w: 16, h: 12, mines: 24 }, sd)
            setDiff(di)
            flagModeRef.current = false // #10944: a fresh field always starts in dig mode
            if (sd !== undefined) seed = sd >>> 0
            else {
                // #1473: honor ?seed=N so a filed report replays this exact board
                const pin = seedFromQuery()
                if (pin != null) seed = pin >>> 0
            }
            newBoard(di, seed)
            setEndInfo(null)
            overDelay = 0
            setSc('play')
            audioController.playSweep(220, 660, 0.25, 'square', 0.07)
        }

        // ------------------------------------------------- input ----
        const onDown = (e) => {
            const code = e.shiftKey && e.code === 'Slash' ? 'Question' : e.code
            if (code === 'Question') { pausedRef.current = !pausedRef.current; setPaused(pausedRef.current); clearPress(); return }
            // #1883(3): the flag march is skippable — any key finishes it.
            if (cascade.length) { cascade = []; cascDone = true; stagger.clear(); toOver(); return }
            // #1637 WATCH: Y seats the referee; any driving key hands back and
            // still lands where the player aimed it (the takeover digs/moves).
            if (isWatchKey(e)) {
                watchingRef.current = !watchingRef.current; setWatching(watchingRef.current)
                if (watchingRef.current) { watchPlan = []; watchWait = 0; playWatchStart() } else playWatchStop()
                return
            }
            if (watchingRef.current && isTakeoverKey(e)) { watchingRef.current = false; setWatching(false); playWatchStop() }
            if (KEY_SET.has(e.code)) e.preventDefault()
            const sc = screenRef.current
            if (sc === 'attract') {
                if (e.code === 'Digit1') return startPlay(0)
                if (e.code === 'Digit2') return startPlay(1)
                if (e.code === 'Digit3') return startPlay(2)
                // #10954: door 4 — the custom-density setup surface.
                if (e.code === 'Digit4' || e.code === 'KeyC') { setSc('custom'); return }
                startPlay(diffRef.current); return
            }
            if (sc === 'over') {
                if (performance.now() - overAtRef.current < 800) return
                if (e.code === 'Enter' || e.code === 'KeyR') { seed = nextSeed(seed); return startPlay(diffRef.current) }
                toAttract(); return
            }
            // #10954: the setup surface — a stepper, not a form. Left/right
            // steps the selected row (shift = 5), up/down walks the rows,
            // Space/Enter digs in, Escape returns to the marquee. The pad's
            // arrows + A are the same instrument (VirtualControls rides it).
            if (sc === 'custom') {
                if (e.code === 'ArrowLeft' || e.code === 'KeyA') return setupStep(-1, e.shiftKey)
                if (e.code === 'ArrowRight' || e.code === 'KeyD') return setupStep(1, e.shiftKey)
                if (e.code === 'ArrowUp' || e.code === 'KeyW') return setupMove(-1)
                if (e.code === 'ArrowDown' || e.code === 'KeyS') return setupMove(1)
                if (e.code === 'Space' || e.code === 'Enter') return setupConfirm()
                if (e.code === 'Escape' || e.code === 'Backspace') return setupExit()
                return
            }
            if (pausedRef.current || sc !== 'play') return
            // #10944: F2 arms flag mode — the dig verb claims instead of
            // digs, so one hand can drive a flags-only pass; F2 again hands
            // the field back to digging. Dead boards ignore it (the march
            // owns every key until the over screen lands).
            if (e.code === 'F2') {
                if (gs && !gs.end) {
                    flagModeRef.current = !flagModeRef.current
                    audioController.playTone(flagModeRef.current ? 620 : 380, 0.05, 'square', 0.03)
                    paint() // the cursor cue flips on the very next frame
                }
                return
            }
            // #10934: the keyboard face — R runs the field back mid-play,
            // the same verb the over screen already offers.
            if (e.code === 'KeyR') { seed = nextSeed(seed); return startPlay(diffRef.current) }
            if (MOVE_KEYS.has(e.code)) {
                if (CUR.l.includes(e.code)) moveCursor(-1, 0)
                if (CUR.r.includes(e.code)) moveCursor(1, 0)
                if (CUR.u.includes(e.code)) moveCursor(0, -1)
                if (CUR.d.includes(e.code)) moveCursor(0, 1)
            } else if (DIG_KEYS.has(e.code)) {
                // #10944: in flag mode the dig verb IS the flag verb. Mouse
                // verbs never change — right-click flags whether or not the
                // mode is armed; only the keyboard dig is rerouted.
                if (flagModeRef.current) actFlag(gs.cursor.x, gs.cursor.y)
                else actDig(gs.cursor.x, gs.cursor.y)
            } else if (FLAG_KEYS.has(e.code)) {
                actFlag(gs.cursor.x, gs.cursor.y)
            }
        }
        // #1353: mouse and touch verbs, as in the original — left digs,
        // right flags, and a touch long-press flags (phones have no right
        // button). A touch therefore digs on release, so the long-press
        // timer can cancel the dig before it lands.
        const LONGPRESS_MS = 450
        let lpTimer = null, lpFired = false, lpPt = null
        const clearLongPress = () => { if (lpTimer) { clearTimeout(lpTimer); lpTimer = null } }
        const onPointer = (e) => {
            const sc = screenRef.current
            if (sc === 'attract') { startPlay(0); return }
            if (sc === 'over') {
                if (performance.now() - overAtRef.current < 800) return
                toAttract(); return
            }
            if (sc !== 'play' || pausedRef.current || !canvas) return
            // #10934: the original's smiley IS the New button — the face
            // answers a click with a fresh field at the same density, mid-play
            // included (a dead reveal restarts too; the win march skips like
            // any tap on the field).
            if (e.target === hudRef.current.face) {
                if (cascade.length) { cascade = []; cascDone = true; stagger.clear(); toOver(); return }
                if (gs.end !== 'win') { seed = nextSeed(seed); startPlay(diffRef.current) }
                return
            }
            // taps that belong to the virtual pad (or any chrome) must not
            // also dig the cell under them — only the canvas digs
            if (e.target !== canvas) return
            // #1883(3): a tap on the field finishes the flag march too.
            if (cascade.length) { cascade = []; cascDone = true; stagger.clear(); toOver(); return }
            // #1637 WATCH: a tap on the field is the player digging — the
            // prover hands back (blip), and the tap still lands.
            if (watchingRef.current) { watchingRef.current = false; setWatching(false); playWatchStop() }
            const r = canvas.getBoundingClientRect()
            if (!r.width) return
            const x = Math.floor((e.clientX - r.left) / r.width * gs.w)
            const y = Math.floor((e.clientY - r.top) / r.height * gs.h)
            if (x < 0 || y < 0 || x >= gs.w || y >= gs.h) return
            gs.cursor.x = x; gs.cursor.y = y
            if (e.pointerType === 'mouse') {
                if (e.button !== 0) {
                    if (e.button === 2) actFlag(x, y)
                    return
                }
                if (gs.end) return
                // #3032: the press. The tile sinks now; the dig lands on
                // release. Pressing an opened number pre-flattens its covered
                // ring — the original's chord preview, so the player sees
                // exactly what the release will open.
                const i = idx(gs, x, y)
                const preview = new Set()
                if (gs.open[i] && gs.clue[i] > 0) {
                    neighbors(gs, x, y, (nx, ny) => {
                        const j = idx(gs, nx, ny)
                        if (!gs.open[j]) preview.add(j)
                    })
                }
                press = { x, y, cx: e.clientX, cy: e.clientY, inside: true, preview }
                return
            }
            if (e.pointerType === 'touch' && gs.planted && !gs.end) {
                clearLongPress()
                lpFired = false
                lpPt = { cx: e.clientX, cy: e.clientY, x, y }
                lpTimer = setTimeout(() => { lpTimer = null; lpFired = true; actFlag(x, y) }, LONGPRESS_MS)
                return
            }
            actDig(x, y)
        }
        const onPointerUp = (e) => {
            if (e.pointerType === 'mouse' && e.button === 0) {
                // #3032: release commits — but only on the cell that was
                // pressed. Anywhere else cancels (the original's drag-off),
                // so a sweep that slid off a number opens nothing.
                const p = press
                clearPress()
                if (!p || screenRef.current !== 'play' || pausedRef.current || !gs || !canvas) return
                const r = canvas.getBoundingClientRect()
                if (!r.width) return
                const x = Math.floor((e.clientX - r.left) / r.width * gs.w)
                const y = Math.floor((e.clientY - r.top) / r.height * gs.h)
                if (x === p.x && y === p.y) actDig(p.x, p.y)
                return
            }
            if (!lpTimer) return
            clearLongPress()
            if (lpFired || !lpPt || screenRef.current !== 'play' || pausedRef.current) return
            if (Math.hypot(e.clientX - lpPt.cx, e.clientY - lpPt.cy) > 14) return
            actDig(lpPt.x, lpPt.y)
        }
        const onPointerMove = (e) => {
            if (lpTimer && lpPt && Math.hypot(e.clientX - lpPt.cx, e.clientY - lpPt.cy) > 14) clearLongPress()
            // #3032: the sink and the ring flattening live only while the
            // cursor stays on the pressed cell — dragging off un-flattens
            // (the original lets you peek at the cancel before you commit).
            if (press && e.pointerType === 'mouse' && canvas) {
                press.inside = false
                const r = canvas.getBoundingClientRect()
                if (r.width && gs) {
                    const x = Math.floor((e.clientX - r.left) / r.width * gs.w)
                    const y = Math.floor((e.clientY - r.top) / r.height * gs.h)
                    press.inside = x === press.x && y === press.y
                }
            }
        }
        // the context-menu suppression lives on each canvas (buildCanvas)
        window.addEventListener('keydown', onDown)
        window.addEventListener('pointerdown', onPointer)
        window.addEventListener('pointerup', onPointerUp)
        window.addEventListener('pointermove', onPointerMove)
        const onPointerCancel = () => { clearLongPress(); clearPress() } // #3032
        window.addEventListener('pointercancel', onPointerCancel)

        // #12775: the pad band the shell publishes (#8920) as --vcpad-h —
        // portrait phones publish the pad's height, the landscape SIDE layout
        // (#10073) publishes 0 over the dead centre the clusters leave between
        // them. -1 means "not published (yet)" or "not drawn": the property
        // leaves with the bar, and a fresh mount publishes ~1 rAF late
        // (#9218/#12648), so the caller falls back to the raw measurement and
        // the frame watch re-fits when the publish lands.
        const publishedBand = () => {
            const v = getComputedStyle(document.documentElement).getPropertyValue('--vcpad-h').trim()
            if (v === '') return -1
            const n = parseFloat(v)
            return Number.isFinite(n) ? Math.round(n) : -1
        }
        const resize = () => {
            if (!canvas) return
            const r = wrap.getBoundingClientRect()
            if (!r.width || !r.height) return
            // #1353: keep the board clear of everything that overlays it — the
            // corner chrome up top (ARCADE / PAUSE / FEEDBACK) and the touch
            // pad's band whenever the pad is actually mounted. #12775: the
            // band is the shell's to publish (#8920), not the pad element's
            // raw height — in the landscape side layout the clusters pin the
            // margins and the published band is 0; measuring the raw element
            // reserved a band the side pad never sits under and collapsed
            // GENERAL's field to ~7.5px cells at 844x390 (the scout's stamp).
            const padEl = document.querySelector('[data-vc="1"]')
            const pub = padEl ? publishedBand() : -1
            const padBand = pub >= 0 ? pub : (padEl ? Math.round(padEl.getBoundingClientRect().height) + 8 : 72)
            if (wrap.style.paddingBottom !== `${padBand}px`) wrap.style.paddingBottom = `${padBand}px`
            // #12775: over a released band the board owns the dead centre —
            // clamp its width to the gap between the edge clusters (the same
            // chains #10073's release law measures) so even GENERAL's field
            // never sits under the d-pad or the faces. The board centres on
            // the wrap, so the binding side is the nearer cluster, doubled;
            // unreadable chains (pad structure changed) simply drop the clamp.
            let sideW = 0
            if (padEl && padBand === 0 && window.innerWidth > window.innerHeight) {
                const kids = Array.from(padEl.children).filter((k) => getComputedStyle(k).position !== 'fixed')
                const chains = (kids.length === 1 ? Array.from(kids[0].children) : kids)
                    .filter((k) => getComputedStyle(k).position !== 'fixed')
                if (chains.length >= 2) {
                    const cx = r.left + r.width / 2
                    const a = chains[0].getBoundingClientRect()
                    const b = chains[chains.length - 1].getBoundingClientRect()
                    sideW = Math.max(0, 2 * Math.min(cx - a.right, b.left - cx) - 8)
                }
            }
            const availW = sideW > 0 ? Math.min(r.width - 8, sideW) : r.width - 8
            const s = Math.min(availW / canvas.width, (r.height - PAD_TOP - HUD_STACK - padBand) / canvas.height)
            canvas.style.width = `${Math.max(1, Math.floor(canvas.width * s))}px`
            canvas.style.height = `${Math.max(1, Math.floor(canvas.height * s))}px`
            const bar = hudRef.current.bar
            if (bar) bar.style.width = canvas.style.width
            // #12780: a rotation (or the pad's band landing) moves both rects —
            // re-drop the toast and re-scale the attract stack against the new
            // geometry. resize() early-returns on a zero-size wrap, so the
            // attract reseat only ever runs against a real canvas.
            reseatToast()
            reseatAttract()
        }
        window.addEventListener('resize', resize)

        buildDemo()
        raf = requestAnimationFrame(frame)
        // #1473: production-safe feedback state (seed for replay), every build
        exposeFeedbackState(() => ({ tick: gs ? gs.tick : 0, score: gs ? gs.score : 0, done: !!(gs && gs.end), seed: seed, diff: gs ? gs.diff : DIFFS[0].name, opened: gs ? gs.opened : 0 }))

        // -------------------------------------------------- DEV hook ----
        if (import.meta.env.DEV) {
            window.__sweepTest = {
                probe: () => gs ? ({
                    screen: screenRef.current, diff: gs.diff, diffIdx: gs.diffIdx, planted: gs.planted,
                    seed, opened: gs.opened, flags: gs.flags, totalMines: gs.totalMines,
                    // #3021: the HUD's signed value, one probe away (the browser
                    // leg must not re-derive the rule the engine owns).
                    counter: mineCounter(gs),
                    end: gs.end, why: gs.why, cursor: { ...gs.cursor }, plantMs,
                    sec: gs.sec, w: gs.w, h: gs.h,
                    // #3032: the press as the shell holds it — null when the
                    // mouse is up; preview = how many covered cells the release
                    // on this cell would open (0 for a plain covered tile).
                    press: press ? { x: press.x, y: press.y, inside: press.inside, preview: press.preview.size } : null,
                    cascade: cascade.length, marksQ: marks ? marks.reduce((a, v) => a + (v === 2 ? 1 : 0), 0) : 0,
                    // #10944: the shell's flag-mode state, one probe away —
                    // the browser leg must not re-derive the toggle.
                    flagMode: flagModeRef.current,
                    toast: hudRef.current.toast ? hudRef.current.toast.textContent : '',
                }) : { screen: screenRef.current, seed },
                start: (di = 0, sd) => startPlay(di, sd === undefined ? seed : (seed = sd >>> 0, sd)),
                // #10954: the custom surface, one call away for the browser leg.
                custom: (w, h, mines, sd) => startCustom({ w, h, mines }, sd),
                setup: () => ({ ...customSetupRef.current }),
                move: (dx, dy) => moveCursor(dx, dy),
                dig: (x, y) => actDig(x === undefined ? gs.cursor.x : x, y === undefined ? gs.cursor.y : y),
                flagAt: (x, y) => actFlag(x, y),
                nextSafe: () => { const p = nextDigs(gs)[0]; return p ? { x: p.x, y: p.y } : null },
                // #3032: the clue at a cell — lets the browser legs find a
                // chord-preview candidate without re-deriving the board.
                clueAt: (i) => (gs && gs.clue ? gs.clue[i] : 0),
                prognose: () => {
                    if (!gs || !gs.planted || gs.end) return 'no live board'
                    const c = cloneGame(gs)
                    const r = solve(c, { subset: true, chord: false })
                    const openC = r.plan.filter((p) => !gs.open[idx(gs, p.x, p.y)]).length
                    return r.win && r.guesses === 0
                        ? `WINNABLE WITH ZERO GUESSES from this exact state: ${openC} derivations queued, ${r.stuck.length} cells would be stuck`
                        : `NEEDS A GUESS from here: guesses=${r.guesses} stuck=${r.stuck.length} (the gate would have rejected this board — file it)`
                },
                replant: () => {
                    if (!gs || gs.end || screenRef.current !== 'play') return 'no live board'
                    gs.planted = false
                    dig(gs, gs.cursor.x, gs.cursor.y)
                    handleEvents(gs); finish(gs)
                    return `replanted at ${gs.cursor.x},${gs.cursor.y} in ${plantMs}ms`
                },
                hash: () => (gs ? stateHash(gs) : 0),
                // #3026: the hall of fame as the shell sees it — the stored
                // best for the live difficulty, and this board's verdict
                // (null unless a win landed). Seat wins report seated:true
                // and record:false — the honesty gate is observable.
                hallOfFame: () => (gs ? ({ stored: readBest(LS.get, gs.diff), last: lastRec }) : null),
                // #1883 polish probes: the presentation layers the referee must
                // never see, plus drives for the gates that need a chord or a
                // win without a 70-dig tour.
                staggered: () => stagger.size,
                cascading: () => cascade.length,
                marksCount: () => (marks ? marks.reduce((a, v) => a + (v === 2 ? 1 : 0), 0) : 0),
                // #3011: the deficit nudge is shell truth — a rejected chord
                // parks its "missing flags" count there. firstNumber finds a
                // live clue without a 70-dig tour so a gate can tap it short.
                needPips: () => need.size,
                firstNumber: () => {
                    if (!gs || !gs.planted) return null
                    for (let y = 0; y < gs.h; y++) for (let x = 0; x < gs.w; x++) {
                        const i = idx(gs, x, y)
                        if (gs.open[i] && gs.clue[i] > 0) return { x, y, clue: gs.clue[i] }
                    }
                    return null
                },
                unflagAt: (x, y) => {
                    if (!gs || gs.end || screenRef.current !== 'play' || !gs.planted) return false
                    const i = idx(gs, x, y)
                    if (!gs.flag[i]) return false
                    flag(gs, x, y)
                    if (marks) marks[i] = 0
                    handleEvents(gs)
                    return true
                },
                forceWin: () => {
                    if (!gs || gs.end || screenRef.current !== 'play' || !gs.planted) return false
                    // close the board by OPENING its safe cells only — the
                    // player's flags stay exactly as they were, so the win
                    // march still owns every unflagged mine.
                    for (let y = 0; y < gs.h * gs.w; y++) {
                        if (gs.end) break
                        if (!gs.mines[y] && !gs.open[y]) dig(gs, y % gs.w, (y / gs.w) | 0)
                    }
                    if (!gs.end) gs.end = 'win' // a degenerate no-act close; real boards close honestly
                    handleEvents(gs)
                    finish(gs)
                    return true
                },
                // #1637 WATCH probes: is the prover driving, did it blip.
                watching: () => watchingRef.current && screenRef.current === 'play',
                watchSfx: watchSfxLog,
                openCells: () => Array.from(gs.open).reduce((a, v, i) => (v ? (a.push(i), a) : a), []),
                flagCells: () => Array.from(gs.flag).reduce((a, v, i) => (v ? (a.push(i), a) : a), []),
                mineCells: () => Array.from(gs.mines).reduce((a, v, i) => (v ? (a.push(i), a) : a), []),
                // #5180: the death-juice clocks, so a browser leg can prove
                // the blast actually played (shake/flash ticked, debris flew).
                juice: () => ({ shake: shakeT, flash: flashT, boomAt, debris: debris.length }),
            }
            mountDbg({
                title: 'MINESWEEPER',
                getState: () => gs ? [
                    `${gs.diff} seed ${gs.seed} planted=${gs.planted} opened=${gs.opened}/${gs.w * gs.h - gs.totalMines} flags=${gs.flags} end=${gs.end || '-'}`,
                    `plantMs=${plantMs} sec=${gs.sec} cursor=${gs.cursor.x},${gs.cursor.y} screen=${screenRef.current}`,
                ] : ['no board'],
                actions: [
                    { label: 'PROGNOSIS', run: () => window.__sweepTest.prognose() },
                    { label: 'GOD DIG', run: () => {
                        if (!gs || !gs.planted || gs.end) return 'no live board'
                        const p = nextDigs(gs)[0]
                        if (!p) return 'solver says: no derivable cell left — this is a guess'
                        dig(gs, p.x, p.y); handleEvents(gs); finish(gs)
                        return `digged derived-safe ${p.x},${p.y}`
                    } },
                    { label: 'NEW BOARD', run: () => { seed = nextSeed(seed); startPlay(diffRef.current); return `reseeded ${seed}` } },
                ],
            })
        }

        return () => {
            if (import.meta.env.DEV) { if (window.__sweepTest) delete window.__sweepTest; unmountDbg() }
            window.removeEventListener('keydown', onDown)
            window.removeEventListener('pointerdown', onPointer)
            window.removeEventListener('pointerup', onPointerUp)
            window.removeEventListener('pointermove', onPointerMove)
            window.removeEventListener('pointercancel', onPointerCancel)
            clearLongPress()
            window.removeEventListener('resize', resize)
            unexposeFeedbackState()
            cancelAnimationFrame(raf)
            if (canvas) canvas.remove()
        }
    }, [setupStep, setupMove])

    const handleResume = useCallback(() => { setPaused(false); pausedRef.current = false }, [])

    const play = screen === 'play'
    return (
        <div className="fixed inset-0 bg-black flex items-center justify-center overflow-hidden select-none" style={{ touchAction: 'none' }}>
            {/* #8917: the ground the minefield sits on — painted by the grain
                effect above; behind every overlay, never in the pointer path. */}
            <div ref={groundRef} aria-hidden className="absolute inset-0 pointer-events-none" style={{ backgroundColor: '#0c101f' }} />
            {/* #1353: the HUD lives in the stage column, directly above the
                board, so the mine counter and timer ride the board instead of
                hiding under the ARCADE/PAUSE corner chrome — and the stage
                reserves the top chrome band and the pad band (resize), so no
                overlay ever sits on top of a cell. */}
            <div ref={stageRef} className="absolute inset-0 flex flex-col items-center justify-center" style={{ paddingTop: `${PAD_TOP}px` }}>
                <div
                    data-sweep-hud="1"
                    className={`flex items-center justify-center gap-3 font-mono text-xs text-white transition-opacity duration-300 mb-1.5 ${play ? 'opacity-100' : 'opacity-0'}`}
                    style={{ height: HUD_H }}
                >
                    {/* #1883: LED-flavoured counters + the reactive face cell —
                        one small canvas each, the same 7-segment glyph the clue
                        digits use. Presentation only; syncHud redraws per frame.
                        data-adaptive: chrome canvases are never the letterbox
                        problem RotateHint exists for (#1147 scans every canvas). */}
                    <canvas ref={setHud('mctx')} data-sweep-count="mines" data-adaptive="1" width="64" height="20"
                        className="opacity-90" style={{ imageRendering: 'pixelated' }} />
                    <canvas ref={setHud('face')} data-sweep-face="1" data-adaptive="1" width="28" height="28"
                        className="opacity-90 cursor-pointer" style={{ imageRendering: 'pixelated' }} />
                    <span ref={setHud('diff')} className="border border-amber-300/60 text-amber-200 px-2 py-0.5 rounded bg-black/40">{diffIdx === 3 ? (customSpecRef.current ? `CUSTOM ${customSpecRef.current.w}×${customSpecRef.current.h}·${customSpecRef.current.mines}` : 'CUSTOM') : DIFFS[diffIdx].name}</span>
                    <canvas ref={setHud('tctx')} data-sweep-count="time" data-adaptive="1" width="64" height="20"
                        className="opacity-90" style={{ imageRendering: 'pixelated' }} />
                </div>
            </div>

            {/* #4287: the toast lives in the play area (the house style — ArenaArchery
                top-1/4, BardsTale top-[28%]), not the top chrome band, so it never
                draws over the ARCADE/FEEDBACK/PAUSE/PADS buttons. */}
            <div data-sweep-toast="1" className={`absolute inset-x-0 pointer-events-none transition-opacity duration-300 ${play ? 'opacity-100' : 'opacity-0'}`} style={{ top: '26%' }}>
                <div ref={setHud('toast')} className="text-center text-amber-100 font-mono font-bold text-lg transition-opacity duration-500 px-4" style={{ opacity: 0, textShadow: '0 0 12px #f60, 0 2px 6px #000' }} />
            </div>

            {screen === 'attract' && (
                <div className="absolute inset-0 bg-gradient-to-b from-black/25 via-black/10 to-black/50 pointer-events-none">
                    {/* #12780: the overlay keeps the dim gradient (the attractcheck
                        dimFrom pin); the copy stack becomes its own measured child —
                        reseatAttract scales THIS block into the clear side band in
                        landscape, so every line measures clear of the demo canvas. */}
                    <div data-sweep-attract-stack="1" className="flex h-full flex-col items-center justify-end pb-24 text-center px-6">
                    <h1 className="text-4xl font-black mb-3" style={{ color: '#ffd23e', textShadow: '3px 0 0 #b06a3f, -3px 0 0 #4ad7ff, 0 10px 24px #000' }}>MINESWEEPER</h1>
                    <AttractMessage className="mb-2 text-amber-100/80" messages={MESSAGES} />
                    <p className="text-lg font-mono font-bold animate-pulse text-white">{PRESS}</p>
                    {/* #11036: the doors ride the copy stack like the WATCH pill
                        (#4489) — flow siblings, never floats. The slate family and
                        the amber label are the cabinet's own instrument language
                        (the Custom surface's steppers wear it too), so the row
                        reads as part of the panel, not a form. */}
                    {/* #11047: the door you last went through wears the amber —
                        the same "you are here" the Custom surface's selected
                        stepper row wears, so the row reads as one instrument.
                        The cue rides the RUN (setDiff at every startPlay /
                        startCustom), not the screen visit: opening Custom and
                        backing out leaves the last field's chip amber. A cold
                        cabinet checks COLT — the field any key or tap starts —
                        exactly as the original's menu checks Beginner. */}
                    <div className="flex flex-wrap items-center justify-center gap-2 mt-3">
                        {DOORS.map((d, di) => {
                            const here = diffIdx === di
                            return (
                                <button key={d.code} data-door={d.code} data-door-here={here ? '1' : undefined}
                                    className={`pointer-events-auto select-none rounded border-2 px-3 py-1.5 font-mono text-xs font-black tracking-widest transition-colors ${here
                                        ? 'border-amber-300/80 bg-amber-300/10 text-amber-300'
                                        : 'border-slate-500/40 bg-black/40 text-amber-200/90 hover:border-amber-300/70 hover:text-amber-300 active:bg-amber-300/10'}`}
                                    onPointerDown={(e) => { e.preventDefault(); e.stopPropagation(); fireDoor(d.code) }}
                                    aria-label={`start ${d.label}`} aria-current={here ? 'true' : undefined}>
                                    {d.label}
                                </button>
                            )
                        })}
                    </div>
                    {/* #4489 watch-in-flow — the pill rides the copy stack (a flow
                        sibling can never cross it at any viewport), with the
                        overlay's own pb-24 lift as the clearance from the bottom
                        edge. No % float, no overlapping z-layers. */}
                    {screen === 'attract' && <AttractWatchButton className="mt-3" />}
                    <p className="font-mono text-[11px] font-bold tracking-widest text-emerald-200/70 mt-2">{WATCH_ATTRACT_HINT}</p>
                    </div>
                </div>
            )}

            {screen === 'over' && endInfo && (
                <div className="absolute inset-0 bg-black/70 flex flex-col items-center justify-center text-amber-50 font-mono px-6">
                    <h2 className={`text-4xl font-black mb-1 ${endInfo.end === 'win' ? 'text-yellow-300' : 'text-red-400'}`}>
                        {endInfo.end === 'win' ? 'FIELD SWEPT' : 'BOOM'}
                    </h2>
                    <p className="text-lg mb-1">{endInfo.why}</p>
                    {/* #3026 — the hall of fame line. A new record is celebrated
                        (the original's reward loop: the record IS the reason to
                        run the field again); otherwise the book still taunts. */}
                    {endInfo.end === 'win' && endInfo.record ? (
                        <p className="text-xl font-black mb-1 animate-pulse" style={{ color: '#ffd23e', textShadow: '0 0 14px rgba(255,160,0,0.9)' }}>
                            NEW RECORD — {endInfo.diff}!
                        </p>
                    ) : endInfo.end === 'win' && endInfo.best != null ? (
                        <p className="text-sm mb-1 text-cyan-200/80">BEST {endInfo.diff} {endInfo.best}s — beat it</p>
                    ) : null}
                    <p className="text-sm text-amber-200/80 mb-4">
                        {endInfo.diff} &middot; {endInfo.sec}s &middot; score {endInfo.score}
                        {endInfo.end === 'win' ? ` · every one of the ${endInfo.mines} mines found without a single guess` : endInfo.wrong ? ` · ${endInfo.wrong} flag${endInfo.wrong === 1 ? '' : 's'} marked the wrong cells` : ''}
                    </p>
                    <p className="text-sm text-amber-100/80 mb-4">R runs it back on a new seed &middot; any other key returns to the marquee</p>
                    <p className="animate-pulse font-bold">TAP / PRESS ANY KEY</p>
                </div>
            )}

            {/* #10954: the custom-density setup surface — a stepper, not a
                form. The selected row wears the cursor's amber; the value
                is the same LED family as the HUD counters; the frozen demo
                field stays behind it exactly as the over screen leaves it. */}
            {screen === 'custom' && (
                <div className="absolute inset-0 bg-black/70 flex flex-col items-center justify-center text-amber-50 font-mono px-6">
                    <h2 className="text-3xl font-black mb-4" style={{ color: '#ffd23e', textShadow: '2px 0 0 #b06a3f, -2px 0 0 #4ad7ff, 0 8px 20px #000' }}>CUSTOM FIELD</h2>
                    {[['WIDTH', customSetupRef.current.w, 0], ['HEIGHT', customSetupRef.current.h, 1], ['MINES', customSetupRef.current.mines, 2]].map(([label, val, row]) => (
                        <div key={label} className={`flex items-center gap-2 mb-2 px-3 py-1.5 rounded border ${customSetupRef.current.row === row ? 'border-amber-300/80 bg-amber-300/10' : 'border-slate-500/30 bg-black/30'}`}>
                            <button className="text-amber-200/70 px-2" onClick={() => { customSetupRef.current.row = row; setupStep(-1, false) }} aria-label={`decrease ${label.toLowerCase()}`}>◀</button>
                            <span className="w-20 text-center text-amber-100/90">{label}</span>
                            <span className={`w-12 text-center text-xl font-black ${customSetupRef.current.row === row ? 'text-amber-300' : 'text-amber-100/60'}`}>{val}</span>
                            <button className="text-amber-200/70 px-2" onClick={() => { customSetupRef.current.row = row; setupStep(1, false) }} aria-label={`increase ${label.toLowerCase()}`}>▶</button>
                        </div>
                    ))}
                    <p className="text-sm text-cyan-200/80 mt-2">
                        {customSetupRef.current.w}×{customSetupRef.current.h} · {customSetupRef.current.mines} mines · {Math.round((customSetupRef.current.mines / (customSetupRef.current.w * customSetupRef.current.h)) * 100)}% density
                    </p>
                    {customErr && <p className="text-sm text-red-400 mt-2 animate-pulse">{customErr}</p>}
                    <p className="text-xs text-amber-100/70 mt-4">◀▶ step · ▲▼ row · SHIFT ×5 · SPACE dig in · ESC marquee</p>
                    <p className="text-xs text-amber-100/50 mt-1">guess-free by construction — the solver proves every board it ships</p>
                    {/* #11036: the surface answers a tap on its way out — a
                        phone player who cannot press ESC must not be trapped
                        until the dig. Same instrument family as the steppers. */}
                    <button data-door-exit="1"
                        className="pointer-events-auto mt-3 select-none rounded border-2 border-slate-500/40 bg-black/40 px-3 py-1.5 font-mono text-xs font-black tracking-widest text-amber-200/90 transition-colors hover:border-amber-300/70 hover:text-amber-300 active:bg-amber-300/10"
                        onClick={setupExit} aria-label="back to the marquee">
                        ◀ MARQUEE
                    </button>
                </div>
            )}

            {paused && <PauseOverlay game={GAMES.find((g) => g.label === 'MINESWEEPER')} onResume={handleResume} />}
            {/* #1637 WATCH — the referee sweeps its own field. */}
            {screen === 'play' && watching && <WatchToast className="absolute z-50" />}
            {/* #1656 — the forgotten-how-to-play tap: start AND watch, one button. */}
            {screen === 'play' && !paused && (
                <div className="absolute pointer-events-auto z-50" style={{ top: 'calc(4.75rem + var(--sat, 0px))', right: 'calc(0.75rem + var(--sar, 0px))' }}>
                    <WatchButton on={watching} />
                </div>
            )}
            <VirtualControls
                visible={(play || screen === 'custom') && !paused}
            />
        </div>
    )
}

export default MinesweeperGame
