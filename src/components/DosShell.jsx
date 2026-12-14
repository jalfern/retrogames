/**
 * DosShell — the shared shell for the keyboard-driven DOS titles (Ultima I–V).
 *
 * WHY (#1451, Jon's iPhone feedback: "need to figure out game controls for
 * these emulated games … i think it needs keyboard and we have space esc and
 * enter only"): each Ultima page carried its own byte-identical copy of a
 * boot+bar component that offered ESC / ↵ / ␣ + ⌨ KEYS plus a text
 * field. Ultima I–V are single-keypress games: movement is the arrow keys and
 * the mid-game verbs are single letters (T talk, O open, A attack, Z stats).
 * On a phone none of that was reachable, so the games were literally
 * unplayable on touch: the text field only helps where DOSBox wants a word +
 * Enter (name entry), never mid-game.
 *
 * This shell puts the whole control surface on screen, through the ONE actuator
 * that is proven to reach js-dos (utils/dosKeys — direct call into the
 * emulator's captured window handlers, works without a user gesture):
 *
 *   - d-pad: ←↑↓→ step-movement (`pressArrow`, the King's Quest pattern)
 *   - per-title primary verbs: the commands that matter mid-game, one tap
 *     each, declared by the game (the sheet below covers the rest)
 *   - ESC / ENTER / SPACE: intros, dialogs, combat timing
 *   - KEYS: a full A–Z + digits sheet, so *any* command in *any* of these
 *     games is two taps away and the primary-verb picks can never strand a
 *     verb (digits matter: Ultima I cast/spell levels are numbers)
 *   - the text field stays for name entry (types the word, then Enter)
 *
 * The DEV hook `__dosTest` is the harness seam: doscheck asserts the key
 * handlers were captured, that the pad declares arrows + command keys, and
 * that an injected key actually changes the guest frame — a pad that renders
 * but drives nothing (the old failure mode) now fails a required check.
 */

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import PauseOverlay from './PauseOverlay'
import { GAMES } from '../config/games'
import { installDosKeys, resetDosKeys, pressKey, pressArrow, typeText, keysReady, keysDebug, KEY } from '../utils/dosKeys'
import { findCanvas, sampleBuffer, toDataUrl, framePrint, subPrint, bandProfile, regionStats, focusEmulator } from '../utils/dosCanvas'
import { mountDos } from '../utils/jsdos'
import { exposeFeedbackState, unexposeFeedbackState } from '../utils/gameContract'
import { audioController } from '../utils/AudioController'

// Full keyboard sheet: every letter Ultima's parsers take, then the digits
// (spell levels, quantities). Uppercase keyCodes are what DOS hardware sent;
// the guest applies its own case rules.
export const SHEET_KEYS = ('ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789').split('')

const letterKeyCode = (ch) => ch.toUpperCase().charCodeAt(0)

// #5496 — the cold-boot dust's colors follow THIS title's register, not a shared
// constant. #5334 kept one fixed warm palette (two copper/ivory specks + a
// violet speck) for every shell, so the copper shells (I/III/IV/V) flicked violet
// through a copper world while the card's own ink/glow/plate all follow the
// per-title accent (#5301). The specks now derive from the same accent object:
// the ink triplet (accent.glow), constant ivory paper held constant across
// titles (the '238,220,186' the card's LOADING line and legends already wear),
// and the bright hot triplet. The seed stays fixed so the card still reads the
// same on every visit for a given title.
const hexTriplet = (hex) => {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex || '')
  if (!m) return '238,220,186'
  const v = parseInt(m[1], 16)
  return `${(v >> 16) & 255},${(v >> 8) & 255},${v & 255}`
}

const buildBootDust = (accent) => {
  let s = 0x53a17
  const rand = () => { // mulberry32
    s |= 0; s = (s + 0x6d2b79f5) | 0
    let t = Math.imul(s ^ (s >>> 15), 1 | s)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
  const warm = [accent.glow, '238,220,186', hexTriplet(accent.hot)]
  // #5937 — the cold-boot dust used to read as a sparse near-field sprinkle
  // (40 tiny specks over a flat void; the bands above/below the content were
  // dead). The first 40 specks are the same seed/call-order as the old layer;
  // 32 near-field specks are appended after them — larger, dimmer, slower —
  // so the card reads as an ambient room rather than a card on void (ART.md §3).
  // #6143 art pass — both sets (far and near) stop at 76% top so no speck can
  // land on the letter-glyphs of the teaching block pinned to the foot.
  const specks = Array.from({ length: 40 }, (_, i) => ({
    left: 4 + rand() * 92,                   // % across the card
    top: 10 + rand() * 66,                    // % down the card (below the header band, above the teaching band)
    size: 1.7 + rand() * 2.6,                 // px
    o: 0.36 + rand() * 0.58,                  // peak opacity
    drift: 8 + rand() * 12,                   // px of upward drift per cycle
    dur: 7 + rand() * 7,                      // s per cycle
    delay: -rand() * 14,                      // s, staggered start
    color: warm[i % 3],
  }))
  for (let i = 0; i < 32; i++) {
    specks.push({
      left: 3 + rand() * 94,                  // % across the card
      top: 6 + rand() * 70,                    // % down the card, above the teaching band
      size: 2.4 + rand() * 2.2,               // px — near-field, larger
      o: 0.22 + rand() * 0.22,                // peak opacity — dimmer
      drift: 6 + rand() * 10,                 // px of upward drift per cycle
      dur: 9 + rand() * 8,                    // s per cycle — slow
      delay: -rand() * 16,                    // s, staggered start
      color: warm[(i + 1) % 3],               // next hue, stays in-register
    })
  }
  return specks
}

// #6012 art pass — the compact (phone) fill-card's top band is where the dead
// void shows: the shared dust spreads its 40 far + 32 near specks across the
// whole card, so the honest top ~40% still reads as a sparse card on black.
// This extra layer — one more 12 near-field speck set, biased to the upper
// half, slightly larger and slower — gives the void a kept-room texture
// without touching the desktop card (byte-identical) or the near/far rhythm.
const buildTopDust = (accent) => {
  let s = 0xa411c0
  const rand = () => { // mulberry32 — same generator family as buildBootDust
    s |= 0; s = (s + 0x6d2b79f5) | 0
    let t = Math.imul(s ^ (s >>> 15), 1 | s)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
  const warm = [accent.glow, '238,220,186', hexTriplet(accent.hot)]
  return Array.from({ length: 18 }, (_, i) => ({
    left: 4 + rand() * 92,                   // % — across the card
    top: 1.5 + rand() * 24,                  // % — upper band only
    size: 3.2 + rand() * 3.2,                // px — near-field, larger
    o: 0.24 + rand() * 0.24,                 // peak opacity — dim
    drift: 6 + rand() * 9,                   // px of upward drift per cycle
    dur: 11 + rand() * 10,                   // s — slow
    delay: -rand() * 18,                     // s, staggered start
    color: warm[(i + 1) % 3],                // stays in-register
  }))
}


// #6126 art pass — the void between the status cluster (origin/title/loading/
// helper, pinned up top) and the teaching block (pinned to the foot) is the
// card's largest empty region on EVERY surface — desktop ~30% of the card, the
// compact fill-card ~60% — so the card reads as a sparse splash screen instead
// of a lit, ambient machine (ART.md §3: texture, not flat fills; the near/far
// speck rhythm is the dust's own language). The shared dust spreads 40 far + 32
// near specks over the void, but the ~42–76% band carried only what the random
// spread happened to drop. This layer adds a mid-band set: 20 near-field
// specks biased to that dead band (44–76% top), slightly larger and dimmer,
// slower — the same mulberry32 family and warm register as the rest of the card's
// dust. Applies to desktop and compact alike (byte-identical builders, same seed
// family), since the void is the whole card.
// #6143 art pass — specks stay out of the teaching band (legend/sheet pinned to
// the foot): a speck landed right on a letter glyph ("À ATTACK"), so every layer
// now caps its top at <=76% — the same rhythm, clipped clear of the reading zone.
const buildMidDust = (accent) => {
  let s = 0x5e11a0
  const rand = () => { // mulberry32 — same generator family as buildBootDust
    s |= 0; s = (s + 0x6d2b79f5) | 0
    let t = Math.imul(s ^ (s >>> 15), 1 | s)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
  const warm = [accent.glow, '238,220,186', hexTriplet(accent.hot)]
  // #6364 art pass (ULTIMA III) — the first 20 specks are the same seed/call-order
  // as the old layer; 12 near-field specks are appended after them — larger and
  // brighter, so the void between the status cluster and the teaching block reads
  // as a kept-room texture instead of a sparse splash screen. Same band cap (top
  // <=76%), same warm register, same drift/dur family.
  const specks = Array.from({ length: 20 }, (_, i) => ({
    left: 4 + rand() * 92,                   // % — across the card
    top: 42 + rand() * 34,                   // % — the dead band: status cluster ends ~40%, teaching block pinned from the foot, specks kept above it
    size: 2.6 + rand() * 2.6,                // px — near-field, larger
    o: 0.18 + rand() * 0.22,                 // peak opacity — dim
    drift: 5 + rand() * 8,                   // px of upward drift per cycle
    dur: 12 + rand() * 11,                   // s — slow
    delay: -rand() * 20,                     // s, staggered start
    color: warm[(i + 2) % 3],                // stays in-register
  }))
  for (let i = 0; i < 12; i++) {
    specks.push({
      left: 3 + rand() * 94,                 // % — across the card
      top: 40 + rand() * 36,                 // % — the dead band, kept above the teaching block
      size: 3.2 + rand() * 2.4,              // px — near-field, larger
      o: 0.28 + rand() * 0.2,                // peak opacity — brighter
      drift: 5 + rand() * 8,                 // px of upward drift per cycle
      dur: 13 + rand() * 10,                 // s — slow
      delay: -rand() * 22,                   // s, staggered start
      color: warm[(i + 1) % 3],              // next hue, stays in-register
    })
  }
  // #6578 — a third, denser cluster in the dead band's lower half: the mid void
  // still reads sparse below the status line. Appended last so the two seeded
  // sets above keep their byte-stable draw order (#5937/#6364 pattern); this is
  // more of the same dust, not a new art system.
  for (let i = 0; i < 14; i++) {
    specks.push({
      left: 3 + rand() * 94,                 // % — across the card
      top: 40 + rand() * 36,                 // % — the dead band (#6143 cap kept)
      size: 3.0 + rand() * 2.8,              // px — near-field, varied
      o: 0.26 + rand() * 0.26,               // peak opacity — brighter
      drift: 5 + rand() * 8,                 // px of upward drift per cycle
      dur: 11 + rand() * 11,                 // s — slow
      delay: -rand() * 20,                   // s, staggered start
      color: warm[i % 3],                    // in-register
    })
  }
  return specks
}

// #6518 art pass — the mid-band void gets structure, not just specks. The dust
// layers (#5937/#6012/#6126) texture the dead band but the void's centre of
// gravity still reads as flat fill (ART.md §3). This layer gives the band a
// horizon: two seeded ridge silhouettes in near-black tonal bands — a far ridge
// a touch lighter than the void so it reads against the sky, a near ridge darker
// as foreground — each wearing a hairline rim-light in the title's own register,
// with a faint mist bank above the far ridge. Original shapes only (seeded
// sines, no borrowed artwork — the #4130 law: the series' mood, never its art);
// static, so reduced-motion safe; behind every content layer (zIndex 0), and the
// ridgelines sit in the void band while the bases fall behind the teaching block,
// whose ivory glyphs stay the brightest thing in the frame.
const buildHorizon = () => {
  let s = 0x6518aa
  const rand = () => { // mulberry32 — same generator family as buildBootDust
    s |= 0; s = (s + 0x6d2b79f5) | 0
    let t = Math.imul(s ^ (s >>> 15), 1 | s)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
  // One ridge: three seeded sines summed into a skyline over a 0..100 × 0..40 box.
  const ridge = (base, amps, phases) => {
    const ys = []
    for (let i = 0; i <= 48; i++) {
      const x = (i / 48) * 100
      const y = base - (amps[0] * Math.sin(x * 0.11 + phases[0])
        + amps[1] * Math.sin(x * 0.23 + phases[1])
        + amps[2] * Math.sin(x * 0.53 + phases[2]))
      ys.push(y)
    }
    return ys
  }
  const path = (ys) =>
    'M0,40 L0,' + ys[0].toFixed(2) + ys.map((y, i) => ` L${((i / 48) * 100).toFixed(2)},${y.toFixed(2)}`).join('') + ' L100,40 Z'
  const rim = (ys) =>
    'M0,' + ys[0].toFixed(2) + ys.map((y, i) => ` L${((i / 48) * 100).toFixed(2)},${y.toFixed(2)}`).join('')
  const far = ridge(17, [2.6, 1.6, 0.8], [rand() * 6.28, rand() * 6.28, rand() * 6.28])
  const near = ridge(27, [3.2, 2.0, 1.0], [rand() * 6.28, rand() * 6.28, rand() * 6.28])
  // #6653 art pass — the bands wore flat single-tone fills with one hairline
  // stroke (ART.md §3: texture, not flat fills), so the horizon read as paper
  // cutouts. The geometry stays byte-identical (same seed, same call order);
  // this appends what the bands were missing:
  //  - a shadow path per ridge (the rim line dropped 0.9 units) — clipped to the
  //    band, it gives the crest thickness an outline never had;
  //  - seeded grain: dots scattered inside each band between its ridgeline and
  //    the box floor, by linear interpolation of the ridge at that x. Same
  //    mulberry32 family, positions seeded AFTER the shapes so the fills/rims
  //    keep their byte-stable draw order (#5937/#6364 law).
  const shadowOf = (ys) =>
    'M0,' + (ys[0] + 0.9).toFixed(2) + ys.map((y, i) => ` L${((i / 48) * 100).toFixed(2)},${(y + 0.9).toFixed(2)}`).join('')
  const ridgeAt = (ys, x) => {
    const fi = (x / 100) * 48
    const i0 = Math.max(0, Math.min(47, Math.floor(fi)))
    return ys[i0] + (ys[i0 + 1] - ys[i0]) * (fi - i0)
  }
  const grain = (ys, n) => {
    const dots = []
    for (let i = 0; i < n; i++) {
      const x = rand() * 100
      const top = ridgeAt(ys, x) + 0.6
      const floor = 39.4
      const y = top + rand() * Math.max(0.4, floor - top)
      dots.push({ x: +x.toFixed(2), y: +y.toFixed(2), r: +(0.12 + rand() * 0.22).toFixed(2), o: +(0.05 + rand() * 0.09).toFixed(3) })
    }
    return dots
  }
  return {
    farFill: path(far), farRim: rim(far),
    nearFill: path(near), nearRim: rim(near),
    farShadow: shadowOf(far), nearShadow: shadowOf(near),
    farGrain: grain(far, 70), nearGrain: grain(near, 90),
  }
}

function DosShell({ bundleUrl, label, keys = [] }) {
  const rootRef = useRef(null)
  const surfaceRef = useRef(null)
  const inputRef = useRef(null)
  const [paused, setPaused] = useState(false)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const [inputVal, setInputVal] = useState('')
  const [sheetOpen, setSheetOpen] = useState(false)
  const [exiting, setExiting] = useState(false)

  useEffect(() => {
    if (!rootRef.current) return
    let tick = 0
    let alive = true
    const raf = () => { if (alive) { tick++; requestAnimationFrame(raf) } }
    requestAnimationFrame(raf)
    // Seedless report (#1473): emulator titles run binary ROMs — no seed to pin,
    // tick is elapsed frames and score is 0 (game memory unreadable from js-dos).
    exposeFeedbackState(() => ({ tick, score: 0, done: false }))
    const dos = mountDos(rootRef.current, bundleUrl, {
      before: () => installDosKeys(),
      onError: (e) => setError(e.message),
    })
    return () => {
      alive = false
      dos.stop()
      resetDosKeys()
      unexposeFeedbackState()
    }
  }, [bundleUrl])

  // Boot-card lifecycle (#4669): keep the greeting card up until the guest
  // actually draws — not until the emulator mounts. ci-ready fires the
  // moment the wasm parses (≈5-10 s), while the guest is still 40-90 s from
  // drawable, so onReady used to flip `loading` off and leave a black void
  // with no title, caret, shimmer or verb legend for most of the wait. The
  // card now owns the wait: poll the raw buffer for lit pixels and die on the
  // guest's first real frame. A 120 s cap keeps the failure honest — a black
  // canvas past two minutes falls back to the raw glass instead of greeting
  // forever.
  useEffect(() => {
    if (!loading) return undefined
    const t0 = Date.now()
    const iv = setInterval(() => {
      try {
        const buf = sampleBuffer(rootRef.current)
        if (buf) {
          let lit = 0
          for (let i = 0; i < buf.data.length; i += 4) {
            const l = (buf.data[i] * 299 + buf.data[i + 1] * 587 + buf.data[i + 2] * 114) / 1000
            if (l > 24) lit++
          }
          if (lit / (buf.data.length / 4) >= 0.02) {
            clearInterval(iv)
            setLoading(false)
            return
          }
        }
      } catch { /* canvas not ready yet */ }
      if (Date.now() - t0 > 120000) {
        clearInterval(iv)
        setLoading(false)
      }
    }, 350)
    return () => clearInterval(iv)
  }, [loading])

  // #5662 — the card keeps drawing for 500 ms after the guest answers, then
  // unmounts. loading never re-rises, so exiting always clears; the 120 s cap
  // (the honest failure) hands off the same way.
  useEffect(() => {
    if (loading || error) { setExiting(false); return undefined }
    // Reduced-motion players keep the instant hand-off: no 500 ms linger,
    // no animation — the card either never appears or vanishes immediately.
    const reduce = typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
    if (reduce) return undefined
    setExiting(true)
    const t = setTimeout(() => setExiting(false), 500)
    return () => clearTimeout(t)
  }, [loading, error])

  // Compact boot card: short surfaces (phones, small windows) shrink the
  // cold-boot rhythm so the ORIGIN/title/legend rows fit instead of being
  // clipped top and bottom by the centered overlay.
  const [surfaceH, setSurfaceH] = useState(0)
  const [surfaceW, setSurfaceW] = useState(0)
  useEffect(() => {
    const el = surfaceRef.current
    if (!el) return undefined
    const update = () => {
      setSurfaceH(el.clientHeight)
      setSurfaceW(el.clientWidth)
    }
    update()
    const ro = new ResizeObserver(update)
    ro.observe(el)
    return () => ro.disconnect()
  }, [])
  // Chrome band dock (#4439). The arcade pills (ARCADE/PAUSE row 1,
  // FEEDBACK/PADS row 2) are fixed-position overlays; the measured chrome
  // stack bottom is ≈76px at desktop insets (2.75rem + ~32px pill). The glass
  // used to start at y=11 — chrome text sat ON the guest art (the title
  // screen's corner dragons were the before-shot; ART.md §6: text never
  // drawn over the HUD). On cabinet-scale viewports the shell now docks the
  // screen below the stack with a marquee rail: the classic cabinet top band
  // carrying the title nameplate — the live shell never said which Ultima it
  // was (the game label reached nowhere on screen after boot). The rail also
  // grains the dead top board (ART.md §3). Phones keep the tight layout:
  // 84px off a phone screen is not a trade the phone-first shelf makes, and
  // notch insets move the pills anyway.
  const RAIL_H = 84 // chrome stack ~76px + 8px thumb gap (watchpillcheck model)
  const RAIL_MIN_W = 700
  const RAIL_MIN_H = 560
  const [viewport, setViewport] = useState({ w: 0, h: 0 })
  useEffect(() => {
    const update = () => setViewport({ w: window.innerWidth, h: window.innerHeight })
    update()
    window.addEventListener('resize', update)
    return () => window.removeEventListener('resize', update)
  }, [])
  const rail = viewport.w >= RAIL_MIN_W && viewport.h >= RAIL_MIN_H
  // The rail steals RAIL_H from the surface — the card heuristics must count
  // it back or a desktop would flip itself into the compact card (and the
  // height feedback loop would oscillate the rail).
  const surfaceBasis = surfaceH > 0 ? surfaceH + (rail ? RAIL_H : 0) : 0
  // #4733 — narrow surfaces are the same case as short ones: an iPhone-class
  // portrait window has a tall surface (~641px, well past 500) with a 370px-wide
  // 4:3 card — desktop metrics would wrap the subheading and the legend ragged.
  // The compact tuning exists for exactly this and must fire on width too.
  const compact = surfaceBasis > 0 && (surfaceBasis < 500 || (surfaceW > 0 && surfaceW < 500))
  const tiny = surfaceBasis > 0 && surfaceBasis < 400

  // Screen 4:3 geometry (#4463). The guest is 4:3 by nature (320×200 DOS); a
  // full-width bezel stranded 120px of black on every side at cabinet scale —
  // void, not chassis. The bezel is now measured from the surface and sized to
  // fill it edge-to-edge at the correct aspect, centered both axes, so the
  // glass/boot card/error plate (all absolute inset:0 children) cover it whole.
  // The deck around it becomes the cabinet shell (see the surface below).
  const bezelMeasured = surfaceH > 0 && surfaceW > 0
  const bezelAvailW = Math.max(0, surfaceW - 20) // 10px padding each side
  const bezelAvailH = Math.max(0, surfaceH - 10) // 10px top pad
  const bezelW = bezelMeasured ? Math.min(bezelAvailW, bezelAvailH * (4 / 3)) : 0
  const bezelH = bezelMeasured ? bezelW * (3 / 4) : 0

  // '?' toggles the shared PauseOverlay (arcade convention, AGENTS step 2).
  useEffect(() => {
    const handlePause = (e) => {
      if (e.key === '?' || (e.shiftKey && e.key === '/')) {
        e.preventDefault()
        setPaused((p) => !p)
      }
    }
    window.addEventListener('keydown', handlePause)
    return () => window.removeEventListener('keydown', handlePause)
  }, [])

  const handleResume = useCallback(() => {
    setPaused(false)
    if (rootRef.current) rootRef.current.focus()
  }, [])

  // Machined-pad feedback (#qa-ultima3-art): every pad tap is a dry key click —
  // a subtle, low-volume noise burst, not a game sound; the guest owns the game's
  // own audio. One funnel tapKey covers arrows/letters/ESC/ENTER/SPACE; the KEYS
  // toggle and the Send each get the same tick. init() inside the click is the
  // one gesture the browser allows, so the tick plays from the first tap.
  const tapKey = useCallback((spec, holdMs) => {
    try { audioController.init(); audioController.playNoise(0.03, 0.045) } catch { /* no-op: no audio context yet */ }
    pressKey(spec, holdMs)
    // A tap on the pad is also the unlock/keep-focus gesture for the emulator.
    if (rootRef.current) focusEmulator(rootRef.current)
  }, [])

  const tapLetter = useCallback((ch) => {
    tapKey({ key: ch, code: `Key${ch.toUpperCase()}`, keyCode: letterKeyCode(ch) })
  }, [tapKey])

  const tapDigit = useCallback((ch) => {
    tapKey({ key: ch, code: `Digit${ch}`, keyCode: letterKeyCode(ch) })
  }, [tapKey])

  const handleSubmit = useCallback((e) => {
    e.preventDefault()
    try { audioController.init(); audioController.playNoise(0.04, 0.05) } catch { /* no-op */ }
    const text = inputVal.trim()
    if (!text) return
    setInputVal('')
    if (/^(esc|escape)$/.test(text.toLowerCase())) pressKey(KEY.escape)
    else typeText(text)
    setTimeout(() => inputRef.current?.focus(), 50)
  }, [inputVal])

  const game = GAMES.find((g) => g.label === label)

  // DEV hook — doscheck's seam for every DOS title (mirrors __kqTest).
  useEffect(() => {
    if (!import.meta.env.DEV) return
    const api = {
      keysReady: () => keysReady(),
      keysDebug: () => keysDebug(),
      press: (spec) => pressKey(spec),
      arrow: (dir) => pressArrow(dir),
      key: (ch) => pressKey({ key: ch, code: `Key${ch.toUpperCase()}`, keyCode: letterKeyCode(ch) }),
      focus: () => focusEmulator(rootRef.current),
      type: (text) => typeText(text),
      canvas: () => {
        const c = findCanvas(rootRef.current)
        return c ? { found: true, w: c.width, h: c.height } : { found: false }
      },
      grab: () => toDataUrl(rootRef.current),
      sample: () => {
        const buf = sampleBuffer(rootRef.current)
        if (!buf) return null
        let lum = 0
        let lit = 0
        for (let i = 0; i < buf.data.length; i += 4) {
          const l = (buf.data[i] * 299 + buf.data[i + 1] * 587 + buf.data[i + 2] * 114) / 1000
          lum += l
          if (l > 24) lit++
        }
        const px = buf.data.length / 4
        return { w: buf.w, h: buf.h, meanLuma: Math.round(lum / px), nonBlack: +(lit / px).toFixed(3) }
      },
      print: () => framePrint(rootRef.current),
      subPrint: (opts) => subPrint(rootRef.current, opts),
      bandProfile: (opts) => bandProfile(rootRef.current, opts),
      regionStats: (opts) => regionStats(rootRef.current, opts),
      // What the touch pad actually offers — the harness asserts this, not a
      // screenshot: arrows + ENTER/SPACE/KEYS + the title's primary verbs + the sheet.
      pad: () => ({ arrows: true, basics: ['esc', 'enter', 'space'], keys, sheet: SHEET_KEYS }),
      state: () => ({ loading, error, paused, sheetOpen, keys: keysReady(), wiring: keysDebug(), canvas: api.canvas() }),
    }
    window.__dosTest = api
    return () => { if (window.__dosTest === api) delete window.__dosTest }
  }, [loading, error, paused, sheetOpen, label, keys])

  // Cabinet language (#4349): the pad sits under the framed CRT machine and the
  // copper/ivory boot card (#4130), so it must speak the same palette — warm
  // graphite keys, ivory ink, copper arrows, bright copper verbs (the loudest
  // copper, because they are the affordance). The old tokens were generic
  // dark-gray chrome with Tailwind blue arrows and a neon-green Send: two
  // frames, two languages (docs/ART.md — one consistent stroke/palette language).
  const btn = {
    flexShrink: 0, background: 'linear-gradient(180deg, #382d1c 0%, #221a0f 55%, #15100a 100%)',
    border: '1px solid #4c4231',
    borderRadius: 6, color: '#cfc0a4', fontFamily: 'monospace', fontSize: 13,
    padding: '4px 10px', cursor: 'pointer', minWidth: 38, textAlign: 'center',
  }
  // #4726 — the whole d-pad read as hairline daggers at real 1x (13px,
  // weight 400): the four movement keys — the first buttons a player sees and
  // presses — read as crosses, while the verbs they sit beside are bold letters.
  // Larger glyph, heavier weight, slight copper lift; geometry and palette untouched.
  const arrow = { ...btn, color: '#d6ab71', fontSize: 18, fontWeight: 700, lineHeight: 1, letterSpacing: 0, padding: '2px 9px', minWidth: 42 }
  const cmd = { ...btn, color: '#f0c274', minWidth: 30, padding: '4px 7px' }
  // #4793 — compact phones (a ~370px surface) wear the same keycap language but
  // shouldn't cost more than the screen: tighter band gaps, padding and margin.
  // #4687 structure untouched — d-pad stays a grid inside the verbs group.
  const padGap = compact ? 4 : 6
  const bandPad = compact ? '4px 8px calc(4px + env(safe-area-inset-bottom))' : '5px 10px calc(5px + env(safe-area-inset-bottom))'
  const bandMarginBottom = compact ? 4 : 8
  const verbsGap = compact ? 4 : 6
  const dpadGap = compact ? 1 : 2

  // Boot-card identity (#4130). The five shells are one component, but each
  // title should greet you as itself: label carries the numeral, the map is
  // the release year facts. Palette is ours — antique copper + ivory on a
  // cold blue-black, the dark-fantasy mood of the series' box art without
  // borrowing any of it. (KingsQuest's amber bezel stays that game's look.)
  const numeral = (label || '').replace(/^ULTIMA\s*/i, '').trim()
  const bootYear = { I: '1981', II: '1982', III: '1983', IV: '1985', V: '1988' }[numeral] || '1981'
  // Per-title ink (#5301). The card greeted every shell in one house amber;
  // the register now follows the title — Ultima II (Revenge of the Enchantress)
  // burns amethyst, the box-art dark-fantasy mood shifted one hue. The default
  // is the old copper byte-for-byte, so the shells without an entry never drift.
  // #6595 — the card chrome (wash, frame, progress rim, helper glow, divider)
  // reads this same triplet instead of a hardcoded copper, so U2's card burns
  // amethyst end-to-end; the default triplet IS the copper, so nothing drifts.
  // #7113 — Ultima I had been greeting in the default copper shared with
  // III–V. Its own register: ember, the First-Age-of-Darkness box-art mood —
  // one dark sun over Sosaria — shifted out of the house copper the same way
  // U2 shifted out of it into amethyst. End-to-end via the same triplet.
  // #7118 — Ultima III had been greeting in the same default copper as IV–V,
  // and fighting its own card: the night-ridge silhouette below the ink is
  // midnight blue, so warm copper sat off-key against the landscape it hovered
  // over. Escape from Mount Pandemonium is the cold-night Ultima — a moonlit
  // silver-blue register, the box-art mood, in key with the card's own ridges
  // and clear of U1's ember and U2's amethyst. End-to-end via the same triplet.
  // #7133 — Ultima IV had been greeting in the same default copper as V, and
  // its card fought itself: the ridge band below the ink is midnight blue, so
  // the house copper rim-light and mist sat off-key against the landscape they
  // hovered over — the same tension #7118 resolved for U3. Quest of the Avatar
  // is the dawn Ultima — Britannia at first light over the eight virtues — so
  // its register is verdigris, the patina of the Avatar's own bronze: cool
  // enough to sit in key with the card's midnight ridges, and clear of U1's
  // ember, U2's amethyst, U3's moonlit and the house copper U5 keeps.
  // End-to-end via the same triplet.
  const accent = {
    I: { ink: '#e0764d', hot: '#ffd9c0', glow: '224,118,77', plate: '#ff9d70' },
    II: { ink: '#c9a8ff', hot: '#f0e6ff', glow: '201,168,255', plate: '#d9c2ff' },
    III: { ink: '#9fb8d8', hot: '#e8f1ff', glow: '159,184,216', plate: '#bcd2ea' },
    IV: { ink: '#7ab894', hot: '#e3f4e9', glow: '122,184,148', plate: '#95d3af' },
  }[numeral]
    || { ink: '#d6ab71', hot: '#f3dca9', glow: '214,171,113', plate: '#f0c274' }

  // #5496 — memoized so the speck pattern is stable across renders for a given
  // accent; the seed alone already gives a fixed pattern, but the memo keeps
  // the re-allocation from repeating on every loading/error state flip.
  const bootDust = useMemo(() => buildBootDust(accent), [accent.glow, accent.hot])
  // #6012 art pass — compact surfaces only: the top-band dust layer (see buildTopDust).
  const bootTopDust = useMemo(() => buildTopDust(accent), [accent.glow, accent.hot])
  // #6126 art pass — the mid-band void layer (see buildMidDust).
  const bootMidDust = useMemo(() => buildMidDust(accent), [accent.glow, accent.hot])
  // #6518 art pass — the ridge-silhouette horizon in the mid band (see
  // buildHorizon): static, mood-only, behind content. Shapes are accent-
  // independent; the JSX paints the rims in the title's register.
  const bootHorizon = useMemo(() => buildHorizon(), [])

  // Verb legend (#4140). The bar shows bare letters; the boot card owns the
  // slow cold boot — use it to say what the amber keys DO. Words come from
  // THIS title's registry controls ("A: Attack" → ATTACK), so the card can
  // never promise a verb the guest doesn't take, and titles never share
  // wrong meanings (U1 S=Steal, U4 S=Search). Only bar keys are listed; a
  // letter with no registry wording simply stays off the legend.
  const verbWords = {}
  for (const c of game?.controls || []) {
    const m = /^([A-Z]): (.+)$/.exec(c)
    if (m && !verbWords[m[1]]) verbWords[m[1]] = m[2].split(/[\s/(]+/)[0].toUpperCase()
  }
  // Pairs are nbsp-bound (#4145): a line break can land between verbs but
  // never between a key and its word — the before-shot wrapped "· Z" / "ZTATS".
  const nb = '\u00A0'
  const verbPair = (ch) => `${ch}${nb}${verbWords[ch]}`
  // #5701 — the bar row was still one free-flowing joined string while the
  // sheet row below already carried the #4383 break grammar, so on the card's
  // width the eight-verb line wrapped and the free separator could strand:
  // a leading `·` in the before-shot, a trailing one at other widths. The bar
  // row now keeps the sheet row's item shape — one nowrap span per verb with
  // the separator bound inside it — so a break can only land BETWEEN verbs and
  // both legend rows share one separator dialect.
  const legendItems = keys.map((ch) => (verbWords[ch] ? { ch, pair: verbPair(ch) } : null)).filter(Boolean)
  // Sheet verbs (#4145). ULTIMA III answers eighteen single-key verbs; the bar
  // carries eight and the ⌨ sheet the rest — but the sheet is 36 unlabeled
  // letters, so the cold boot taught only half the wall. The card has the
  // minute or two, so teach the whole game: every registry letter the bar
  // omits, in registry order, dimmer below the bar line and led by a marker so
  // it reads as the sheet's key. Same per-title truth law as #4140 — words come
  // from THIS title's own controls (U1 S=Steal, U4 S=Search), and titles with
  // no letter verbs (KQ, Zork) simply stay quiet.
  // #4383 — two holes in that line, both visible in the before shot:
  // 1. the ⌨ glyph (U+2328) ships no glyph in the monospace fallbacks — the
  //    marker rendered as a tofu box the size of a letter, so a marker that
  //    identifies the sheet is unreadable. The marker is now text-safe
  //    ([KEYS]) — no glyphs anyone's monospace can't render.
  // 2. the separator text was free-flowing next to nowrap pairs, so a wrap
  //    stranded a trailing `·` at the end of a line. Each pair now carries
  //    its own leading separator inside a nowrap span: the break can only
  //    land BETWEEN items, and the separator hangs at the start of the line
  //    it belongs to — never at the end of the line it stranded.
  const sheetItems = Object.keys(verbWords).filter((ch) => !keys.includes(ch)).map((ch) => ({ ch, pair: verbPair(ch) }))

  // #6817 art pass — compact (phone) boot card: the legend and sheet rows were
  // left to free-wrap, so a row broke into an uneven tail stranded on a lone
  // continuation line ("· T TALK · Z ZTATS"). The free wrap stays on desktop
  // (byte-identical); on compact each row splits into two balanced halves —
  // one centered nowrap line per half, separator still hanging off its verb
  // (#5701 law), no stranded single-verb tail.
  const renderLegendRow = (items, marker) => {
    if (compact && items.length > 2) {
      // #6817 — compact rows split into two balanced halves so no line
      // strands a single-verb tail. That law only holds to ~8 items: a
      // 15-verb sheet row (ULTIMA V) split 8/7 renders an 8-item line wider
      // than the phone viewport, so a centered nowrap line clips the [KEYS]
      // marker and the first verbs off the left edge and the tail verbs off
      // the right. Rows longer than 8 chunk at 4 per line — every line fits
      // the surface; 8 or fewer keeps the two-halves look unchanged.
      const chunk = items.length > 8 ? 4 : Math.ceil(items.length / 2)
      const lines = []
      for (let i = 0; i < items.length; i += chunk) lines.push(items.slice(i, i + chunk))
      return lines.map((line, li) => (
        <div key={li} style={{ display: 'flex', justifyContent: 'center', whiteSpace: 'nowrap' }}>
          {line.map(({ ch, pair }, i) => (
            <span key={ch} style={{ whiteSpace: 'nowrap' }}>
              {i === 0 && marker && li === 0 ? `${marker} ${pair}` : i === 0 ? pair : ` · ${pair}`}
            </span>
          ))}
        </div>
      ))
    }
    return items.map(({ ch, pair }, i) => (
      <span key={ch} style={{ whiteSpace: 'nowrap' }}>
        {i === 0 && marker ? `${marker} ${pair}` : i === 0 ? pair : ` · ${pair}`}
      </span>
    ))
  }

  // #5381 — one engraved-copper trim arm for the marquee rail (#5381 gap #2):
  // hairline flex sibling of the nameplate, house copper (cabinet hardware,
  // never the per-title accent), brightest at the plate end and fading
  // outward; a rivet closes the plate-side end. flex 1 1 0 with equal bounds
  // keeps the plate centered — zero layout shift either way.
  const railTrim = (side) => (
    <span
      aria-hidden="true"
      style={{
        flex: '1 1 0', minWidth: 28, maxWidth: 330, height: 2, alignSelf: 'center',
        borderRadius: 1,
        background: side === 'left'
          ? 'linear-gradient(90deg, rgba(165,118,62,0) 0%, rgba(165,118,62,0.30) 55%, rgba(233,205,156,0.85) 100%)'
          : 'linear-gradient(90deg, rgba(233,205,156,0.85) 0%, rgba(165,118,62,0.30) 45%, rgba(165,118,62,0) 100%)',
        boxShadow: '0 1px 0 rgba(0,0,0,0.72), 0 -1px 0 rgba(238,220,186,0.08)',
        display: 'flex', alignItems: 'center',
        flexDirection: side === 'left' ? 'row' : 'row-reverse',
      }}
    >
      <span
        style={{
          width: 7, height: 7, borderRadius: '50%', flexShrink: 0,
          margin: side === 'left' ? '0 0 0 6px' : '0 6px 0 0',
          background: 'radial-gradient(circle at 38% 32%, #e9cd9c 0%, #a5763e 45%, #4a3115 100%)',
          boxShadow: '0 1px 1px rgba(0,0,0,0.85), inset 0 1px 0 rgba(238,220,186,0.35)',
        }}
      />
    </span>
  )


  // #5967 art pass — compact surfaces (#4733's narrow->compact rule, the
  // portrait-phone shelf this shell lives on) used to render the 4:3 card
  // floating in a dead shelf-wood band between the bezel and the pad: the
  // tall surface left ~330px of grain-only void below the card while the
  // legend stayed 4:3-locked. The cold boot now fills the whole deck on
  // compact non-tiny surfaces — same card content, same animations, same
  // 4:3 bezel still mounted underneath (the canvas and the frame stay
  // exactly as they are; the card simply wears the full surface). Desktops
  // and tiny surfaces keep the bezel-relative card byte-for-byte.
  const fillCard = compact && !tiny
  const bootCard = (
                <div className={exiting ? 'dos-card dos-exiting' : 'dos-card'} style={{ position: 'absolute', inset: fillCard ? '10px 10px 0 10px' : 0, zIndex: 10, background: fillCard ? `radial-gradient(88% 46% at 50% 2%, rgba(${accent.glow},0.13) 0%, rgba(${accent.glow},0.045) 48%, transparent 72%), radial-gradient(58% 46% at 50% 36%, rgba(${accent.glow},0.10) 0%, rgba(${accent.glow},0.038) 42%, transparent 68%), repeating-linear-gradient(0deg, rgba(0,0,0,0.22) 0px, rgba(0,0,0,0.22) 1px, transparent 1px, transparent 3px), linear-gradient(to top, rgba(${accent.glow},0.30) 0%, rgba(${accent.glow},0.10) 18%, transparent 38%), radial-gradient(130% 100% at 50% 38%, #0a0d16 0%, #030409 72%, #030409 100%)` : `radial-gradient(58% 46% at 50% 36%, rgba(${accent.glow},0.10) 0%, rgba(${accent.glow},0.038) 42%, transparent 68%), repeating-linear-gradient(0deg, rgba(0,0,0,0.22) 0px, rgba(0,0,0,0.22) 1px, transparent 1px, transparent 3px), linear-gradient(to top, rgba(${accent.glow},0.30) 0%, rgba(${accent.glow},0.10) 18%, transparent 38%), radial-gradient(130% 100% at 50% 38%, #0a0d16 0%, #030409 72%)`, boxShadow: `inset 0 1px 0 rgba(${accent.glow},0.10), inset 0 0 110px rgba(0,0,0,0.78)` }}>
                  {/* #5959 art pass — framed-screen presence: the card was a flat
                      void with no screen edge, reading as a plain card over the bezel
                      instead of the guest's own glass. A hairline round line with a 1px
                      lip and drop make it sit inside the bezel like the screen's own
                      rim. 1px, no copied art, static (reduced-motion safe). */}
                  <div aria-hidden="true" style={{ position: 'absolute', top: 9, right: 9, bottom: 9, left: 9, zIndex: 0, pointerEvents: 'none', borderRadius: 9, boxShadow: `inset 0 0 0 1px rgba(${accent.glow},0.30), inset 0 -1px 0 rgba(0,0,0,0.42), 0 2px 6px rgba(0,0,0,0.55)` }} />
                  {/* #6759 art pass — the sky itself was still a flat fill. The card's
                      background stack carries a title radial that fades by ~36% of card
                      height and a bottom register-lift that only starts at ~62%, so the
                      whole mid band — the card's largest region — sat one tone of
                      #030409 under the dust (ART.md §3: skies have gradients). Five dust
                      and land passes textured the void with objects, but the air above
                      them never changed: content pinned on black, not night over land.
                      One continuous register-tinted ramp now carries the eye from the
                      title block down to the horizon — thinnest at the top, brightest
                      just above the far ridgeline, handing off to the mist band and the
                      card's own bottom lift. Static, aria-hidden, pointerEvents none;
                      painted behind the dust and the land so motes stay near-field and
                      ridgelines stay in front of the air.
                      #6896 art pass (ULTIMA I QA pass) — the ramp still faded too thin to
                      read on the mid band: 0.03 at 34% peaking at 0.10 at 64% put ~150px
                      of near-black between the helper line and the far crest (1280x720
                      @1x). Weights lifted (0.055 @26% / 0.105 @44% / 0.15 @58% / 0.085
                      @72%) so the air reads as lit night over land, brightest just above
                      the ridgeline as before. Same ramp, same geometry, same register:
                      static, aria-hidden, pointerEvents none. */}
                  <div aria-hidden="true" style={{ position: 'absolute', inset: 0, zIndex: 0, pointerEvents: 'none', background: `linear-gradient(180deg, rgba(${accent.glow},0) 0%, rgba(${accent.glow},0.055) 26%, rgba(${accent.glow},0.105) 44%, rgba(${accent.glow},0.15) 58%, rgba(${accent.glow},0.085) 72%, rgba(${accent.glow},0) 82%)` }} />
                  {/* Cold-boot dust (#5334, palette follow-through #5496): ambient specks behind the content —
                      the card fills its void instead of reading as a card on black. */}
                  <div aria-hidden="true" style={{ position: 'absolute', inset: 0, zIndex: 0, overflow: 'hidden', pointerEvents: 'none' }}>
                    {/* #6012 art pass — on compact fill-cards the top ~40% is the dead
                        void; the shared dust gives it sparse specks only. Add a small
                        near-field layer biased to the upper band. Compact-only: the
                        desktop card omits this layer and is byte-identical to before. */}
                    {(fillCard ? bootDust.concat(bootTopDust).concat(bootMidDust) : bootDust.concat(bootMidDust)).map((d, i) => (
                      <span
                        key={i}
                        className="dos-dust"
                        style={{
                          position: 'absolute',
                          left: `${d.left}%`,
                          top: `${d.top}%`,
                          width: d.size,
                          height: d.size,
                          borderRadius: '50%',
                          background: `rgba(${d.color},1)`,
                          boxShadow: `0 0 5px rgba(${d.color},1)`,
                          '--dust-o': d.o,
                          '--dust-y': `${d.drift}px`,
                          opacity: d.o,
                          animation: `dos-dust ${d.dur}s ease-in-out infinite`,
                          animationDelay: `${d.delay}s`,
                        }}
                      />
                    ))}
                  </div>
                  {/* #6518 art pass — ridge-silhouette horizon in the dead mid band.
                      The band between the helper line and the verb legend was a flat
                      tonal void (ART.md §3: texture, not flat fills). Two seeded
                      near-black ridge bands with hairline rim-light in the title's
                      accent register and a faint mist above the far ridge give the
                      band structure behind the content. Original code-drawn art,
                      static, aria-hidden, pointerEvents none — never gameplay.
                      #6574 art pass — the two fills sat almost a tone apart from the
                      card void (#0b0f18/#05070d on #030409) so the landscape read as
                      a black skirt and the rims as hairline stripes: lift the far
                      fill one step off the void, raise the near fill a half-tone,
                      double the rim-light so both ridgelines read as depth against
                      the sky, and thicken the mist sliver. Static, in-register,
                      byte-identical layout.
                      #6653 art pass — the bands were still flat single-tone fills
                      under one uniform stroke: paper cutouts, not land (ART.md §3).
                      Now each band wears a vertical gradient (crest carries the
                      sky's light, base sinks toward the void — atmospheric
                      perspective), seeded grain clipped inside the band, a crest
                      under-shadow for thickness, and a soft halo under the rim so
                      the ridgeline reads as light and not an outline. The horizon
                      layer now stacks AFTER the dust: airborne specks sit behind
                      the land, so no mote reads as a star on a hillside. Shapes,
                      mist and layout byte-identical; static, in-register. */}
                  <div aria-hidden="true" style={{ position: 'absolute', left: 0, right: 0, bottom: 0, height: '46%', overflow: 'hidden', pointerEvents: 'none', zIndex: 0 }}>
                    {/* Mist band riding just above the far ridge — a sliver of the
                        accent glow caught between sky and ridgeline. */}
                    <div style={{ position: 'absolute', left: 0, right: 0, bottom: '26%', height: '28%', background: `linear-gradient(180deg, rgba(${accent.glow},0) 0%, rgba(${accent.glow},0.085) 52%, rgba(${accent.glow},0) 100%)` }} />
                    <svg viewBox="0 0 100 40" preserveAspectRatio="none" style={{ position: 'absolute', inset: 0, width: '100%', height: '100%' }}>
                      <defs>
                        <linearGradient id="dos-horizon-far" gradientUnits="userSpaceOnUse" x1="0" y1="6" x2="0" y2="40">
                          <stop offset="0" stopColor="#1b2434" />
                          <stop offset="1" stopColor="#0e1520" />
                        </linearGradient>
                        <linearGradient id="dos-horizon-near" gradientUnits="userSpaceOnUse" x1="0" y1="14" x2="0" y2="40">
                          <stop offset="0" stopColor="#0d1322" />
                          <stop offset="1" stopColor="#05080e" />
                        </linearGradient>
                        {/* Grain and under-shadow clip to the band: texture on the
                            land, never on the sky. */}
                        <clipPath id="dos-horizon-clip-far"><path d={bootHorizon.farFill} /></clipPath>
                        <clipPath id="dos-horizon-clip-near"><path d={bootHorizon.nearFill} /></clipPath>
                      </defs>
                      <path d={bootHorizon.farFill} fill="url(#dos-horizon-far)" />
                      <g clipPath="url(#dos-horizon-clip-far)">
                        {bootHorizon.farGrain.map((g, i) => (
                          <circle key={`fg${i}`} cx={g.x} cy={g.y} r={g.r} fill={i % 5 === 0 ? `rgba(${accent.glow},1)` : 'rgba(238,220,186,1)'} opacity={g.o} />
                        ))}
                        <path d={bootHorizon.farShadow} fill="none" stroke="rgba(0,0,0,0.55)" strokeWidth="1.1" />
                      </g>
                      {/* The rim is light now: a halo bleeds under the crest (sky
                          side unclipped), the #6574 hairline stays on top. */}
                      <path d={bootHorizon.farRim} fill="none" stroke={`rgba(${accent.glow},0.10)`} strokeWidth="1.7" />
                      <path d={bootHorizon.farRim} fill="none" stroke={`rgba(${accent.glow},0.20)`} strokeWidth="0.40" />
                      <path d={bootHorizon.nearFill} fill="url(#dos-horizon-near)" />
                      <g clipPath="url(#dos-horizon-clip-near)">
                        {bootHorizon.nearGrain.map((g, i) => (
                          <circle key={`ng${i}`} cx={g.x} cy={g.y} r={g.r} fill={i % 5 === 0 ? `rgba(${accent.glow},1)` : 'rgba(238,220,186,1)'} opacity={g.o} />
                        ))}
                        <path d={bootHorizon.nearShadow} fill="none" stroke="rgba(0,0,0,0.55)" strokeWidth="1.1" />
                      </g>
                      <path d={bootHorizon.nearRim} fill="none" stroke={`rgba(${accent.glow},0.10)`} strokeWidth="1.7" />
                      <path d={bootHorizon.nearRim} fill="none" stroke={`rgba(${accent.glow},0.30)`} strokeWidth="0.46" />
                    </svg>
                  </div>
                  {/* #6723 art pass — compact fill-cards only (desktop byte-identical):
                      the teaching block (hairline + verb bar + sheet, pinned to the foot)
                      sat ON the near ridge's crest rim-light, so the warm-tan legend lines
                      were sliced by the crest glow and the hairline read as a squiggle on
                      the hillside — ART.md §3 (readability). A compact-only foot scrim washes
                      the foot in card-ground so the teaching text reads on the land, not
                      through it. zIndex 0 (same as the ridge, painted after it) and never
                      above the contents wrapper (zIndex 1); the status cluster up top keeps
                      its void.
                      #6756 art pass (ULTIMA III) — the desktop surface carried the same
                      defect un-scrimed: the seeded ridgeline dips through the verb legend
                      and its rim-light slices the tan letters (1280x720 @1x shot), the
                      lifted far fill putting the legend on a light band. The scrim now
                      also covers the large surface, with a steep falloff: near-opaque over
                      the legend + near-crest band, fading to clear just below the far
                      crest so the landscape still reads above the wash. Compact keeps its
                      byte-identical 42% gradient; tiny stays un-scrimed. */}
                  {(fillCard || (!compact && !tiny)) && (
                    <div aria-hidden="true" style={{ position: 'absolute', left: 0, right: 0, bottom: 0, height: compact ? '42%' : '30%', pointerEvents: 'none', zIndex: 0, background: compact ? 'linear-gradient(to top, rgba(3,4,9,0.94) 0%, rgba(3,4,9,0.78) 34%, rgba(3,4,9,0.42) 62%, transparent 100%)' : 'linear-gradient(to top, rgba(3,4,9,0.94) 0%, rgba(3,4,9,0.86) 50%, rgba(3,4,9,0.55) 62%, rgba(3,4,9,0.12) 78%, transparent 88%)' }} />
                  )}
                  {/* Contents ride above the dust — a speck must never glow over
                      the title or the legend (#5500-ish polish). The inner wrapper
                      keeps the same centered column; the two blocks are split into
                      a tight status half up top and the teaching half pinned to the
                      foot of the card (#6030 art pass): a 720-tall face no longer
                      strands a void under the legend while the machine "loads". #6087 art pass — the compact fill-card's greeting column used to ride the fixed ARCADE/PAUSE's chrome
                      band (row 1 at y12-34, row 2 at y44-70), so "ORIGIN SYSTEMS · 1982"
                      shared the pills row. The column now starts below the measured
                      ~76px stack, mirroring the marquee rail's own clearance. */}
                  <div style={{ position: 'relative', zIndex: 1, width: '100%', height: '100%', display: 'flex', flexDirection: 'column', alignItems: 'center', padding: fillCard ? 'calc(76px + var(--sat, 0px)) 0 10px' : compact ? '8px 0 10px' : '12px 0 16px' }}>
                  <div style={{ fontFamily: 'monospace', fontSize: compact ? 9 : 11, letterSpacing: '0.35em', color: '#e0d3b1', textTransform: 'uppercase', marginBottom: compact ? 9 : 16 }}>ORIGIN SYSTEMS · {bootYear}</div>
                  <h1 style={{ margin: 0, fontFamily: 'monospace', fontWeight: 700, fontSize: compact ? 'clamp(24px, 6vw, 40px)' : 'clamp(26px, 6vw, 54px)', letterSpacing: '0.18em', lineHeight: 1.18, textAlign: 'center', color: accent.ink, animation: 'dos-title-glow 2.6s ease-in-out infinite' }}>{label || 'ULTIMA'}</h1>
                  <div style={{ marginTop: compact ? 12 : 24, display: 'flex', alignItems: 'center', gap: 8 }}>
                    <span style={{ fontFamily: 'monospace', fontSize: compact ? 10 : 12, color: '#cfc0a4', letterSpacing: '0.18em' }}>LOADING DOSBOX</span>
                    <span aria-hidden="true" style={{ fontFamily: 'monospace', fontSize: compact ? 10 : 12, color: accent.ink, animation: 'dos-caret 1s steps(1,end) infinite' }}>▮</span>
                  </div>
                  {/* #5832 art pass — the load slot was ~1px of shimmer sweep over a
                      5-6px track: at cabinet scale the instrument's own telling of "it's
                      working" read as ink, failing ART.md §1 (recognizable at a glance).
                      Taller track (6-7px), 52% sweep, brighter glow, warmer keyline —
                      same animation, same themed gradient, same semantics.
                      #6885 art pass (ULTIMA I QA pass) — the 7/6px track still read as a
                      sliver against the rich title block, the one element a player watches
                      the longest (the 1-2min wait). Track raised to 8/9px, resting keyline
                      warmed 0.16->0.20, shimmer core 52%->56% sweep with a tighter 0.90/0.55
                      glow stack — same animation, same themed gradient, same semantics. */}
                  {/* #7054 art pass (ULTIMA II QA pass) — the load slot was the one
                      soft element on a crisp face: a blurred ink→hot gradient ramp
                      wearing a 16px+36px double halo, a modern-blur language found
                      nowhere else on the card (ink glyphs, 1px hairlines, pixel
                      ridge crests), on the element the player watches longest.
                      Rebuilt in the card's own register: a hard-stop sweep (adjacent
                      gradient stops = crisp cell edges, no soft ramp), cut into
                      cells by a 1px dark separator ladder so the sweep reads as a
                      segmented instrument counting, and one tight glow in the
                      hairline's own register instead of the double halo. Sharper
                      track corners (2px) to match the bezel language. Same
                      animation cadence, same themed stops, same semantics. */}
                  <div aria-hidden="true" style={{ marginTop: compact ? 10 : 14, position: 'relative', height: compact ? 8 : 9, width: compact ? 'min(280px, 74%)' : 'min(340px, 72%)', borderRadius: 2, background: 'linear-gradient(180deg, #232a3a 0%, #101520 100%)', boxShadow: `inset 0 0 0 1px rgba(${accent.glow},0.20), inset 0 1px 3px rgba(0,0,0,0.70), 0 1px 0 rgba(238,220,186,0.07)`, overflow: 'hidden' }}>
                    <div style={{ position: 'absolute', top: 0, bottom: 0, width: '56%', background: `linear-gradient(90deg, transparent 0%, transparent 28%, ${accent.ink} 32%, ${accent.hot} 46%, ${accent.hot} 54%, ${accent.ink} 68%, transparent 72%, transparent 100%)`, boxShadow: `0 0 6px rgba(${accent.glow},0.50)`, animation: 'dos-shimmer 1.1s linear infinite' }} />
                    <div style={{ position: 'absolute', top: 0, bottom: 0, left: 0, right: 0, background: 'repeating-linear-gradient(90deg, transparent 0 9px, rgba(3,4,9,0.75) 9px 10px)' }} />
                  </div>
                  {/* #6577 art pass — the helper line was the card's dimmest text:
                      #c4b18c at 10-12px, below every other register on the face
                      (LOADING DOSBOX #cfc0a4, sheet #d3c092/#e6d6ae, marquee
                      #e0d3b1), so the one line that tells the player "what am I
                      looking at" read as void on the phone (#6577, ART.md HUD/
                      text clarity). Lifted into the register at #d8c8a0 — above
                      the LOADING label, below the marquee — plus one px of face
                      on both surfaces and a static hairline glow in the bar's own
                      light register so it sits on the void like the LOADING label
                      does. Same copy, same slot, same layout; no gameplay change. */}
                  {!tiny && (
                  <div style={{ marginTop: compact ? 10 : 16, fontFamily: 'monospace', fontSize: compact ? 11 : 13, letterSpacing: compact ? '0.09em' : '0.14em', color: '#d8c8a0', textShadow: `0 0 10px rgba(${accent.glow},0.22)`, textAlign: 'center', padding: '0 16px' }}>THE EMULATOR TAKES A MINUTE OR TWO TO BOOT</div>
                  )}
                  {/* #6030 art pass — the machine's work (year/title/LOADING/bar/
                      helper) sits up top as a tight cluster; the teaching block
                      (hairline/legend/sheet) is pinned to the card's foot via
                      marginTop: auto. Free space between them is no longer a void
                      under the legend, and the two jobs stay two things. */}
                  <div style={{ width: '100%', display: 'flex', flexDirection: 'column', alignItems: 'center', marginTop: 'auto' }}>
                  {!tiny && legendItems.length > 0 && (
                    <div aria-hidden="true" style={{ marginTop: compact ? 12 : 20, height: 1, width: 'min(380px, 74%)', background: `linear-gradient(90deg, transparent 0%, rgba(${accent.glow},0.58) 50%, transparent 100%)` }} />
                  )}
                  {/* #4152 — the boxes must hold the longest wall whole: ULTIMA V
                      ships eight bar verbs (~585px at these metrics), and a 560px
                      box stranded `· T TALK` alone. Widened so the bar line sits on
                      one line at desktop width; phones keep wrapping, but only at
                      verb boundaries (the #4145 nbsp law). The sheet line (~1020px)
                      legitimately wraps — the wider box just balances its halves. */}
                  {legendItems.length > 0 && (
                    <div aria-hidden="true" style={{ marginTop: compact ? 10 : 14, maxWidth: compact ? 560 : 700, fontFamily: 'monospace', fontSize: compact ? 10 : 11, letterSpacing: '0.1em', color: '#e6d6ae', display: 'flex', flexDirection: compact ? 'column' : 'row', alignItems: compact ? 'center' : undefined, flexWrap: compact ? 'nowrap' : 'wrap', justifyContent: 'center', rowGap: '0.1em', padding: '0 16px', lineHeight: compact ? 1.75 : 1.9 }}>
                      {renderLegendRow(legendItems, null)}
                    </div>
                  )}
                  {sheetItems.length > 0 && (
                    <div aria-hidden="true" style={{ marginTop: compact ? 8 : 12, maxWidth: compact ? 560 : 720, fontFamily: 'monospace', fontSize: compact ? 10 : 11, letterSpacing: '0.08em', color: '#d3c092', display: 'flex', flexDirection: compact ? 'column' : 'row', alignItems: compact ? 'center' : undefined, flexWrap: compact ? 'nowrap' : 'wrap', justifyContent: 'center', rowGap: '0.1em', padding: '0 16px', lineHeight: compact ? 1.75 : 1.9 }}>
                      {renderLegendRow(sheetItems, '[KEYS]')}
                    </div>
                  )}
                  </div>
                  </div>
                </div>
  )

  return (
    /* #5325 art pass — the room the cabinet stands in. The root wore flat
       bg-black: at cabinet scale the max-w-4xl chassis floated in a cutout
       hole with the chrome pills half-legible on the void — the #4384 lesson
       ("void, not chassis") one level up from the bezel, and ART.md §3 (the
       outermost surface is flat fill too). Now the page wears the cabinet's
       own coal family: a fine vertical grain at coal alpha plus a faint warm
       radial centered behind the chassis, so the wood reads as lit from the
       room it stands in. Gradients only, all original; layout, palette
       family, pills and every pinned band untouched.
       #5618 art pass — the room's light now speaks the title's register:
       the radial's warm triplet is the per-title accent glow, not hardcoded
       house copper. The register already leads the card title (#5302), the
       dust (#5496), the caret, the shimmer and the nameplate — the frame's
       largest surface was the one place still ignoring it, two registers in
       one frame (palette coherence). Titles with no declared accent keep
       accent.glow = house copper, so every other DosShell title renders
       byte-identical; the coal grain and the base gradient stay house. */
    <div
      className="fixed inset-0 flex flex-col items-center justify-center"
      style={{
        background: `repeating-linear-gradient(90deg, rgba(0,0,0,0.20) 0px, rgba(0,0,0,0.20) 2px, transparent 2px, transparent 9px), radial-gradient(110% 85% at 50% 40%, rgba(${accent.glow},0.055) 0%, rgba(${accent.glow},0.02) 34%, transparent 62%), linear-gradient(180deg, #0b0805 0%, #070503 55%, #040302 100%)`,
      }}
    >
      <style>{`
        @keyframes dos-caret { 0%, 45% { opacity: 1 } 50%, 100% { opacity: 0 } }
        @keyframes dos-shimmer { 0% { left: -40% } 100% { left: 100% } }
        @keyframes dos-title-glow { 0%, 100% { text-shadow: 0 0 14px rgba(${accent.glow},.34), 0 0 44px rgba(${accent.glow},.14) } 50% { text-shadow: 0 0 24px rgba(${accent.glow},.5), 0 0 64px rgba(${accent.glow},.2) } }
        /* #5662 — boot handoff: the card used to unmount the instant the guest
           drew (or the 120 s cap tripped) — the frame cut from a styled card to a
           raw canvas with no transition, neither a tube warming on nor an honest
           cut. The card eases in on mount and eases out at the hand-off, over the
           guest already drawing underneath. Reduced-motion players get the instant
           swap back. */
        @keyframes dos-card-in { from { opacity: 0; transform: translateY(6px) } to { opacity: 1; transform: none } }
        @keyframes dos-card-out { from { opacity: 1; transform: none } to { opacity: 0; transform: translateY(-8px) } }
        .dos-card { animation: dos-card-in 0.24s ease-out }
        .dos-card.dos-exiting { animation: dos-card-out 0.45s ease-out forwards }
        @media (prefers-reduced-motion: reduce) { .dos-card, .dos-card.dos-exiting { animation: none !important } }
        /* Cold-boot dust (#5334): the card used to read as a sparse centered card on
           a flat black void — at cabinet scale the bands above/below the content
           were dead. A slow-drifting speck layer fills the void with life: the
           machine waiting to wake reads as a machine, not a card on void (ART.md
           §3, texture not flat fills). No fake percentage, no signal faked — just
           ambient drift, motion-safe. */
        @keyframes dos-dust { 0%, 100% { transform: translateY(0); opacity: var(--dust-o, .5) } 50% { transform: translateY(calc(-1 * var(--dust-y, 12px))); opacity: calc(var(--dust-o, .5) * 0.3) } }
        @media (prefers-reduced-motion: reduce) { .dos-dust { animation: none !important; opacity: var(--dust-o, .5) !important; } }
        /* Keycap machining (#4379): the pad was flat fills — a box on a box with
           0 depth. The card already speaks CRT-glass (#4130 vignette + scanlines);
           the keys now get the same treatment: top-light sheen, dark bottom edge,
           dark outer drop shadow, and a glow on hover. Geometry, inks and the
           #4349 warm-copper law are untouched. */
        .dosbtn {
          box-shadow: inset 0 2px 0 rgba(238,220,186,0.30), inset 0 -2px 0 rgba(0,0,0,0.68), 0 2px 0 rgba(0,0,0,0.90), 0 4px 7px rgba(0,0,0,0.45);
          text-shadow: 0 1px 0 rgba(0,0,0,0.95);
          transition: box-shadow 120ms ease, border-color 120ms ease, color 120ms ease;
        }
        .dosbtn:hover {
          border-color: #6b5c43 !important;
          color: #efe3c8 !important;
          box-shadow: inset 0 2px 0 rgba(238,220,186,0.36), inset 0 -2px 0 rgba(0,0,0,0.54), 0 2px 0 rgba(0,0,0,0.90), 0 4px 8px rgba(0,0,0,0.45), 0 0 18px rgba(214,171,113,0.28);
        }
        .dosbtn:active {
          transform: translateY(2px);
          box-shadow: inset 0 2px 0 rgba(238,220,186,0.12), inset 0 -1px 0 rgba(0,0,0,0.62);
        }
        /* Accent-verb machining (#4349 follow-through): the Send is the
           loudest copper on the bar — same #4379 keycap depth, ivory sheen,
           copper glow — never a second frame next to the graphite pad. */
        .dossend {
          box-shadow: inset 0 2px 0 rgba(238,220,186,0.32), inset 0 -2px 0 rgba(0,0,0,0.68), 0 2px 0 rgba(0,0,0,0.90), 0 4px 7px rgba(0,0,0,0.45);
          text-shadow: 0 1px 0 rgba(0,0,0,0.90);
          transition: box-shadow 120ms ease, border-color 120ms ease;
        }
        .dossend:hover {
          background: linear-gradient(180deg, #42301b 0%, #271c0e 55%, #17100a 100%) !important;
          border-color: #6b5c43 !important;
          box-shadow: inset 0 2px 0 rgba(238,220,186,0.36), inset 0 -2px 0 rgba(0,0,0,0.54), 0 2px 0 rgba(0,0,0,0.90), 0 4px 8px rgba(0,0,0,0.45), 0 0 18px rgba(214,171,113,0.28);
        }
        .dossend:active { transform: translateY(2px); box-shadow: inset 0 2px 0 rgba(238,220,186,0.12), inset 0 -1px 0 rgba(0,0,0,0.62) }
      `}</style>
      <div className="relative flex flex-col w-full h-full max-w-4xl max-h-full">

        {/* Marquee rail (#4439) — the cabinet's top band, docked above the
            screen on cabinet-scale viewports so the fixed chrome pills live on
            this board instead of on the glass (chrome stack bottom ≈76px; the
            screen starts at RAIL_H + 10px padding below it). The rail's own
            art: woodgrain board (fine angled grain over a graphite-to-coal
            gradient — texture, not flat fill, ART.md §3) and a machined
            nameplate in the keycap language (#4379) carrying THIS title.
            All gradients, all original. */}
        {rail && (
          <div
            data-dos="marquee"
            style={{
              flexShrink: 0, height: RAIL_H, display: 'flex', alignItems: 'center', justifyContent: 'center',
              background: 'repeating-linear-gradient(92deg, rgba(0,0,0,0.22) 0px, rgba(0,0,0,0.22) 2px, transparent 2px, transparent 7px), repeating-linear-gradient(88deg, rgba(214,171,113,0.05) 0px, rgba(214,171,113,0.05) 1px, transparent 1px, transparent 9px), linear-gradient(180deg, #241a0e 0%, #171008 45%, #0f0a05 100%)',
              borderBottom: '1px solid #2b2418',
              boxShadow: 'inset 0 1px 0 rgba(238,220,186,0.10), 0 3px 0 rgba(0,0,0,0.7)',
            }}
          >
            {/* #5381 gap #2 — trim arms flank the plate: the ~15px nameplate
                used to float in ~350px of bare grain each side (ART.md §3
                ornament). See railTrim above. */}
            {railTrim('left')}
            <span
              data-dos="nameplate"
              style={{
                fontFamily: 'monospace', fontWeight: 700, fontSize: 15, lineHeight: 1,
                letterSpacing: '0.3em', textIndent: '0.3em',
                color: accent.plate, textShadow: `0 1px 0 rgba(0,0,0,0.95), 0 0 18px rgba(${accent.glow},0.25)`,
                padding: '8px 20px', borderRadius: 8, flexShrink: 0,
                background: 'linear-gradient(180deg, #382d1c 0%, #221a0f 55%, #15100a 100%)',
                border: '1px solid #4c4231',
                boxShadow: 'inset 0 2px 0 rgba(238,220,186,0.30), inset 0 -2px 0 rgba(0,0,0,0.68), 0 2px 0 rgba(0,0,0,0.90), 0 5px 12px rgba(0,0,0,0.50), 0 0 22px rgba(214,171,113,0.10)',
              }}
            >{label || 'ULTIMA'}</span>
            {railTrim('right')}
          </div>
        )}

        {/* Emulator surface — a framed CRT-ish machine, not a floating
            rectangle (#4130, the KingsQuest #4113 pattern applied to the
            shared Ultima shell). The canvas is never restyled: it is the
            game, sized and drawn by js-dos. */}
        <div ref={surfaceRef} data-dos="deck" style={{
          flex: 1, minHeight: 0, display: 'flex', alignItems: 'center', justifyContent: 'center',
          padding: '10px 10px 0 10px', position: 'relative',
          // Deck chassis (#4463): the zone around the framed machine is no
          // longer bare black. Warm-graphite panel with a fine angled grain —
          // the same woodgrain family as the marquee rail, cooler and darker,
          // so the machine reads as mounted ON a shelf instead of floating.
          // #5285 art pass — the shelf was in the grain family on paper only:
          // its top stop (#181209, ~9% luma) sat a half-shade BELOW the rail
          // and pad bands, so at cabinet scale the whole zone around the bezel
          // read as flat page-void and the machine floated again (the #4463
          // intent invisible; ART.md §3 "texture, not flat fills" — a fill too
          // dark to read IS a flat fill). The deck now wears the rail's own
          // warm graphite band at the top (#241b0f), cools through #16100a and
          // still lands dark at the hinge (#0b0704), with the copper weave
          // lifted 0.045→0.06 so the grain is actually visible on a 1280px
          // desktop. doscheck pins the grain and the top-stop floor.
          background: 'repeating-linear-gradient(92deg, rgba(0,0,0,0.26) 0px, rgba(0,0,0,0.26) 2px, transparent 2px, transparent 7px), repeating-linear-gradient(88deg, rgba(214,171,113,0.06) 0px, rgba(214,171,113,0.06) 1px, transparent 1px, transparent 10px), linear-gradient(180deg, #241b0f 0%, #16100a 50%, #0b0704 100%)',
          boxShadow: 'inset 0 1px 0 rgba(238,220,186,0.07), inset 0 -1px 0 rgba(0,0,0,0.85)',
        }}>
          {/* Deck screws: four tiny machined dots pin the machine to the deck —
              the chassis's own fasteners, original detail (not copied art). */}
          {!fillCard && [
            { position: 'absolute', top: 8, left: 10 },
            { position: 'absolute', top: 8, right: 10 },
            { position: 'absolute', bottom: 8, left: 10 },
            { position: 'absolute', bottom: 8, right: 10 },
          ].map((pos, i) => (
            <span key={i} aria-hidden="true" style={{
              width: 9, height: 9, borderRadius: '50%',
              // #5500 art pass: the screws were cool steel-green (#585a52 →
              // #2b2d28) — grey ball-bearings on warm woodgrain, the old metal
              // language #4679 purged off the bezel. Re-machined in the same
              // copper-graphite family as the #4379 keycaps, with a drive slot
              // so they read as fasteners, not bearings. Gradients only.
              background: 'linear-gradient(108deg, transparent 44%, rgba(0,0,0,0.55) 44%, rgba(0,0,0,0.55) 56%, transparent 56%), radial-gradient(circle at 38% 32%, #6b5c43 0%, #382d1c 45%, #15100a 100%)',
              boxShadow: 'inset 0 1px 1px rgba(238,220,186,0.28), 0 1px 2px rgba(0,0,0,0.85), 0 0 0 2px rgba(0,0,0,0.45)',
              zIndex: 1,
              ...pos,
            }} />
          ))}
          <div data-dos="bezel" style={{
            position: 'relative', flex: '0 0 auto', borderRadius: 12, overflow: 'hidden',
            width: bezelMeasured ? bezelW : '100%',
            height: bezelMeasured ? bezelH : '100%',
            background: '#070503',
            // #4384 — the frame was a flat 1px outline on black: a dark
            // rectangle the eye read as leftover border, not a machine. Now it
            // is machined like the #4379 keycaps, at machine scale: a metal
            // keyline around the chassis, a top-light sheen and a dark bottom
            // lip on the bezel, chassis thickness + desk drop so it sits on a
            // surface, and the screen's copper bleeding softly onto the frame.
            // The canvas inside is untouched — every layer is bezel-side.
            border: '1px solid #120c08',
            // #4679 art pass — the metalwork was cool steel (sheen 158,180,214,
            // keyline #2a3242): a blue picture-frame hung on a copper cabinet,
            // two languages in one frame (ART.md #3). The hardware now speaks
            // the cabinet's own copper-graphite; the screen VOID stays cold
            // blue-black — that is the declared box-art mood (#4130), only the
            // metal changed.
            boxShadow: 'inset 0 0 70px rgba(0,0,0,0.85), inset 0 1px 0 rgba(214,171,113,0.10), inset 0 -1px 0 rgba(0,0,0,0.9), 0 0 0 1px #3a2c19, 0 3px 0 rgba(0,0,0,0.85), 0 8px 22px rgba(0,0,0,0.55), 0 0 34px rgba(0,0,0,0.55), 0 0 46px rgba(214,171,113,0.05)',
          }}>
            {/* DOS canvas — takes all remaining space */}
            <div ref={rootRef} style={{ position: 'absolute', inset: 0, display: error ? 'none' : 'block' }} />

            {/* Live CRT glass (#4419) — the glass that outlives the boot card.
                Layered IN FRONT of the screen, never on it: the js-dos canvas is
                never restyled (#4384 law — doscheck still reads the raw pixels
                through preserveDrawingBuffer), pointer-events-none keeps every
                click reaching the emulator, and z-index 5 sits under the boot
                card (10) and the error plate (11). Same stack as Zork's #4365:
                scanlines + curved-glass vignette + phosphor wash — but copper,
                this cabinet's phosphor (#4130 palette). Motion-safe: the roll
                and breath are the only animation here; reduced-motion players
                keep the static glass.
                #4573 — the glass is depth, not mud: at 0.30 scanlines + 0.34
                edge vignette the game's own Apple II palette (cyan seas, green
                fields, violet walls) read as sepia mush, failing ART.md §1
                ("recognizable at a glance" — of the GAME, not the glass).
                Scanlines 0.30→0.16, vignette edge 0.34→0.26: the lines and the
                curve stay legible as glass, but the game's colors dominate.
                The copper breath is untouched (already 2.2%). doscheck now
                caps these alphas so no future pass can re-mud the glass. */}
            <div data-dos="glass" style={{ position: 'absolute', inset: 0, zIndex: 5, pointerEvents: 'none' }}>
              <div
                className="motion-safe:animate-[dos-crt-roll_4s_linear_infinite]"
                style={{
                  position: 'absolute', inset: 0,
                  background: 'repeating-linear-gradient(0deg, rgba(0,0,0,0.16) 0px, rgba(0,0,0,0.16) 1px, transparent 1px, transparent 3px)',
                }}
              />
              <div style={{
                position: 'absolute', inset: 0,
                background: 'radial-gradient(ellipse at 50% 46%, rgba(214,171,113,0.030) 0%, transparent 55%, rgba(0,0,0,0.26) 100%)',
              }} />
              <div
                className="motion-safe:animate-[dos-crt-breathe_3.5s_ease-in-out_infinite]"
                style={{ position: 'absolute', inset: 0, background: 'rgba(214,171,113,0.022)' }}
              />
            </div>

            {/* A boot that can take a minute is not a broken page: greet the
                player by title while the emulator loads. No fake percentage —
                only that we wait. */}
            {(loading || exiting) && !error && !fillCard && bootCard}

            {/* Error plate — the shell stays alive and says what happened. */}
            {error && (
              <div style={{ position: 'absolute', inset: 0, zIndex: 11, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 12, padding: 24, background: 'radial-gradient(130% 100% at 50% 38%, #0d0705 0%, #050302 72%)' }}>
                <div style={{ fontFamily: 'monospace', fontSize: 11, letterSpacing: '0.35em', color: '#f87171' }}>SIGNAL LOST</div>
                <div style={{ fontFamily: 'monospace', fontSize: 14, color: '#fca5a5', textAlign: 'center', maxWidth: 460, lineHeight: 1.5 }}>Failed to load game: {error}</div>
                <div style={{ fontFamily: 'monospace', fontSize: 11, color: '#6b7280' }}>Reload the page to retry.</div>
              </div>
            )}
          </div>
            {(loading || exiting) && !error && fillCard && bootCard}
        </div>

        {!error && (
          <>
            {/* #4683 — the KEYS sheet is part of the control panel, so it wears
                the pad band's grain too — one material below the hinge, not two
                (ART.md §3 texture rule). */}
            {/* Full A–Z + digits sheet: every command reachable from a phone. */}
            {sheetOpen && (
              <div
                data-dos="sheet"
                style={{
                  flexShrink: 0, display: 'grid', gridTemplateColumns: 'repeat(9, minmax(0, 1fr))',
                  gap: 4, padding: '6px 8px',
                  background: 'repeating-linear-gradient(92deg, rgba(0,0,0,0.24) 0px, rgba(0,0,0,0.24) 2px, transparent 2px, transparent 7px), repeating-linear-gradient(88deg, rgba(214,171,113,0.05) 0px, rgba(214,171,113,0.05) 1px, transparent 1px, transparent 9px), linear-gradient(180deg, #1a130b 0%, #100c06 60%, #0a0703 100%)',
                  borderTop: '1px solid #2b2418',
                  boxShadow: 'inset 0 1px 0 rgba(238,220,186,0.06)',
                }}
              >
                {SHEET_KEYS.map((ch) => (
                  <button
                    key={ch}
                    className="dosbtn"
                    onClick={() => (letterKeyCode(ch) >= 65 ? tapLetter(ch) : tapDigit(ch))}
                    style={{ ...cmd, minWidth: 0, padding: '6px 0', fontSize: 14 }}
                  >{ch}</button>
                ))}
              </div>
            )}

            {/* Control bar: verbs (d-pad + primary verbs) · basics (ESC/ENTER/SPACE/KEYS)
                · text field. Wraps on narrow phones at group boundaries — the verb wall
                and the basics row never split internally, so a phone can't strand a lone
                X Z against basics (#4687). Desktop is unchanged: one row + the form line. */}
            {/* #4683 — the wood language continues down: this band is the
                cabinet's control panel, not a web footer. Flat #0d0b08 made the bottom
                third read as generic dark-mode web under a wood cabinet (the kingsquest
                #4674 lesson, DosShell edition; ART.md §3). Now it wears the deck's own
                grain family — angled grain + copper weave over a warm gradient, lifted
                a half-shade above the deck so the hinge line still separates them —
                with the rail's top sheen. All gradients, all original; doscheck pins
                it (woodgrain law). */}
            <div
              data-dos="pad"
              style={{
                // #5316 — the panel row was left-packed inside a centered band:
                // at desktop width the d-pad + verb wall + system keys hugged
                // the left edge and stranded ~213px of dead grain on the right,
                // while the marquee, glass and trough all sit on the center line.
                // A cabinet's control panel is centered under the screen; the
                // row now is too (wrapped rows center with it — #4687 law kept).
                flexShrink: 0, display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'center', gap: padGap,
                padding: bandPad, marginBottom: bandMarginBottom,
                background: 'repeating-linear-gradient(92deg, rgba(0,0,0,0.24) 0px, rgba(0,0,0,0.24) 2px, transparent 2px, transparent 7px), repeating-linear-gradient(88deg, rgba(214,171,113,0.05) 0px, rgba(214,171,113,0.05) 1px, transparent 1px, transparent 9px), linear-gradient(180deg, #1d150c 0%, #120d07 55%, #0b0804 100%)',
                borderTop: '1px solid #2b2418',
                boxShadow: 'inset 0 1px 0 rgba(238,220,186,0.07)',
              }}
            >
              {/* #4687 — the verb wall is one flex group so it can't be split across rows.
                  flexShrink stays 1 (not 0) so the group can give as much width on a narrow
                  phone as it has and wrap its own keys instead of overflowing the pad. */}
              {/* #5997 (QA art pass) — the verb wall centered its rows by the band
                  (#5316), but its own rows packed left: a narrow phone that wrapped
                  the wall left the last key stranded on a ragged left-hugging
                  second row (ULTIMA V's eight bar verbs break exactly here).
                  justifyContent centers each wrapped row, so the orphan key reads
                  as a centered continuation. Desktop is one row — unchanged. */}
              <div data-dos="verbs" style={{ display: 'flex', flexShrink: 1, minWidth: 0, flexWrap: 'wrap', justifyContent: 'center', alignItems: 'center', gap: verbsGap }}>
                <div data-dos="dpad" style={{ display: 'grid', gridTemplateColumns: 'repeat(3, auto)', gap: dpadGap }}>
                  <span />
                  <button className="dosbtn" style={arrow} onClick={() => tapKey(KEY.up, 220)}>↑</button>
                  <span />
                  <button className="dosbtn" style={arrow} onClick={() => tapKey(KEY.left, 220)}>←</button>
                  <span />
                  <button className="dosbtn" style={arrow} onClick={() => tapKey(KEY.right, 220)}>→</button>
                  <span />
                  <button className="dosbtn" style={arrow} onClick={() => tapKey(KEY.down, 220)}>↓</button>
                  <span />
                </div>

                {keys.map((ch) => (
                  <button key={ch} data-doskey={ch} className="dosbtn" style={cmd} onClick={() => tapLetter(ch)}>{ch}</button>
                ))}
              </div>

              {/* The basics (ESC/ENTER/SPACE/KEYS) are one flex group — never split. */}
              <div data-dos="basics" style={{ display: 'flex', flexShrink: 0, alignItems: 'center', gap: padGap }}>
                <button className="dosbtn" style={btn} onClick={() => tapKey(KEY.escape)}>ESC</button>
                <button className="dosbtn" style={btn} onClick={() => tapKey(KEY.enter)}>ENTER</button>
                <button className="dosbtn" style={btn} onClick={() => tapKey(KEY.space)}>SPACE</button>
                <button
                  data-dos="sheet-toggle"
                  className="dosbtn"
                  aria-expanded={sheetOpen}
                  onClick={() => { try { audioController.init(); audioController.playNoise(0.04, 0.05) } catch { /* no-op */ } setSheetOpen((s) => !s) }}
                  style={{ ...btn, color: sheetOpen ? '#fde68a' : '#cfc0a4', borderColor: sheetOpen ? '#a16207' : '#3d352a' }}
                >KEYS</button>
              </div>

              {/* #4155 — the prompt row must never clip its placeholder mid-word.
                  minWidth covers ▶ + the full `type name / command…` placeholder
                  + Send at the row's own metrics, so when the bar is crowded (the
                  shelf's long verb rows) the whole row wraps BELOW the buttons
                  instead of squeezing the input. `flex-basis: 0` keeps it
                  stretching to the full width on its own line. */}
              <form onSubmit={handleSubmit} style={{ flex: '1 0 280px', minWidth: 280, display: 'flex', alignItems: 'center', gap: 6 }}>
                {/* #4745 — the typed line gets its channel. Every other control on this
                    deck is machined (keycaps, ESC row, Send); the prompt sat raw on the
                    grain — a loose screw in the cabinet language (ART.md §3, one
                    stroke/pixel language across the frame). Now ▶ + input sit in a
                    recessed graphite trough with the keycaps' own copper keyline,
                    the panel's top-sheen echo and a deep inner shadow — the fitted
                    slot a 1988 deck would have. Ivory ink and copper caret untouched;
                    layout and verbs untouched (#4155 flex law intact). */}
                <div style={{
                  flex: 1, minWidth: 0, display: 'flex', alignItems: 'center', gap: 6,
                  padding: '4px 10px', borderRadius: 6,
                  background: 'linear-gradient(180deg, #0c0905 0%, #150f08 60%, #1b1309 100%)',
                  border: '1px solid #3a2f1d',
                  boxShadow: 'inset 0 2px 4px rgba(0,0,0,0.7), inset 0 -1px 0 rgba(214,171,113,0.06), 0 1px 0 rgba(238,220,186,0.05)',
                }}>
                  <span style={{ color: '#d6ab71', fontFamily: 'monospace', fontSize: 13 }}>▶</span>
                  <input
                  ref={inputRef}
                  value={inputVal}
                  onChange={(e) => setInputVal(e.target.value)}
                  placeholder="type name / command…"
                  autoComplete="off" autoCorrect="off" autoCapitalize="none" spellCheck={false}
                  style={{
                    flex: 1, minWidth: 0, background: 'transparent', border: 'none', outline: 'none',
                    color: '#e8dcc8', fontFamily: 'monospace', fontSize: 15, caretColor: '#d6ab71',
                    overflow: 'hidden', textOverflow: 'ellipsis', // #4155 — graceful "…" beats a hard clip if a phone squeezes anyway
                  }}
                  />
                </div>
                <button type="submit" className="dossend" style={{
                  flexShrink: 0, background: 'linear-gradient(180deg, #3d2f1a 0%, #251a0e 55%, #17100a 100%)',
                  border: '1px solid #4c4231', borderRadius: 6,
                  color: '#f0c274', fontFamily: 'monospace', fontSize: 13,
                  padding: '5px 14px', cursor: 'pointer',
                }}>
                  Send
                </button>
              </form>
            </div>
          </>
        )}

        {paused && game && <PauseOverlay game={game} onResume={handleResume} />}
      </div>
    </div>
  )
}

export default DosShell
