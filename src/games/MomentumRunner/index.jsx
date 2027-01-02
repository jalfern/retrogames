// MOMENTUM RUNNER — the arcade shell. Everything is drawn at runtime from the
// pure sim in ./sim.js: a futuristic neon look, rendered at 2x (960×540,
// ctx.scale(2,2)) so glow and lines stay sharp full-screen. The renderer's
// ONLY spatial contract is `screen = world - cam` with no vertical flip (the
// sim already uses screen-style y-down coords), which is exactly the transform
// scripts/runnerplay.mjs samples to prove the drawn hero sits where the
// physics says the body is, after every real keystroke.
//
// Layout: 1. proven script (attract demo = the autopilot's own winning route)
// 2. palette + zone painters 3. fixed-timestep loop 4. input 5. DEV hook
// 6. React + HUD.

import React, { useEffect, useRef, useState, useCallback } from 'react'
import PauseOverlay from '../../components/PauseOverlay'
import VirtualControls from '../../components/VirtualControls'
import AttractMessage from '../../components/AttractMessage'
import { PRESS, MESSAGES } from './attract.js'
import { GAMES } from '../../config/games'
import { audioController, MUSIC } from '../../utils/AudioController'
import { musicStep } from './music.js'
import { mountDbg, unmountDbg } from '../../utils/DebugKit'
import { exposeGame, unexposeGame, contractHoldsLoop, exposeFeedbackState, unexposeFeedbackState } from '../../utils/gameContract'
import WatchButton, { WatchToast, AttractWatchButton } from '../../components/WatchButton'
import { isWatchKey, isTakeoverKey, playWatchStart, playWatchStop, watchSfxLog, WATCH_ATTRACT_HINT } from '../../utils/watch'
import {
    ZONES, groundY, maybeEnterLoop, makeGame, step, planRun, seatPlan, dronePos,
    segAngle, segAtRoute,
    FIXED_DT, VIEW_W, VIEW_H, BODY_R, RUN_TOP, VMAX, DRONE_R,
} from './sim.js'

// The view the renderer draws (#12932): landscape keeps the shipped 480×270
// letterbox; a portrait stage gets a zoomed PORTRAIT viewport instead — the
// letterboxed strip made ring spacing and drone tells a squint on a phone.
// Painters, culling bounds and the camera all read this live, so one render
// path serves both orientations; the sim never sees it (VIEW_W/VIEW_H stay
// sim constants, and runnercheck/runnerplay never reference them).
const PORTRAIT_ASPECT = 1.25  // stage h/w at or above this gets the portrait viewport
const PORTRAIT_ZOOM = 1.4     // the portrait view is this much tighter than the letterbox width
const view = { w: VIEW_W, h: VIEW_H }

const SIM_MS = 1000 / 60
const JUMP_KEYS = ['Space', 'KeyZ', 'ArrowUp']
// #10812 roll-teach: the first patrol threat opens the cue window — the chip
// rides above the patrol for ROLL_CUE_TICKS sim ticks (2.5 s), once per run,
// re-armed by a death and answered by the kill itself.
const ROLL_CUE_AHEAD = 420
const ROLL_CUE_TICKS = 150
// the run clock: world ticks -> M:SS. The original's HUD triad is SCORE / TIME /
// RINGS; this shelf carried the other two and not the clock, while the gate
// bonus itself is scored on ticks (#10785 scout round 1).
const fmtClock = (secs) => {
    const s = Math.max(0, Math.floor(secs))
    return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`
}

// The hero's signature colour — deliberately NOT used by track, rings or
// background, so runnerplay's paint-check can prove the body is painted where
// the physics reports it without false positives from scenery.
const HERO = '#66f6ff'
// one original synth bed per sector (AudioController.MUSIC): the tempo IS the
// map — city sprints, the foundry drives, orbit floats.
const RUNNER_BEDS = ['runnerCity', 'runnerForge', 'runnerOrbit']
// #12020: `deck` is the ridden course's face value and must sit ABOVE the far
// skyline's value — the old values put the deck half the luminance of the
// background slabs, so the city cards out-read the track (value inversion).
const PALETTE = [
    // ZONE 1 — NEON MEGACITY (GREEN HILL): night city, sky traffic, green-cyan neon
    { sky0: '#04081a', sky1: '#0c1b38', accent: '#3dffa2', ring: '#8dffd6',
        panel0: '#111c30', panel1: '#090f1e', seam: 'rgba(110,220,255,0.20)',
        spike: '#b8ffe2', window: '#54f2c0', glow: 'rgba(61,255,162,',
        deck: '56,88,134' },
    // ZONE 2 — MOLTEN FOUNDRY (EMBER GAUNTLET): furnaces, sparks, heat
    { sky0: '#160505', sky1: '#401306', accent: '#ff7a2e', ring: '#ffd27d',
        panel0: '#2a1214', panel1: '#16090b', seam: 'rgba(255,160,90,0.20)',
        spike: '#ffd9b0', window: '#ff9a4d', glow: 'rgba(255,122,46,',
        deck: '112,52,48' },
    // ZONE 3 — ORBIT (SKY LOOP): stars, a planet on the horizon, station struts
    { sky0: '#01020a', sky1: '#0b1233', accent: '#5b93ff', ring: '#a9c6ff',
        panel0: '#0e1630', panel1: '#070b1a', seam: 'rgba(130,180,255,0.20)',
        spike: '#cfe0ff', window: '#8fb4ff', glow: 'rgba(91,147,255,',
        deck: '50,72,132' },
]

// deterministic per-frame elements (no flicker, no RNG at draw time)
const srand = (seed) => {
    let s = seed >>> 0
    return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296 }
}
const circle = (ctx, x, y, r) => { ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2) }
const capsule = (ctx, x1, y1, x2, y2, w, col) => {
    ctx.strokeStyle = col; ctx.lineWidth = w; ctx.lineCap = 'round'
    ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke()
}

// one background column set per (zone, layer); generated once, seeded
const bgCache = {}
const bgSet = (zone, layer, count, seed) => {
    const key = `${zone}:${layer}`
    if (bgCache[key]) return bgCache[key]
    const rnd = srand(zone * 7919 + seed)
    const out = []
    for (let i = 0; i < count; i++) out.push({ x: rnd() * 1600, w: 0.3 + rnd() * 0.7, h: 0.25 + rnd() * 0.75, v: rnd() })
    return (bgCache[key] = out)
}

// Baked facade textures (ART bar 3: texture, not flat fills). One offscreen
// canvas per building, generated once and seeded: vertical shade gradient,
// recessed windows with sills, lit floors clustered in seeded bands, roof
// catch-light, moon-side rim and speck grain. Deterministic — same seed every
// frame, no draw-time RNG, no flicker — and it replaces the old per-frame
// window loop, so the skyline costs one drawImage per tower instead of
// hundreds of fillRects. Never uses the HERO cyan: the paint-check contract
// (body painted where the physics reports it) stays provable.
const texCache = {}
const facade = (zone, layer, i, w, h, P) => {
    const key = `${zone}:${layer}:${i}:${w}x${h}`
    if (texCache[key]) return texCache[key]
    const cv = document.createElement('canvas')
    cv.width = w; cv.height = h
    const g = cv.getContext('2d')
    const rnd = srand(zone * 104729 + i * 7919 + (layer === 'far' ? 3 : layer === 'mid' ? 5 : 7))
    if (layer === 'far') {
        // distant slabs: sky-lit from above, a few lit floors as dots at range.
        // #12020: hazed back — the far face used to bake brighter than the deck,
        // so the background cards out-read the ridden course. Aerial perspective
        // puts the far layer BEHIND the deck in value; the window dots still
        // carry the city at range.
        const fg = g.createLinearGradient(0, 0, 0, h)
        fg.addColorStop(0, 'rgba(126,158,198,0.34)')
        fg.addColorStop(1, 'rgba(96,128,170,0.18)')
        g.fillStyle = fg; g.fillRect(0, 0, w, h)
        // #7277: at play distance the old 2-5 dots at 0.16-0.38 alpha vanished
        // into the haze and the slabs read as flat grey cards while the mid
        // towers beside them stayed lit. Denser, brighter window dots plus a
        // couple of faint floor lines keep the far layer a city at range.
        const n = 4 + Math.floor(rnd() * 5)
        for (let k = 0; k < n; k++) {
            g.fillStyle = P.window; g.globalAlpha = 0.30 + rnd() * 0.30
            g.fillRect(1 + Math.floor(rnd() * Math.max(1, w - 3)), 3 + Math.floor(rnd() * Math.max(1, h - 6)), 2, 2)
        }
        const rows = 1 + Math.floor(rnd() * 3)
        for (let k = 0; k < rows; k++) {
            g.fillStyle = 'rgba(190,220,250,0.10)'
            g.fillRect(1, 5 + k * 9 + Math.floor(rnd() * 4), w - 2, 1)
        }
        g.globalAlpha = 1
        g.fillStyle = 'rgba(190,220,250,0.24)'; g.fillRect(0, 0, w, 1)
    } else if (layer === 'mid') {
        // neon towers: shaded facade, recessed+silled windows in lit bands,
        // neon signage strip on the shade side, grain so it is not a flat field
        const mg = g.createLinearGradient(0, 0, 0, h)
        mg.addColorStop(0, P.panel0); mg.addColorStop(1, P.panel1)
        g.fillStyle = mg; g.fillRect(0, 0, w, h)
        // moon sits upper-right: right edge catches its light, left stays shade
        g.fillStyle = 'rgba(190,225,255,0.16)'; g.fillRect(w - 1, 0, 1, h)
        g.fillStyle = 'rgba(0,0,0,0.30)'; g.fillRect(0, 0, 2, h)
        const rows = Math.max(1, Math.floor((h - 11) / 12))
        const bandA = 1 + Math.floor(rnd() * (rows - 2))
        const bandB = bandA + 2 + Math.floor(rnd() * Math.max(1, rows - bandA - 2))
        for (let wy = 6; wy < h - 5; wy += 12) {
            const row = (wy - 6) / 12
            const inBand = row === bandA || row === bandA + 1 || row === bandB || row === bandB + 1
            for (let wx = 5; wx < w - 6; wx += 11) {
                const r = rnd()
                if (r < (inBand ? 0.62 : 0.16)) {           // lit: glow + hot core
                    g.fillStyle = P.window
                    g.globalAlpha = 0.45 + rnd() * 0.45
                    g.fillRect(wx, wy, 4, 5)
                    g.globalAlpha = 1
                    g.fillStyle = 'rgba(234,255,255,0.8)'
                    g.fillRect(wx + 1, wy + 1, 2, 2)
                } else if (r < (inBand ? 0.8 : 0.5)) {      // dark recess + sill
                    g.fillStyle = 'rgba(0,0,0,0.38)'; g.fillRect(wx, wy, 4, 5)
                    g.fillStyle = 'rgba(160,200,235,0.10)'; g.fillRect(wx, wy + 5, 4, 1)
                }
            }
        }
        for (let k = 0; k < 26; k++) {
            g.fillStyle = rnd() < 0.5 ? 'rgba(255,255,255,0.035)' : 'rgba(0,0,0,0.10)'
            g.fillRect(Math.floor(rnd() * w), Math.floor(rnd() * h), 1, 1)
        }
        g.fillStyle = P.glow + '0.5)'; g.fillRect(0, 0, 2, h)
        g.fillStyle = 'rgba(180,235,255,0.18)'; g.fillRect(2, 0, w - 2, 3)
    } else {
        // near silhouettes: close towers get bigger, sparser windows and a
        // roof rim + right seam so they read as structure, not holes
        const ng = g.createLinearGradient(0, 0, 0, h)
        ng.addColorStop(0, 'rgba(6,11,28,0.94)')
        ng.addColorStop(1, 'rgba(3,6,18,0.88)')
        g.fillStyle = ng; g.fillRect(0, 0, w, h)
        for (let wy = 10; wy < h - 8; wy += 16)
            for (let wx = 7; wx < w - 8; wx += 14) {
                const r = rnd()
                if (r < 0.30) {
                    g.fillStyle = P.window; g.globalAlpha = 0.16 + rnd() * 0.26
                    g.fillRect(wx, wy, 5, 6)
                    g.globalAlpha = 1
                } else if (r < 0.55) {
                    g.fillStyle = 'rgba(0,0,0,0.30)'; g.fillRect(wx, wy, 5, 6)
                }
            }
        g.fillStyle = 'rgba(150,185,235,0.28)'; g.fillRect(0, 0, w, 2)
        g.fillStyle = 'rgba(120,160,215,0.13)'; g.fillRect(w - 1, 2, 1, h - 2)
        for (let k = 0; k < 30; k++) {
            g.fillStyle = rnd() < 0.5 ? 'rgba(255,255,255,0.03)' : 'rgba(0,0,0,0.12)'
            g.fillRect(Math.floor(rnd() * w), Math.floor(rnd() * h), 1, 1)
        }
    }
    return (texCache[key] = cv)
}

// Baked deck strip (ART bar 3 on the RIDEN surface): one tileable 256x56
// offscreen canvas per zone, seeded once — the deck the hero rides on gets the
// material language the towers already have: a lit lip bevel under the neon
// edge, plate rows with bevels and seeded shade patches, speck grain, wear
// scratches and bolt clusters. Drawn slope-aligned and clipped to the segment
// body in paint(), so the surface reads as carved plate, not a flat gradient.
// Deterministic — same seed every frame, no draw-time RNG, no flicker.
// #12020: the face value is the course's claim on the frame — PALETTE `deck`
// sits above the hazed far skyline, and the plate rows / lip bevel alphas are
// lifted once more so the surface reads as carved plate at 1x, not a dark band.
const deckTex = (zone, P) => {
    const key = `deck:${zone}`
    if (texCache[key]) return texCache[key]
    const W = 256, H = 56
    const cv = document.createElement('canvas')
    cv.width = W; cv.height = H
    const g = cv.getContext('2d')
    const rnd = srand(zone * 31337 + 17)
    // #9379: an opaque lit metal face under the plate work. The strip used to be
    // transparent over the void texture, so the ridden band sat DARKER than the
    // sky behind it and the highway read as a neon line over a gap; the face gives
    // the course its mass (mid-tone between sky and neon). #10947: the face holds
    // opaque to a hard dark foot instead of fading out — the slab ends where the
    // void begins, so the band reads with mass at play distance. Seeded layout
    // untouched.
    const face = g.createLinearGradient(0, 0, 0, H)
    face.addColorStop(0, `rgba(${P.deck},0.94)`)
    face.addColorStop(0.72, `rgba(${P.deck},0.86)`)
    face.addColorStop(0.92, `rgba(${P.deck},0.78)`)
    face.addColorStop(1, `rgba(${P.deck},0.55)`)
    g.fillStyle = face; g.fillRect(0, 0, W, H)
    // top bevel: the neon edge catches light on the plate lip, shade sits under it
    g.fillStyle = 'rgba(255,255,255,0.32)'; g.fillRect(0, 0, W, 1)
    g.fillStyle = 'rgba(0,0,0,0.42)'; g.fillRect(0, 1, W, 2)
    // the edge's own glow spills a few px onto the plate
    const tint = g.createLinearGradient(0, 0, 0, 14)
    tint.addColorStop(0, P.glow + '0.20)')
    tint.addColorStop(1, P.glow + '0)')
    g.fillStyle = tint; g.fillRect(0, 0, W, 14)
    // plate rows: horizontal seams with a light line under each dark one.
    // #13378 gap 2: the old binary light/dark patches averaged to one flat
    // value at play scale — every plate read as the same grey block with thin
    // seams. Each plate now carries its own CONTINUOUS grade (a seeded value
    // offset across darker..lighter, same alpha extremes the binary patches
    // used) plus a carved vertical seam — a dark joint line with a lit lip
    // inside it — so neighbouring plates sit at visibly different values and
    // each plate reads as its own unit. Seeded: identical every frame; the
    // layout re-seeds with the grade, still one baked strip per zone.
    for (let row = 0; row < 3; row++) {
        const y0 = 4 + row * 17
        for (let px = 0; px < W;) {
            const pw = Math.min(32 + Math.floor(rnd() * 3) * 16, W - px)
            const grade = rnd() * 2 - 1
            g.fillStyle = grade >= 0
                ? `rgba(255,255,255,${(grade * 0.15).toFixed(3)})`
                : `rgba(0,0,0,${(-grade * 0.22).toFixed(3)})`
            g.fillRect(px, y0, pw, 16)
            // carved vertical seam: dark joint at the plate edge, lit lip inside
            g.fillStyle = 'rgba(0,0,0,0.34)'; g.fillRect(px + pw - 1, y0, 1, 16)
            g.fillStyle = 'rgba(255,255,255,0.10)'; g.fillRect(px, y0, 1, 16)
            px += pw
        }
        g.fillStyle = 'rgba(0,0,0,0.55)'; g.fillRect(0, y0 + 16, W, 1)
        g.fillStyle = 'rgba(255,255,255,0.30)'; g.fillRect(0, y0 + 17, W, 1)
    }
    // speck grain + wear: the surface is used, not printed
    for (let k = 0; k < 240; k++) {
        g.fillStyle = rnd() < 0.5 ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.13)'
        g.fillRect(Math.floor(rnd() * W), 3 + Math.floor(rnd() * (H - 6)), 1, 1)
    }
    for (let k = 0; k < 7; k++) {
        const x0 = rnd() * W, y0 = 6 + rnd() * (H - 12), ln = 6 + rnd() * 9
        g.strokeStyle = 'rgba(255,255,255,0.10)'; g.lineWidth = 1
        g.beginPath(); g.moveTo(x0, y0); g.lineTo(x0 + ln, y0 + (rnd() - 0.5) * 3); g.stroke()
    }
    // bolt clusters at a seeded few plate corners
    for (let k = 0; k < 10; k++) {
        const x0 = Math.floor(rnd() * (W - 4)), y0 = 4 + Math.floor(rnd() * 3) * 17
        g.fillStyle = 'rgba(0,0,0,0.40)'; g.fillRect(x0, y0, 2, 2)
        g.fillStyle = 'rgba(255,255,255,0.14)'; g.fillRect(x0, y0 - 1, 1, 1)
    }
    // #10947: the foot is a hard dark boundary — the slab's underside in its own
    // shadow — so the void reads BEHIND the track instead of through its lower
    // half. One stroke language: lit lip, plate rows, dark foot.
    const foot = g.createLinearGradient(0, H - 8, 0, H)
    foot.addColorStop(0, 'rgba(0,0,0,0)')
    foot.addColorStop(0.5, 'rgba(0,0,0,0.34)')
    foot.addColorStop(1, 'rgba(0,0,0,0.70)')
    g.fillStyle = foot; g.fillRect(0, H - 8, W, 8)
    g.fillStyle = 'rgba(0,0,0,0.45)'; g.fillRect(0, H - 2, W, 2)
    return (texCache[key] = cv)
}

// Baked void texture (ART bar 3 on the space UNDER the deck): the region below
// the deck was a flat panel gradient with the intended falloff anchored far
// below the view (#6576), so the bottom third of the frame read as a teal
// slab. Bake a mid-distance industrial backdrop instead: strata seams with
// bevels, recessed panels with lit slits, sparse speckle grain and a few
// distant bay lights. Drawn inside the existing per-segment clip and the pit
// shafts, world-locked vertically with a slight horizontal parallax and never
// rotated, so the strata stay horizontal on slopes and the void reads as depth
// BEHIND the track, never as track detail. Deterministic — same seed every
// frame, no draw-time RNG, no flicker.
const voidTex = (zone, P) => {
    const key = `void:${zone}`
    if (texCache[key]) return texCache[key]
    const W = 256, H = 192
    const cv = document.createElement('canvas')
    cv.width = W; cv.height = H
    const g = cv.getContext('2d')
    const rnd = srand(zone * 4243 + 613)
    const grad = g.createLinearGradient(0, 0, 0, H)
    grad.addColorStop(0, P.panel1)
    grad.addColorStop(0.55, '#05080f')
    grad.addColorStop(1, '#020409')
    g.fillStyle = grad; g.fillRect(0, 0, W, H)
    // strata seams: a dark line with a faint bevel under it, plus occasional
    // vertical joints so the seams don't read as one continuous band
    let y = 12 + Math.floor(rnd() * 10)
    while (y < H - 10) {
        g.fillStyle = 'rgba(0,0,0,0.34)'; g.fillRect(0, y, W, 2)
        g.fillStyle = 'rgba(255,255,255,0.05)'; g.fillRect(0, y + 2, W, 1)
        if (rnd() < 0.55) {
            const jx = Math.floor(rnd() * W)
            g.fillStyle = 'rgba(0,0,0,0.26)'; g.fillRect(jx, y, 2, 8 + Math.floor(rnd() * 14))
        }
        y += 20 + Math.floor(rnd() * 24)
    }
    // recessed panels: darker wells with a lit slit along the top edge
    for (let k = 0; k < 9; k++) {
        const pw = 28 + Math.floor(rnd() * 3) * 16
        const ph = 12 + Math.floor(rnd() * 2) * 12
        const px = Math.floor(rnd() * (W - pw))
        const py = 8 + Math.floor(rnd() * (H - ph - 16))
        g.fillStyle = 'rgba(0,0,0,0.30)'; g.fillRect(px, py, pw, ph)
        g.fillStyle = 'rgba(255,255,255,0.05)'; g.fillRect(px, py + ph - 1, pw, 1)
        g.fillStyle = P.seam; g.fillRect(px + 2, py + 1, pw - 4, 1)
        if (rnd() < 0.45) {
            g.fillStyle = P.glow + '0.22)'; g.fillRect(px + 3, py + 2, Math.max(4, pw - 6), 1)
        }
    }
    // speckle grain: a few pixels, not per-pixel noise
    for (let k = 0; k < 300; k++) {
        g.fillStyle = rnd() < 0.5 ? 'rgba(255,255,255,0.04)' : 'rgba(0,0,0,0.10)'
        g.fillRect(Math.floor(rnd() * W), Math.floor(rnd() * H), 1, 1)
    }
    // distant bay lights: tiny warm points give the void a far plane
    for (let k = 0; k < 7; k++) {
        const lx = 8 + Math.floor(rnd() * (W - 16))
        const ly = Math.floor(H * 0.35 + rnd() * H * 0.5)
        g.fillStyle = P.glow + '0.05)'; g.fillRect(lx - 3, ly - 1, 8, 4)
        g.fillStyle = P.glow + '0.30)'; g.fillRect(lx, ly, 2, 2)
    }
    return (texCache[key] = cv)
}

// Pattern fill for one void region, in screen space: world-locked vertically,
// parallaxed horizontally (0.85 — slightly slower than the track, so the void
// reads as the far plane behind it), never rotated. Pure decor: the sim's
// spatial contract sees none of it.
const fillVoid = (ctx, zone, P, dx0, dy0, x, y, w, h) => {
    if (w <= 0 || h <= 0) return
    const vt = voidTex(zone, P)
    const pat = ctx.createPattern(vt, 'repeat')
    pat.setTransform(new DOMMatrix().translate(-((dx0 * 0.85) % vt.width), -(dy0 % vt.height)))
    ctx.fillStyle = pat
    ctx.fillRect(x, y, w, h)
}

// #13378: point stars — round, size-varied, subtle tick-twinkle, with a faint
// halo on the brightest. The old axis-aligned grey squares read as render
// noise, not sky. Deterministic (seeded set + tick twinkle), never HERO cyan.
const pointStars = (ctx, c, tick, zone, count, topFrac) => {
    const sw = view.w + 40
    for (const b of bgSet(zone, 'star', count, 71)) {
        const sx = ((b.x - c.x * 0.06) % sw + sw) % sw - 20
        const sy = b.v * view.h * topFrac - c.y * 0.04
        const tw = 0.55 + 0.45 * Math.abs(Math.sin(tick * 0.03 + b.x))
        const r = 0.6 + b.w * 1.1
        const a = (0.3 + 0.6 * b.v) * tw
        ctx.fillStyle = `rgba(225,238,255,${a})`
        circle(ctx, sx, sy, r); ctx.fill()
        if (b.v > 0.72) {
            ctx.fillStyle = `rgba(200,220,255,${a * 0.16})`
            circle(ctx, sx, sy, r * 3.2); ctx.fill()
        }
    }
}

// #13378: sky depth — a low haze band pooled in the zone accent along the
// horizon, plus three soft smog ellipses drifting at different parallax
// speeds, so the gradient stops reading as one flat sheet. Painters only:
// none of this is seen by the sim's spatial contract.
const skyHaze = (ctx, c, P, tick, zone, hz, strength = 1) => {
    const glow = ctx.createLinearGradient(0, hz - 96, 0, hz)
    glow.addColorStop(0, P.glow + '0)')
    glow.addColorStop(1, P.glow + (0.13 * strength) + ')')
    ctx.fillStyle = glow
    ctx.fillRect(0, hz - 96, view.w, 96)
    bgSet(zone, 'smog', 3, 91).forEach((b, i) => {
        const par = 0.02 + i * 0.035
        const span = view.w + 360
        const cx = ((b.x - c.x * par) % span + span) % span - 180
        // bands ride ABOVE the tower tops (hz-70..hz-260): down at the skyline
        // they hide behind the mid layer and the open sky stays flat
        const cy = hz - 70 - b.v * 190 + Math.sin(tick * 0.004 + i * 2.1) * 3 - c.y * 0.02
        const w = 260 + b.w * 320, h = 20 + b.h * 22
        const a = (0.06 + 0.05 * b.h) * strength
        ctx.save()
        ctx.translate(cx, cy)
        ctx.scale(w / 2, h / 2)
        const sg = ctx.createRadialGradient(0, 0, 0, 0, 0, 1)
        sg.addColorStop(0, P.glow + a + ')')
        sg.addColorStop(1, P.glow + '0)')
        ctx.fillStyle = sg
        circle(ctx, 0, 0, 1); ctx.fill()
        ctx.restore()
    })
}

// zone-specific deep parallax: far -> mid -> near, each anchored to a horizon
// that drifts with the camera; animated bits (traffic, sparks, pulses) run off
// the sim tick so the attract demo stays deterministic
const paintBack = (ctx, c, P, tick, zone) => {
    const horizon = (f, base) => base - c.y * f * 0.45
    if (zone === 0) {
        // far: a low moon + a distant skyline with a horizon glow behind it
        const mx = view.w * 0.84 - c.x * 0.05, my = 44 - c.y * 0.03
        // wide atmospheric halo so the moon reads as the sky's one star-light
        const halo = ctx.createRadialGradient(mx, my, 10, mx, my, 46)
        halo.addColorStop(0, 'rgba(190,215,250,0.30)')
        halo.addColorStop(0.55, 'rgba(150,185,235,0.10)')
        halo.addColorStop(1, 'rgba(140,180,220,0)')
        ctx.fillStyle = halo; circle(ctx, mx, my, 46); ctx.fill()
        // cold rim-light: light from upper-left, shade from lower-right
        const mg = ctx.createRadialGradient(mx - 6, my - 6, 2, mx, my, 19)
        mg.addColorStop(0, 'rgba(244,250,255,1.0)')
        mg.addColorStop(0.55, 'rgba(205,226,250,0.85)')
        mg.addColorStop(0.85, 'rgba(150,178,214,0.55)')
        mg.addColorStop(1, 'rgba(110,140,180,0.25)')
        ctx.fillStyle = mg; circle(ctx, mx, my, 17); ctx.fill()
        // craters, shaded in, not printed on
        ctx.fillStyle = 'rgba(120,150,190,0.35)'
        circle(ctx, mx - 5, my - 4, 4.5); ctx.fill()
        ctx.fillStyle = 'rgba(120,150,190,0.28)'
        circle(ctx, mx + 6, my + 3, 3); ctx.fill()
        ctx.fillStyle = 'rgba(120,150,190,0.22)'
        circle(ctx, mx - 1, my + 6, 2); ctx.fill()
        // one thin rim, cold white, against the dark sky
        ctx.strokeStyle = 'rgba(225,240,255,0.45)'; ctx.lineWidth = 1
        circle(ctx, mx, my, 17); ctx.stroke()
        // #13378: city light-pool haze + parallax smog bands behind the
        // skyline, then the night sky as point stars (was: flat blue glow +
        // grey square stars)
        skyHaze(ctx, c, P, tick, zone, horizon(0.14, view.h * 0.8))
        pointStars(ctx, c, tick, zone, 110, 0.66)
        for (const [layer, count, seed, par, cw, ch, bw0, bh0] of [
            ['far', 26, 11, 0.14, 22, 90, 14, 30],
            ['mid', 14, 23, 0.30, 44, 150, 26, 60],
            ['near', 8, 37, 0.55, 80, 160, 60, 90],
        ]) {
            const set = bgSet(zone, layer, count, seed)
            set.forEach((b, i) => {
                const sx = b.x - c.x * par
                const bw = bw0 + b.w * cw, bh = bh0 + b.h * ch
                if (sx < -bw - 40 || sx > view.w + 40) return
                const top = horizon(par, view.h * (layer === 'far' ? 0.8 : layer === 'mid' ? 0.86 : 0.9)) - bh
                // one baked texture per tower instead of a flat fill + per-frame
                // window loop (ART bar 3: texture, not flat fills)
                ctx.drawImage(facade(zone, layer, i, Math.round(bw), Math.round(bh), P), Math.round(sx), Math.round(top))
                // tall near towers carry an antenna with a tick-blinking beacon —
                // deterministic (attract-safe), never the HERO cyan
                if (layer === 'near' && bh > 170) {
                    const ax = Math.round(sx + bw * 0.5)
                    ctx.fillStyle = '#101a2e'
                    ctx.fillRect(ax - 1, Math.round(top) - 20, 2, 20)
                    if ((tick + (b.x | 0)) % 90 < 45) {
                        ctx.fillStyle = P.accent
                        ctx.fillRect(ax - 2, Math.round(top) - 25, 5, 5)
                        ctx.fillStyle = 'rgba(61,255,162,0.22)'
                        ctx.fillRect(ax - 5, Math.round(top) - 28, 11, 11)
                    }
                }
            })
        }
        // sky traffic: bare streak lines read as render glitches floating in
        // the sky, so each gets a dark hull + a blinking nav light — the trail
        // is now the craft's exhaust, not a stray bar
        for (let i = 0; i < 5; i++) {
            const vx = ((tick * (0.9 + i * 0.23) + i * 340) % (view.w + 160)) - 80
            const vy = 26 + ((i * 53) % 90) - c.y * 0.5
            const col = i % 2 ? 'rgba(141,255,214,0.85)' : 'rgba(255,170,110,0.75)'
            ctx.strokeStyle = col
            ctx.lineWidth = 2
            ctx.beginPath(); ctx.moveTo(vx - 14, vy); ctx.lineTo(vx - 6, vy); ctx.stroke()
            ctx.strokeStyle = i % 2 ? 'rgba(141,255,214,0.30)' : 'rgba(255,170,110,0.25)'
            ctx.lineWidth = 1
            ctx.beginPath(); ctx.moveTo(vx - 22, vy); ctx.lineTo(vx - 14, vy); ctx.stroke()
            ctx.fillStyle = 'rgba(5,13,23,0.92)'
            ctx.fillRect(vx - 6, vy - 2, 12, 5)
            ctx.fillStyle = (tick + i * 37) % 70 < 35 ? col : 'rgba(120,140,160,0.35)'
            ctx.fillRect(vx + 4, vy - 1, 2, 2)
        }
    } else if (zone === 1) {
        // far: molten horizon band + smoke pillars
        const hg = ctx.createLinearGradient(0, horizon(0.14, view.h * 0.7), 0, view.h)
        hg.addColorStop(0, 'rgba(255,110,40,0.0)'); hg.addColorStop(1, 'rgba(255,90,30,0.35)')
        ctx.fillStyle = hg; ctx.fillRect(0, horizon(0.14, view.h * 0.7), view.w, view.h)
        // #13378: furnace light pooling UP into the smoke, plus drifting smog
        skyHaze(ctx, c, P, tick, zone, horizon(0.14, view.h * 0.78), 0.8)
        ctx.fillStyle = 'rgba(40,14,10,0.9)'
        for (const b of bgSet(zone, 'far', 10, 11)) {
            const sx = b.x - c.x * 0.14; if (sx < -60 || sx > view.w + 60) continue
            const h = 50 + b.h * 110
            ctx.fillRect(sx, horizon(0.14, view.h * 0.82) - h, 10 + b.w * 16, h)
            // slow smoke column
            ctx.globalAlpha = 0.18
            for (let k = 0; k < 4; k++) {
                const my = horizon(0.14, view.h * 0.82) - h - 8 - k * 14 - (tick * 0.3 + k * 5) % 12
                ctx.beginPath(); ctx.arc(sx + 8 + Math.sin(tick * 0.02 + k) * 3, my, 5 + k * 2, 0, Math.PI * 2); ctx.fill()
            }
            ctx.globalAlpha = 1
        }
        // #13378 gap 3: heat shimmer — columns of hot air rising off the
        // molten band, wavy and translucent. The same warm family as the
        // skyHaze, but air instead of light: they wobble on the tick and
        // drift upward, and never reach the deck, so they read as atmosphere.
        for (let i = 0; i < 7; i++) {
            const b = bgSet(zone, 'shim', 7, 71)[i]
            const bx = b.x - c.x * 0.14
            if (bx < -20 || bx > view.w + 20) continue
            const baseY = horizon(0.14, view.h * 0.8) - 2
            const hh = 40 + b.h * 46
            const wob = 1.2 + b.w * 1.6
            ctx.strokeStyle = 'rgba(255,160,80,' + (0.05 + 0.03 * Math.sin(tick * 0.03 + i * 1.9)) + ')'
            ctx.lineWidth = 4 + b.w * 5
            ctx.lineCap = 'round'
            ctx.beginPath()
            for (let yy = 0; yy <= hh; yy += 5) {
                const X = bx + Math.sin(yy * 0.11 + tick * 0.02 + i * 1.7) * (1 + yy * 0.055) * wob
                const Y = baseY - yy - (tick * 0.25 + i * 13) % 8
                if (yy === 0) ctx.moveTo(X, Y); else ctx.lineTo(X, Y)
            }
            ctx.stroke()
        }
        ctx.lineCap = 'butt'
        // mid: furnace blocks with pulsing molten mouths
        for (const b of bgSet(zone, 'mid', 9, 23)) {
            const sx = b.x - c.x * 0.3; if (sx < -90 || sx > view.w + 90) continue
            const w = 40 + b.w * 60, h = 50 + b.h * 110
            const top = horizon(0.3, view.h * 0.88) - h
            ctx.fillStyle = P.panel1; ctx.fillRect(sx, top, w, h)
            const pulse = 0.55 + 0.45 * Math.sin(tick * 0.05 + b.x)
            ctx.fillStyle = P.glow + (0.35 + 0.4 * pulse) + ')'
            ctx.fillRect(sx + w * 0.2, top + h * 0.55, w * 0.6, h * 0.35)
            ctx.fillStyle = 'rgba(255,220,160,' + (0.5 + 0.4 * pulse) + ')'
            ctx.fillRect(sx + w * 0.35, top + h * 0.68, w * 0.3, h * 0.16)
        }
        // near: girders + rising sparks
        for (const b of bgSet(zone, 'near', 7, 37)) {
            const sx = b.x - c.x * 0.55; if (sx < -100 || sx > view.w + 100) continue
            ctx.fillStyle = P.sky0; ctx.globalAlpha = 0.92
            ctx.fillRect(sx, horizon(0.55, view.h * 0.92) - 120 - b.h * 60, 8 + b.w * 14, 200)
            ctx.globalAlpha = 1
        }
        ctx.fillStyle = '#ffcf8a'
        for (let i = 0; i < 26; i++) {
            const sp = bgSet(zone, 'spark', 26, 53)[i]
            const rise = (tick * (0.5 + sp.v) + sp.x * 7) % 150
            const sx = sp.x - c.x * 0.5 - (rise * 0.3)
            if (sx < -20 || sx > view.w + 20) continue
            const sy = horizon(0.5, view.h * 0.95) - rise
            ctx.globalAlpha = 0.7 * (1 - rise / 150)
            ctx.fillRect(sx, sy, 1.5, 1.5)
        }
        ctx.globalAlpha = 1
    } else {
        // orbit: stars, a planet on the horizon, station struts, debris
        // #13378: point stars (was grey squares), faint station-light haze
        // pooled on the horizon behind the planet
        pointStars(ctx, c, tick, zone, 60, 0.7)
        const py = horizon(0.14, view.h * 1.02)
        skyHaze(ctx, c, P, tick, zone, py, 0.45)
        // #13378 gap 3: the planet wears a ring system read edge-on — the far
        // arc behind the planet (visible only past its silhouette), the near
        // arc crossing its face. A ringed giant is the orbit's own signature;
        // the megacity and the foundry never grow one.
        const pcx = view.w * 0.3 - c.x * 0.05, pcy = py - 120
        ctx.save()
        ctx.translate(pcx, pcy); ctx.rotate(-0.30)
        ctx.strokeStyle = 'rgba(150,180,235,0.32)'; ctx.lineWidth = 2.5
        ctx.beginPath(); ctx.ellipse(0, 0, 208, 36, 0, Math.PI, Math.PI * 2); ctx.stroke()
        ctx.strokeStyle = 'rgba(150,180,235,0.15)'; ctx.lineWidth = 5.5
        ctx.beginPath(); ctx.ellipse(0, 0, 180, 27, 0, Math.PI, Math.PI * 2); ctx.stroke()
        ctx.restore()
        const pg = ctx.createRadialGradient(pcx, pcy, 10, pcx, pcy, 130)
        pg.addColorStop(0, '#28407c'); pg.addColorStop(0.7, '#18254e'); pg.addColorStop(1, '#0a1028')
        ctx.fillStyle = pg
        circle(ctx, pcx, pcy, 130); ctx.fill()
        ctx.strokeStyle = 'rgba(140,180,255,0.5)'; ctx.lineWidth = 2
        ctx.beginPath(); ctx.arc(pcx, pcy, 132, Math.PI * 1.1, Math.PI * 1.9); ctx.stroke()
        // faint light-spill breathing past the rim, on the light side
        const spill = ctx.createRadialGradient(pcx, pcy, 120, pcx, pcy, 150)
        spill.addColorStop(0, 'rgba(120,155,230,0.28)')
        spill.addColorStop(1, 'rgba(120,155,230,0)')
        ctx.fillStyle = spill
        circle(ctx, pcx, pcy, 150); ctx.fill()
        // near-side ring arcs, over the planet's face
        ctx.save()
        ctx.translate(pcx, pcy); ctx.rotate(-0.30)
        ctx.strokeStyle = 'rgba(165,192,240,0.38)'; ctx.lineWidth = 2.5
        ctx.beginPath(); ctx.ellipse(0, 0, 208, 36, 0, 0, Math.PI); ctx.stroke()
        ctx.strokeStyle = 'rgba(165,192,240,0.17)'; ctx.lineWidth = 5.5
        ctx.beginPath(); ctx.ellipse(0, 0, 180, 27, 0, 0, Math.PI); ctx.stroke()
        ctx.restore()
        // #13378 gap 3: a slow satellite pass high in the sky — body, solar
        // wings, blink nav-light. Orbit-bound, so it ignores the ground
        // parallax and drifts on its own clock.
        const satX = ((tick * 0.32 + 480) % (view.w + 240)) - 120
        const satY = 50 - c.y * 0.06 + Math.sin(tick * 0.006) * 4
        ctx.save(); ctx.translate(satX, satY); ctx.rotate(0.45 + Math.sin(tick * 0.004) * 0.12)
        ctx.fillStyle = 'rgba(148,172,218,0.85)'; ctx.fillRect(-2.5, -2.5, 5, 5)
        ctx.fillStyle = 'rgba(66,96,158,0.9)'
        ctx.fillRect(-11.5, -1.5, 7.5, 3); ctx.fillRect(4, -1.5, 7.5, 3)
        ctx.strokeStyle = 'rgba(190,215,255,0.45)'; ctx.lineWidth = 0.75
        ctx.strokeRect(-11.5, -1.5, 7.5, 3); ctx.strokeRect(4, -1.5, 7.5, 3)
        ctx.restore()
        if ((tick + 40) % 140 < 70) {
            ctx.fillStyle = 'rgba(200,225,255,0.85)'; circle(ctx, satX, satY - 5, 1.1); ctx.fill()
            ctx.fillStyle = 'rgba(200,225,255,0.22)'; circle(ctx, satX, satY - 5, 4); ctx.fill()
        }
        // #13378 gap 3: mid layer rebuilt as station TRUSSES — lattice rails
        // and X-bracing, stroked not filled. The old slabs wore the megacity's
        // window-grid language; the orbit gets its own structural signature.
        for (const b of bgSet(zone, 'mid', 7, 23)) {
            const sx = b.x - c.x * 0.3; if (sx < -120 || sx > view.w + 120) continue
            const h = 70 + b.h * 150
            const top = horizon(0.3, view.h * 0.9) - h
            const w = 13 + b.w * 11
            ctx.strokeStyle = 'rgba(26,40,74,0.95)'; ctx.lineWidth = 3
            ctx.beginPath()
            ctx.moveTo(sx, top); ctx.lineTo(sx, top + h)
            ctx.moveTo(sx + w, top); ctx.lineTo(sx + w, top + h)
            ctx.stroke()
            ctx.strokeStyle = 'rgba(42,60,104,0.85)'; ctx.lineWidth = 1.25
            ctx.beginPath()
            const rungs = Math.max(3, Math.round(h / 24))
            for (let k = 0; k <= rungs; k++) {
                const ry = top + (h / rungs) * k
                ctx.moveTo(sx, ry); ctx.lineTo(sx + w, ry)
                if (k < rungs) {
                    const ny = top + (h / rungs) * (k + 1)
                    ctx.moveTo(sx, ry); ctx.lineTo(sx + w, ny)
                    ctx.moveTo(sx + w, ry); ctx.lineTo(sx, ny)
                }
            }
            ctx.stroke()
            // rim catch-light, then a tick-blinking station beacon in the
            // zone's cool white (never HERO cyan)
            ctx.fillStyle = 'rgba(190,215,255,0.30)'
            ctx.fillRect(sx - 1, top, 1.5, h)
            if (b.v > 0.5 && (tick + (b.x | 0)) % 130 < 55) {
                ctx.fillStyle = 'rgba(196,220,255,0.85)'
                circle(ctx, sx + w * 0.5, top - 3, 1.8); ctx.fill()
                ctx.fillStyle = 'rgba(196,220,255,0.20)'
                circle(ctx, sx + w * 0.5, top - 3, 5.5); ctx.fill()
            }
        }
        // near: debris — boxes AND torn panel shards, both tumbling
        for (let i = 0; i < 6; i++) {
            const b = bgSet(zone, 'near', 6, 37)[i]
            const sx = b.x - c.x * 0.55; if (sx < -30 || sx > view.w + 30) continue
            const sy = 60 + b.v * 140 - c.y * 0.5 + Math.sin(tick * 0.02 + i) * 6
            ctx.save(); ctx.translate(sx, sy); ctx.rotate(tick * 0.01 + i)
            if (b.w > 0.6) {
                ctx.fillStyle = 'rgba(36,52,90,0.9)'
                ctx.beginPath(); ctx.moveTo(-7, -2); ctx.lineTo(6, -3.5); ctx.lineTo(7, 1.5); ctx.lineTo(-5, 3); ctx.closePath(); ctx.fill()
                ctx.strokeStyle = 'rgba(150,185,240,0.45)'; ctx.lineWidth = 0.75; ctx.stroke()
            } else {
                ctx.fillStyle = 'rgba(30,45,80,0.9)'; ctx.fillRect(-5, -3, 10, 6)
                ctx.strokeStyle = 'rgba(140,180,255,0.5)'; ctx.lineWidth = 1; ctx.strokeRect(-5, -3, 10, 6)
            }
            ctx.restore()
        }
    }
}

let proven = null
const provenScript = () => {
    if (!proven) proven = planRun().script
    return proven
}

// per-zone vertical camera bounds so the loop apex and the spawn stay in frame
// (#12932: the bounds cache the STATIC ends; the view-dependent clamp rides
// the live view dims in cam(), so a portrait viewport clamps like landscape)
const CAM_Y = ZONES.map(z => {
    let top = Infinity, bot = -Infinity
    for (const s of z.segs) { top = Math.min(top, s[1], s[3]); bot = Math.max(bot, s[1], s[3]) }
    for (const L of (z.loops || [])) top = Math.min(top, L.cy - L.r)
    return { min: top - 60, bot: Math.max(bot, z.deathY) }
})
const CAM_X = ZONES.map(z => ({ min: z.segs[0][0] - 30, end: z.segs[z.segs.length - 1][2] + 30 }))

const MomentumGame = () => {
    const stageRef = useRef(null)
    const [screen, setScreen] = useState('attract')
    const [paused, setPaused] = useState(false)
    const [end, setEnd] = useState(null)
    const screenRef = useRef('attract')
    const [watching, setWatching] = useState(false) // #1637 WATCH: sim.js planRun() drives the sector
    const watchingRef = useRef(false)
    const pausedRef = useRef(false)
    const overAtRef = useRef(0)
    const setMode = useCallback((m) => { screenRef.current = m; setScreen(m) }, [])
    const hudRef = useRef({})
    const setHud = (k) => (el) => { hudRef.current[k] = el }
    const board = () => { try { return JSON.parse(localStorage.getItem('runner.board') || '[]') } catch { return [] } }

    useEffect(() => {
        const wrap = stageRef.current
        if (!wrap) return undefined
        const canvas = document.createElement('canvas')
        canvas.dataset.runnerStage = '1'
        canvas.width = view.w * 2; canvas.height = view.h * 2   // 2x: neon stays crisp full-screen
        canvas.className = 'block w-full h-full'
        canvas.style.touchAction = 'none'
        wrap.appendChild(canvas)
        const ctx = canvas.getContext('2d')
        ctx.imageSmoothingEnabled = true
        ctx.scale(2, 2)                                          // draw in the 480×270 sim space

        // cheap bloom: bright sources on a half-size plate, downscaled (blur),
        // composited back with 'lighter' — the neon halo
        const glowC = document.createElement('canvas'); glowC.width = view.w; glowC.height = view.h
        const gctx = glowC.getContext('2d')
        const smallC = document.createElement('canvas'); smallC.width = view.w / 4; smallC.height = view.h / 4
        const sctx = smallC.getContext('2d')
        sctx.imageSmoothingEnabled = true

        let gs = makeGame()
        let demoAt = 0, raf = 0, last = 0, acc = 0
        let toast = 0, toastMsg = '', shake = 0, dip = 0, wheelAng = 0
        let tallyAnim = null   // the goal count-up: { time, rings, t }
        let musicOn = false, musicZone = -1
        let contractSeed = 0
        let cprev = {}
        const keys = { left: false, right: false, down: false }
        // #10812 roll-teach state: T counts the chip down, Done gates it to one
        // cue per run, Zone/Drone pin the chip to the patrol that threatened.
        let rollCueT = 0, rollCueDone = false, rollCueZone = -1, rollCueDrone = -1
        let prevRolling = false, lastTellAt = -999 // #10828: roll-voice transition + proximity-tell cooldown
        let jumpEdge = false, jumpCut = false
        // #1637 WATCH — seat planRun() at the LIVE runner (the same clone-and-plan
        // PROGNOSIS runs). The sim is deterministic and runnercheck replays these
        // scripts tick for tick, so feeding the plan's inputs to the live body
        // reproduces the proven line. plan.ok=false → decline honestly, no blip.
        // #1828 waiting-seat: at phases where the immediate plan would die at an
        // absolute-tick drone patrol, sim.seatPlan proves "coast k ≤ 6 clean ticks,
        // THEN the win script" and returns a script carrying the wait — one Y press
        // seats at every phase instead of silently declining at a bad one.
        let watchPlan = null, watchI = 0
        const seatWatcher = () => {
            if (!gs || gs.end || screenRef.current !== 'play' || pausedRef.current) return false
            const seat = seatPlan(gs)
            if (!seat) return false
            watchPlan = [...Array(seat.wait).fill({}), ...seat.script]
            watchI = 0
            return true
        }
        const releaseWatch = () => { watchingRef.current = false; setWatching(false); watchPlan = null; playWatchStop() }
        const dbg = { kp: 0 }
        const evLog = []
        const hist = []
        const parts = []
        const trail = []
        // sash history (ART.md Rule 2): WORLD coords, newest last — see paint()
        const sashHist = []

        const cam = () => {
            const cx = CAM_X[gs.zone], cy = CAM_Y[gs.zone]
            const p = gs.p
            const lead = Math.min(30, ((Math.abs(p.s || p.vx || 0) / VMAX)) * 34)
            return {
                x: Math.max(cx.min, Math.min(cx.end - view.w, Math.round(p.x + lead - view.w * 0.34))),
                y: Math.max(cy.min, Math.min(cy.bot - view.h + 40, Math.round(p.y - view.h * 0.62))),
            }
        }
        const say = (m) => { toastMsg = m; toast = 90 }

        // the speed whoosh: ONE looping band-passed noise source whose gain and
        // centre frequency track velocity past the flat-run cap — the engine
        // note that tells you the slope is doing your work. Lazily built after
        // the AudioContext has been unlocked by the first real gesture.
        const whoosh = { src: null, gain: null, filter: null }
        const ensureWhoosh = () => {
            if (whoosh.src || !audioController.ctx || audioController.muted) return
            const actx = audioController.ctx, sr = actx.sampleRate
            const buf = actx.createBuffer(1, sr, sr)
            const d = buf.getChannelData(0)
            for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1
            const src = actx.createBufferSource(); src.buffer = buf; src.loop = true
            const filter = actx.createBiquadFilter(); filter.type = 'bandpass'; filter.frequency.value = 300; filter.Q.value = 0.7
            const gain = actx.createGain(); gain.gain.value = 0
            src.connect(filter); filter.connect(gain); gain.connect(actx.destination)
            src.start()
            whoosh.src = src; whoosh.gain = gain; whoosh.filter = filter
        }
        const setWhoosh = (k) => {
            if (!whoosh.gain) return
            const a = audioController.muted ? 0 : Math.max(0, Math.min(1, k))
            const t = audioController.ctx.currentTime
            whoosh.gain.gain.setTargetAtTime(a * 0.12, t, 0.08)
            whoosh.filter.frequency.setTargetAtTime(250 + a * 2600, t, 0.08)
        }

        const burst = (x, y, n, col) => {
            for (let i = 0; i < n; i++) {
                const a = Math.random() * Math.PI * 2, sp = 1 + Math.random() * 3
                parts.push({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 1, t: 0, col })
            }
        }

        // #934: the half-pipe ascent cue — the sink accumulates going down the
        // near wall and pays out as a rising pitch sweep up the far wall, keyed
        // to how deep the pipe actually dropped you. Fires once per climb.
        let pipeSink = 0, pipeFired = false
        const climbWatch = () => {
            const p = gs.p
            if (p.mode !== 'track') return
            const sgm = segAtRoute(ZONES[gs.zone], p.x, p.route)
            if (!sgm) return
            const th = segAngle(sgm)
            if (th > 0.3) {
                pipeSink = Math.min(320, pipeSink + Math.abs(p.s) * FIXED_DT * Math.sin(th))
                pipeFired = false
            } else if (th < -0.3) {
                if (!pipeFired && p.s > 150) {
                    pipeFired = true
                    audioController.playSweep(220, 220 + Math.min(760, 180 + pipeSink * 2.4), 0.34, 'triangle', 0.05)
                }
            } else { pipeSink = 0; pipeFired = false }
        }

        const handleEvents = (evts) => {
            for (const e of evts) evLog.push({ ...e, tick: gs.tick })
            if (evLog.length > 240) evLog.splice(0, evLog.length - 240)
            for (const e of evts) {
                if (e.type === 'ring') { audioController.playTone(1046 + Math.random() * 120, 0.06, 'square', 0.05); burst(e.x, gs.p.y - BODY_R, 3, '#ffd23f') }
                else if (e.type === 'jump') audioController.playSweep(360, 620, 0.12, 'square', 0.05)
                else if (e.type === 'land') {
                    audioController.playNoise(0.06, 0.04); burst(gs.p.x, gs.p.y, 4, '#cfe0b0')
                    // #934: landing ON a spring-high deck is the sector's reward
                    // moment — dust + sparks, camera dip, and a dedicated two-note
                    // ding the ordinary ground landing never plays.
                    const zc = ZONES[gs.zone]
                    for (const d of (zc.springHighs || [])) {
                        if (e.x >= d.px0 - 8 && e.x <= d.px0 + d.plat && Math.abs(gs.p.y - d.py) < 24) {
                            dip = 5
                            burst(gs.p.x, gs.p.y, 14, '#ffffff')
                            burst(gs.p.x, gs.p.y + 2, 10, '#ffd23f')
                            audioController.playTone(784, 0.09, 'square', 0.06)
                            audioController.playTone(1176, 0.16, 'square', 0.05)
                            say('DECK LANDED')
                            break
                        }
                    }
                }
                else if (e.type === 'spring') { audioController.playSweep(300, 1100, 0.24, 'sawtooth', 0.08); burst(e.x, gs.p.y, 8, '#ff9f43') }
                else if (e.type === 'loop') { audioController.playSweep(400, 1400, 0.5, 'square', 0.08); say('LOOP! +500') }
                else if (e.type === 'hit') { audioController.playNoise(0.16, 0.09); audioController.playSweep(240, 90, 0.2, 'sawtooth', 0.07); shake = 8; burst(gs.p.x, gs.p.y - BODY_R, 10, '#ff5a5a') }
                else if (e.type === 'drone') { audioController.playNoise(0.12, 0.08); audioController.playSweep(900, 200, 0.18, 'square', 0.06); burst(e.x, e.y, 12, '#7df9ff'); say('DRONE DOWN +200'); rollCueT = 0 } // #10812 the kill answers the cue — the chip dies with the drone
                else if (e.type === 'crash') { audioController.playNoise(0.2, 0.1); shake = 10; say('TOO SLOW!') }
                else if (e.type === 'wall') { audioController.playNoise(0.14, 0.08); audioController.playSweep(200, 70, 0.25, 'sawtooth', 0.07); shake = 6; burst(e.x, gs.p.y - BODY_R, 8, '#8fa3b8') }
                else if (e.type === 'save') { audioController.playTone(880, 0.12, 'sine', 0.06); audioController.playTone(1320, 0.18, 'sine', 0.05); say('CHECKPOINT') }
                else if (e.type === 'die') audioController.playDeath()
                else if (e.type === 'respawn') { audioController.playSweep(220, 700, 0.4, 'triangle', 0.07); audioController.startMusic(RUNNER_BEDS[gs.zone]); say('BACK TO CHECKPOINT'); rollCueDone = false; rollCueT = 0 } // #10812 a death re-arms the teach
                else if (e.type === 'tally') { tallyAnim = { time: e.time, rings: e.rings, t: 0 }; say(`SECTOR CLEAR +${e.time + e.rings}`); burst(gs.p.x, gs.p.y - BODY_R, 12, '#ffd23f') }
                else if (e.type === 'goal') { audioController.playSweep(660, 1760, 0.5, 'square', 0.09) }
            }
        }

        const finish = () => {
            watchingRef.current = false; setWatching(false); watchPlan = null // #1637 the run ends in your hands
            const sc = gs.score
            audioController.playFanfare()
            setEnd({ score: sc, deaths: gs.deaths, secs: Math.round(gs.tick / 60) })
            if (sc > 0) localStorage.setItem('runner.board', JSON.stringify([...board(), { score: sc, deaths: gs.deaths, secs: Math.round(gs.tick / 60), date: new Date().toISOString().slice(2, 10) }].sort((a, b) => b.score - a.score).slice(0, 8)))
            overAtRef.current = performance.now()
            setMode('over')
        }

        const doSim = () => {
            const sc = screenRef.current
            if (sc === 'attract') {
                const script = provenScript()
                if (demoAt >= script.length) {
                    if (demoAt >= script.length + 130) { gs = makeGame(); demoAt = 0; evLog.length = 0 }
                    demoAt++
                    if (!gs.end) { step(gs, {}); maybeEnterLoop(gs) }
                    return
                }
                const inp = script[demoAt++]
                step(gs, inp); maybeEnterLoop(gs)
                handleEvents(gs.ev)
                if (gs.end === 'win') { demoAt = script.length; gs = makeGame() }
                return
            }
            if (sc !== 'play') return
            const before = gs.ev.length
            const inp = watchingRef.current && watchPlan
                ? (watchI < watchPlan.length ? watchPlan[watchI++] : { right: true }) // #1637 the proven line, tick for tick
                : { right: keys.right, left: keys.left, jumpEdge, jumpCut, down: keys.down }
            step(gs, inp)
            maybeEnterLoop(gs)
            handleEvents(gs.ev.slice(before))
            // #10828 roll voice: the ball's two ends get a synth stamp — a rising
            // sweep as it tucks under, a falling one as it pops back up. The sim
            // has no roll event, so the frame loop watches the transition. The
            // autopilot never rolls, so CHAIN never hears a word of this.
            const rollingNow = !!gs.p.rolling
            if (rollingNow !== prevRolling && !gs.end) {
                if (rollingNow) audioController.playSweep(180, 520, 0.1, 'square', 0.045)
                else audioController.playSweep(520, 200, 0.12, 'triangle', 0.04)
            }
            prevRolling = rollingNow
            // #10828 pre-contact tell: one warning chirp per approach — the
            // nearest live drone inside 240px, on a 90-tick cooldown. Ambient,
            // not a teaching chip: #10812's cue stays the only instruction.
            if (!gs.end && gs.p.mode === 'track' && gs.tick - lastTellAt > 90) {
                const dz2 = ZONES[gs.zone].drones || []
                let near = false
                for (let i = 0; i < dz2.length; i++) {
                    if (gs.droneDown.has(gs.zone * 100 + i)) continue
                    const dp = dronePos(gs, i)
                    if (Math.hypot(dp.x - gs.p.x, dp.y - (gs.p.y - BODY_R)) < 240) { near = true; break }
                }
                if (near) { lastTellAt = gs.tick; audioController.playTone(1568, 0.045, 'square', 0.03) }
            }
            // #10812 roll-teach: the ball was always in the sim (down while
            // moving) but no input path ever carried it and nothing in-run
            // showed the verb. The first patrol of a run is the moment it
            // matters — one cue per run, re-armed by a death (a death teaches
            // nothing you did not act on), answered by the kill itself.
            if (!watchingRef.current && !rollCueDone && !gs.end && gs.p.mode === 'track' && !gs.p.rolling) {
                const dz = ZONES[gs.zone].drones || []
                for (let i = 0; i < dz.length; i++) {
                    if (dz[i].kind !== 'patrol' || gs.droneDown.has(gs.zone * 100 + i)) continue
                    const ahead = dronePos(gs, i).x - gs.p.x
                    if (ahead > 30 && ahead < ROLL_CUE_AHEAD) {
                        rollCueDone = true; rollCueT = ROLL_CUE_TICKS
                        rollCueZone = gs.zone; rollCueDrone = i
                        say('ROLL (↓) — DRONE DOWN')
                        break
                    }
                }
            }
            if (rollCueT > 0) rollCueT--
            climbWatch()
            jumpEdge = false; jumpCut = false
            hist.push([gs.tick, Math.round(gs.p.x), Math.round(gs.p.y), gs.p.mode, Math.round(gs.p.s), gs.rings, gs.deaths, gs.end ? 1 : 0])
            if (hist.length > 160) hist.shift()
            if (gs.end === 'win') finish()
        }

        // ---------------- painter ----------------
        let zoneCard = 0
        let lastZoneSeen = gs.zone
        const ZONE_TAG = ['SECTOR 01 // NEON MEGACITY', 'SECTOR 02 // MOLTEN FOUNDRY', 'SECTOR 03 // ORBITAL RING']
        const HERO_DARK = '#14586e', HERO_EDGE = 'rgba(102,246,255,0.55)'

        // Invuln blink: while invulnerable (spawn/hit protection, sim.js) the
        // hero is hidden 3 of every 6 ticks. ONE source of truth — the painter
        // skips the body on these ticks and the probe reports `blink`, so the
        // paint-check knows when "not painted" is by design (#7295).
        const blinkHidden = () => gs.p.invuln > 0 && gs.tick % 6 < 3

        const drawHero = (px, py) => {
            const p = gs.p
            ctx.save()
            ctx.translate(px, py)
            // tilts with the slope, rotates with the loop, noses with the air
            let rot
            if (p.mode === 'loop') rot = -p.phi
            else if (p.mode === 'air') rot = Math.max(-0.5, Math.min(0.5, p.vy * 0.0005))
            else rot = p.lastTheta || 0
            ctx.rotate(rot)
            if (blinkHidden()) { ctx.restore(); return }
            const ph = wheelAng
            // backlight: a dark halo behind the body so the silhouette reads over
            // ANY surface — dark sky, lit slabs or the deck's own glow
            const bh = ctx.createRadialGradient(0, -2, 3, 0, -2, 15)
            bh.addColorStop(0, 'rgba(3,8,16,0.55)')
            bh.addColorStop(1, 'rgba(3,8,16,0)')
            ctx.fillStyle = bh; circle(ctx, 0, -2, 15); ctx.fill()
            // local under-glow: keeps the neon halo but leaves the core's colour
            // exact, so the paint-check can prove the body is really here
            const hg = ctx.createRadialGradient(0, 0, 2, 0, 0, 10)
            hg.addColorStop(0, 'rgba(102,246,255,0.30)')
            hg.addColorStop(1, 'rgba(102,246,255,0)')
            ctx.fillStyle = hg; circle(ctx, 0, 0, 10); ctx.fill()
            // readability palette (art pass): the night scene is near-black, so
            // a dark-teal body vanishes into it. Two-tone armor — mid-cyan plates
            // over dark joints, every limb ringed by a hard dark outline — keeps
            // the silhouette legible on ANY surface while HERO stays the paint
            // check's unique core colour.
            const OUT = 'rgba(2,9,16,0.92)', PLATE = '#2fb9d8', JOINT = '#0d3a4e'
            const cap = (x1, y1, x2, y2, w, col) => {
                capsule(ctx, x1, y1, x2, y2, w + 2.4, OUT)
                capsule(ctx, x1, y1, x2, y2, w, col)
            }
            if (p.mode === 'air' || p.rolling) {
                // curled into a glowing ball — dark ring first so the spin
                // reads against the deck glow, then rotating spokes + glint
                circle(ctx, 0, 0, BODY_R + 1.6); ctx.fillStyle = OUT; ctx.fill()
                ctx.fillStyle = HERO_DARK; circle(ctx, 0, 0, BODY_R); ctx.fill()
                ctx.strokeStyle = HERO_EDGE; ctx.lineWidth = 2; circle(ctx, 0, 0, BODY_R + 0.6); ctx.stroke()
                ctx.strokeStyle = HERO; ctx.lineWidth = 2
                for (let i = 0; i < 3; i++) {
                    const a = ph * 1.6 + i * (Math.PI * 2 / 3)
                    ctx.beginPath(); ctx.arc(0, 0, 6.5, a, a + 1.2); ctx.stroke()
                }
                ctx.fillStyle = '#eaffff'
                circle(ctx, Math.cos(ph * 1.6) * 6.5, Math.sin(ph * 1.6) * 6.5, 1.3); ctx.fill()
                ctx.fillStyle = HERO
                ctx.beginPath(); ctx.ellipse(2.6, -1.6, 3.2, 2, 0, 0, Math.PI * 2); ctx.fill()
                ctx.fillStyle = '#eaffff'; circle(ctx, 0, 0, 2.4); ctx.fill()
            } else {
                const spd = Math.abs(p.s || 0)
                const lean = 0.26 + (spd > RUN_TOP ? 0.24 : 0)   // full-sprint lean
                ctx.rotate(lean)
                const swA = Math.sin(ph), swB = Math.sin(ph + Math.PI)
                const liftA = Math.max(0, Math.cos(ph)) * 4, liftB = Math.max(0, Math.cos(ph + Math.PI)) * 4
                const hipX = -0.5, hipY = 4
                // contact shadow: anchors the figure to the deck so it stops
                // reading as a floating smudge at speed. Wider + darker than
                // the first art pass: at sprint zoom the old 0.45/7.5x2.1
                // ellipse vanished into the deck's own dark band.
                ctx.fillStyle = 'rgba(1,6,12,0.6)'
                ctx.beginPath(); ctx.ellipse(0.5, 10.7, 8.4, 2.3, 0, 0, Math.PI * 2); ctx.fill()
                const leg = (fx, fy, col, shoe) => {
                    const kx = (hipX + fx) / 2 + 1.6, ky = (hipY + fy) / 2 - 0.5
                    cap(hipX, hipY, kx, ky, 2.6, col)
                    cap(kx, ky, fx, fy, 2.2, col)
                    cap(fx, fy, fx + 2.2, fy, 1.8, shoe)
                }
                leg(hipX + swB * 6.2, 9 - liftB, JOINT, 'rgba(102,246,255,0.55)')      // back leg
                // Rim light (critique #3 of #7277): at sprint zoom the dark-teal
                // figure melts into the deck's own dark band. A cold crescent on
                // the rear/upper edge — an offset capsule peeking out from behind
                // the dark outline ring — restores the silhouette. Drawn before
                // the plate fill, so the chest core keeps its unique HERO colour
                // and runnerplay's paint-check still proves the body is here.
                capsule(ctx, hipX - 1.1, hipY - 0.6, 0.4, -5.6, 7.6, 'rgba(214,255,255,0.85)')
                cap(hipX, hipY, 1.5, -5, 4.6, PLATE)                                   // torso plate
                capsule(ctx, hipX - 1, hipY - 0.5, 0.5, -4.5, 1.2, HERO_EDGE)          // chest seam light
                leg(hipX + swA * 6.2, 9 - liftA, JOINT, HERO)                          // front leg
                cap(1, -4.5, 1 + swB * 4.4, -2.2, 2, JOINT)                            // back arm
                cap(1, -4.5, 1 + swA * 4.4, -2.2, 2, PLATE)                            // front arm
                ctx.fillStyle = 'rgba(214,255,255,0.85)'; circle(ctx, 2.5, -8.3, 4.0); ctx.fill()   // head rim
                circle(ctx, 3.4, -7.6, 3.6); ctx.fillStyle = OUT; ctx.fill()           // head
                ctx.fillStyle = JOINT; circle(ctx, 3.4, -7.6, 2.8); ctx.fill()
                ctx.fillStyle = PLATE                                                  // visor, wider
                ctx.beginPath(); ctx.ellipse(4.4, -7.6, 2.4, 1.5, 0, 0, Math.PI * 2); ctx.fill()
                ctx.fillStyle = '#eaffff'; circle(ctx, 5.0, -7.9, 0.6); ctx.fill()
                ctx.fillStyle = HERO; circle(ctx, 0.8, -0.5, 3.2); ctx.fill()          // chest core
                ctx.fillStyle = '#eaffff'; circle(ctx, 0.8, -0.5, 1.2); ctx.fill()
                if (spd > RUN_TOP) {                                                       // sprint thruster
                    const fl = 5 + Math.sin(gs.tick * 0.6) * 2 + Math.min(4, (spd - RUN_TOP) * 0.01)
                    ctx.fillStyle = 'rgba(255,150,70,0.75)'
                    ctx.beginPath(); ctx.moveTo(-3.4, -2.4); ctx.lineTo(-3.4 - fl, -0.5); ctx.lineTo(-3.4, 1.4); ctx.closePath(); ctx.fill()
                    ctx.fillStyle = 'rgba(255,235,200,0.9)'
                    ctx.beginPath(); ctx.moveTo(-3.4, -1.4); ctx.lineTo(-3.4 - fl * 0.55, -0.5); ctx.lineTo(-3.4, 0.6); ctx.closePath(); ctx.fill()
                }
            }
            ctx.restore()
        }

        const paint = () => {
            const c = cam()
            const P = PALETTE[gs.zone]
            const z = ZONES[gs.zone]
            const p = gs.p
            const tick = gs.tick
            const sx = shake > 0 ? (Math.random() - 0.5) * shake : 0
            const sy = shake > 0 ? (Math.random() - 0.5) * shake : 0
            if (shake > 0) shake *= 0.85
            if (dip > 0.3) dip *= 0.8; else dip = 0
            const dx0 = c.x + sx, dy0 = c.y + sy + Math.round(dip)

            const g = ctx.createLinearGradient(0, 0, 0, view.h)
            g.addColorStop(0, P.sky0); g.addColorStop(1, P.sky1)
            ctx.fillStyle = g; ctx.fillRect(0, 0, view.w, view.h)
            paintBack(ctx, c, P, tick, gs.zone)

            // ---- track as tech: metal panels, seams, glowing edge strip ----
            const bot = z.deathY - dy0
            for (const s of z.segs) {
                const [x1, y1, x2, y2] = s
                const px1 = x1 - dx0, px2 = x2 - dx0, py1 = y1 - dy0, py2 = y2 - dy0
                if (px2 < -30 || px1 > view.w + 30) continue
                const botCl = Math.min(view.h + 40, bot)
                ctx.beginPath()
                ctx.moveTo(px1, py1); ctx.lineTo(px2, py2); ctx.lineTo(px2, botCl); ctx.lineTo(px1, botCl); ctx.closePath()
                const panel = ctx.createLinearGradient(0, Math.min(py1, py2), 0, botCl)
                panel.addColorStop(0, P.panel0); panel.addColorStop(1, P.panel1)
                ctx.fillStyle = panel; ctx.fill()
                // ART bar 3 on the ridden surface: the baked deck strip, clipped
                // to this segment's body and drawn slope-aligned, so plate rows
                // and grain follow the slope instead of sitting screen-flat.
                // Decor under the deck line only — the sim's spatial contract
                // and the paint-follows-physics check see none of it.
                const tex = deckTex(gs.zone, P)
                ctx.save()
                ctx.beginPath()
                ctx.moveTo(px1, py1); ctx.lineTo(px2, py2); ctx.lineTo(px2, botCl); ctx.lineTo(px1, botCl)
                ctx.closePath(); ctx.clip()
                // #6576: the void under the deck gets the baked mid-distance
                // backdrop instead of the flat panel gradient; the deck strip
                // draws over the top of it, the haze/rails/truss over that
                fillVoid(ctx, gs.zone, P, dx0, dy0, px1, Math.min(py1, py2), px2 - px1, botCl - Math.min(py1, py2))
                ctx.translate(px1, py1)
                ctx.rotate(Math.atan2(y2 - y1, x2 - x1))
                const lenD = Math.hypot(x2 - x1, y2 - y1)
                for (let ox = 0; ox < lenD; ox += tex.width) ctx.drawImage(tex, ox, 2)
                ctx.restore()
                const yAt = (wx) => y1 + (wx - x1) * (y2 - y1) / (x2 - x1)
                ctx.strokeStyle = P.seam; ctx.lineWidth = 1
                for (let wx = Math.ceil(x1 / 28) * 28; wx < x2; wx += 28) {
                    const wxs = wx - dx0, wys = yAt(wx) - dy0
                    ctx.beginPath(); ctx.moveTo(wxs, wys + 2); ctx.lineTo(wxs, Math.min(botCl, wys + 26)); ctx.stroke()
                    ctx.fillStyle = 'rgba(255,255,255,0.16)'
                    ctx.fillRect(wxs - 0.5, wys + 4, 1.5, 1.5)
                }
                ctx.strokeStyle = P.glow + '0.28)'; ctx.lineWidth = 5
                ctx.beginPath(); ctx.moveTo(px1, py1); ctx.lineTo(px2, py2); ctx.stroke()
                ctx.strokeStyle = P.accent; ctx.lineWidth = 2
                ctx.beginPath(); ctx.moveTo(px1, py1); ctx.lineTo(px2, py2); ctx.stroke()
                ctx.strokeStyle = P.glow + '0.18)'; ctx.lineWidth = 1
                ctx.beginPath(); ctx.moveTo(px1, py1 + 9); ctx.lineTo(px2, py2 + 9); ctx.stroke()
                // ---- #4171 substructure depth: the void under the deck moves ----
                // Two dashed energy rails + deeper pylons below the seams; the dash
                // phase walks with the tick (deeper rail drifts slower), so the
                // struts sell speed even when the camera barely crawls. Pure decor
                // below the deck line — the sim's spatial contract sees none of it.
                // #10947: the band's foot — the deck tile draws at +2 with H=56,
                // so the slab ends 58 px under the surface line. Every depth cue
                // (haze, rails, truss) restarts BELOW the foot, inside the
                // ground's own contact shadow: the void reads behind the track,
                // never across it, and the plate band owns its value.
                const footY = Math.max(py1, py2) + 58
                // the band's contact shadow: darkest right under the foot,
                // fading down into the haze — the slab casts onto the void
                const sh = ctx.createLinearGradient(0, footY, 0, footY + 16)
                sh.addColorStop(0, 'rgba(0,0,0,0.50)')
                sh.addColorStop(1, 'rgba(0,0,0,0)')
                ctx.fillStyle = sh
                ctx.fillRect(px1, footY, px2 - px1, 16)
                const depth = botCl - Math.max(py1, py2)
                if (depth > 110) {
                    // a soft neon haze fading down from below the foot, so the
                    // void reads as a place, not a flat gap
                    const hazeTop = footY
                    const haze = ctx.createLinearGradient(0, hazeTop, 0, botCl)
                    haze.addColorStop(0, 'rgba(0,0,0,0)')
                    haze.addColorStop(1, P.glow + '0.18)')
                    ctx.fillStyle = haze
                    ctx.fillRect(px1, hazeTop, px2 - px1, depth)
                    // the deep falls away into dark: the void gains a floor, and
                    // the deck's neon edge owns the frame by contrast
                    const deep = ctx.createLinearGradient(0, hazeTop + depth * 0.45, 0, botCl)
                    deep.addColorStop(0, 'rgba(0,0,0,0)')
                    deep.addColorStop(1, 'rgba(0,0,0,0.38)')
                    ctx.fillStyle = deep
                    ctx.fillRect(px1, hazeTop + depth * 0.45, px2 - px1, depth * 0.55)
                    const rail = (y0, lw, col, off, pat) => {
                        ctx.setLineDash([pat, pat * 1.6])
                        ctx.lineDashOffset = off
                        ctx.strokeStyle = col; ctx.lineWidth = lw
                        ctx.beginPath(); ctx.moveTo(px1, py1 + y0); ctx.lineTo(px2, py2 + y0); ctx.stroke()
                    }
                    // three conduit rows, each drifting slower than the one above:
                    // the phase ladder reads as parallax, so the substructure has
                    // depth instead of a flat slab of tick marks
                    rail(74, 2, P.glow + '0.42)', -(tick * 1.7) % 42, 16)
                    rail(96, 1.5, 'rgba(150,165,195,0.30)', -(tick * 0.9) % 42, 16)
                    if (depth > 154) rail(118, 3, P.glow + '0.10)', -(tick * 0.5) % 48, 18)
                    ctx.setLineDash([])
                    // pylons become a truss: lit caps + alternating cross-braces,
                    // so the void reads as engineered depth under the deck
                    ctx.strokeStyle = 'rgba(150,180,220,0.26)'; ctx.lineWidth = 1.5
                    let pi = 0
                    for (let wx = Math.ceil(x1 / 56) * 56; wx < x2; wx += 56, pi++) {
                        // #10947: pylons hang from the foot (58) + 8, not from the
                        // plate band — the truss is void structure, not deck
                        const px = wx - dx0, ptop = yAt(wx) - dy0 + 66
                        ctx.beginPath(); ctx.moveTo(px, ptop); ctx.lineTo(px, ptop + 54); ctx.stroke()
                        if (wx + 56 <= x2 + 8) {
                            ctx.beginPath()
                            if (pi % 2 === 0) { ctx.moveTo(px, ptop + 6); ctx.lineTo(px + 56, ptop + 48) }
                            else { ctx.moveTo(px, ptop + 48); ctx.lineTo(px + 56, ptop + 6) }
                            ctx.stroke()
                        }
                        ctx.fillStyle = P.glow + '0.5)'
                        ctx.fillRect(px - 1, ptop - 1, 2, 2)
                    }
                }
                // #934: steep faces read as PIPE WALLS — a dark inner face with a
                // neon far-rim, so half-pipes/valleys look like volume, not a line.
                // Ribs alternate by bend direction: dips glow, crests catch a cold
                // highlight — cascades read as bends, zone to zone.
                const thS = Math.atan2(y2 - y1, x2 - x1)
                const steep = Math.abs(thS)
                if (steep > 0.18) {
                    const k = Math.min(1, (steep - 0.18) / 0.5)
                    const off = 10 + 24 * k
                    const wg = ctx.createLinearGradient(0, Math.min(py1, py2), 0, Math.min(py1, py2) + off)
                    wg.addColorStop(0, P.glow + (0.10 + 0.14 * k).toFixed(3) + ')')
                    wg.addColorStop(1, 'rgba(0,0,0,0.32)')
                    ctx.fillStyle = wg
                    ctx.beginPath(); ctx.moveTo(px1, py1); ctx.lineTo(px2, py2)
                    ctx.lineTo(px2, py2 + off); ctx.lineTo(px1, py1 + off); ctx.closePath(); ctx.fill()
                    ctx.strokeStyle = P.glow + (0.18 + 0.30 * k).toFixed(3) + ')'; ctx.lineWidth = 2
                    ctx.beginPath(); ctx.moveTo(px1, py1 + off); ctx.lineTo(px2, py2 + off); ctx.stroke()
                    ctx.strokeStyle = thS > 0 ? P.glow + '0.12)' : 'rgba(255,255,255,0.16)'; ctx.lineWidth = 1
                    ctx.beginPath(); ctx.moveTo(px1, py1 + off * 0.55); ctx.lineTo(px2, py2 + off * 0.55); ctx.stroke()
                }
            }

            // ---- pit voids (#5644): the gaps between segs get the SAME
            // substructure language as the deck undersides — haze fade, deep
            // fade, two walking conduit rails and cold lip caps — so a fall
            // reads as a shaft with depth instead of a flat slab of sky.
            // Pure decor between seg spans; the sim's spatial contract sees none.
            for (let i = 0; i < z.segs.length - 1; i++) {
                const a = z.segs[i], b = z.segs[i + 1]
                const gl = a[2] - dx0, gr = b[0] - dx0
                if (gr - gl < 10 || gr < -30 || gl > view.w + 30) continue
                const lipL = a[3] - dy0, lipR = b[1] - dy0
                const top = Math.min(lipL, lipR)
                const botCl = Math.min(view.h + 40, bot)
                if (botCl <= top) continue
                const depth = botCl - top
                // #6576: same baked backdrop as the deck undersides — the shaft
                // gets a far wall instead of a slab of sky
                fillVoid(ctx, gs.zone, P, dx0, dy0, gl, top, gr - gl, depth)
                const haze = ctx.createLinearGradient(0, top, 0, botCl)
                haze.addColorStop(0, 'rgba(0,0,0,0)')
                haze.addColorStop(1, P.glow + '0.18)')
                ctx.fillStyle = haze
                ctx.fillRect(gl, top, gr - gl, depth)
                const deep = ctx.createLinearGradient(0, top + depth * 0.4, 0, botCl)
                deep.addColorStop(0, 'rgba(0,0,0,0)')
                deep.addColorStop(1, 'rgba(0,0,0,0.52)')
                ctx.fillStyle = deep
                ctx.fillRect(gl, top + depth * 0.4, gr - gl, depth * 0.6)
                // conduit rails on the same phase ladder as the deck undersides,
                // so the void keeps moving with the world's speed language
                ctx.setLineDash([16, 25.6])
                ctx.lineDashOffset = -(tick * 1.7) % 42
                ctx.strokeStyle = P.glow + '0.30)'; ctx.lineWidth = 2
                ctx.beginPath(); ctx.moveTo(gl, top + 40); ctx.lineTo(gr, top + 40); ctx.stroke()
                ctx.lineDashOffset = -(tick * 0.9) % 42
                ctx.strokeStyle = 'rgba(150,165,195,0.22)'; ctx.lineWidth = 1.5
                ctx.beginPath(); ctx.moveTo(gl, top + 62); ctx.lineTo(gr, top + 62); ctx.stroke()
                ctx.setLineDash([])
                // cold caps where the deck ends over the void: the track visibly
                // stops, the shaft visibly begins
                ctx.strokeStyle = P.glow + '0.5)'; ctx.lineWidth = 2
                ctx.beginPath(); ctx.moveTo(gl, lipL); ctx.lineTo(gl, lipL - 14); ctx.stroke()
                ctx.beginPath(); ctx.moveTo(gr, lipR); ctx.lineTo(gr, lipR - 14); ctx.stroke()
            }

            // #8450: the abyss below the kill plane. Segments and pit shafts clip
            // at deathY, so when the camera clamps low the band under that line
            // was bare sky — a flat slab where the world's true floor should read
            // as depth. One full-width continuation of the same baked void backdrop
            // (world-locked, so it seams with every void column above it) plus the
            // shafts' deep fade. Pure decor: the sim's spatial contract sees none.
            const voidTop = z.deathY - dy0
            if (voidTop < view.h) {
                const voidDepth = view.h - voidTop
                fillVoid(ctx, gs.zone, P, dx0, dy0, 0, voidTop, view.w, voidDepth)
                const vdeep = ctx.createLinearGradient(0, voidTop + voidDepth * 0.4, 0, view.h)
                vdeep.addColorStop(0, 'rgba(0,0,0,0)')
                vdeep.addColorStop(1, 'rgba(0,0,0,0.52)')
                ctx.fillStyle = vdeep
                ctx.fillRect(0, voidTop + voidDepth * 0.4, view.w, voidDepth * 0.6)
            }

            // #6576: screen-anchored floor fog. The old falloff was anchored to
            // deathY, far below the view, so the frame's bottom never darkened
            // and the void read as a flat slab. This always shows: the void gains
            // a floor, and the deck's neon edge owns the frame by contrast.
            const fog = ctx.createLinearGradient(0, view.h - 110, 0, view.h)
            fog.addColorStop(0, 'rgba(2,5,10,0)')
            fog.addColorStop(1, 'rgba(2,5,10,0.40)')
            ctx.fillStyle = fog; ctx.fillRect(0, view.h - 110, view.w, 110)

            // ---- the high deck (two-route fork): a suspended plate over the
            // low line — the fast lane you only reach with speed ----
            for (const s of (z.routes ? z.routes.high : [])) {
                const [x1, y1, x2, y2] = s
                const px1 = x1 - dx0, px2 = x2 - dx0, py1 = y1 - dy0, py2 = y2 - dy0
                if (px2 < -30 || px1 > view.w + 30) continue
                ctx.beginPath()
                ctx.moveTo(px1, py1); ctx.lineTo(px2, py2); ctx.lineTo(px2, py2 + 9); ctx.lineTo(px1, py1 + 9); ctx.closePath()
                ctx.fillStyle = P.panel1; ctx.fill()
                ctx.strokeStyle = P.glow + '0.20)'; ctx.lineWidth = 4
                ctx.beginPath(); ctx.moveTo(px1, py1); ctx.lineTo(px2, py2); ctx.stroke()
                ctx.strokeStyle = P.accent; ctx.lineWidth = 1.8
                ctx.beginPath(); ctx.moveTo(px1, py1); ctx.lineTo(px2, py2); ctx.stroke()
                ctx.strokeStyle = P.seam; ctx.lineWidth = 1
                for (let wx = Math.ceil(x1 / 56) * 56; wx <= x2; wx += 56) {
                    const wy = y1 + (wx - x1) * (y2 - y1) / (x2 - x1)
                    const gy2 = groundY(z, wx, 'low'); if (gy2 === null) continue
                    ctx.strokeStyle = 'rgba(140,150,180,0.45)'
                    ctx.beginPath(); ctx.moveTo(wx - dx0, wy - dy0 + 9); ctx.lineTo(wx - dx0, gy2 - dy0); ctx.stroke()
                }
            }

            // ---- the loops: a glowing tube each, with energy pulses ----
            const loops = z.loops || []
            let frontLoop = null
            let loopFrontArc = null
            for (const L of loops) {
                const lx = L.cx - dx0, ly = L.cy - dy0
                ctx.strokeStyle = P.panel0; ctx.lineWidth = 13
                circle(ctx, lx, ly, L.r); ctx.stroke()
                ctx.strokeStyle = 'rgba(255,255,255,0.07)'; ctx.lineWidth = 9
                circle(ctx, lx, ly, L.r); ctx.stroke()
                ctx.strokeStyle = P.glow + '0.35)'; ctx.lineWidth = 4
                circle(ctx, lx, ly, L.r); ctx.stroke()
                ctx.strokeStyle = P.accent; ctx.lineWidth = 1.6
                circle(ctx, lx, ly, L.r + 6.5); ctx.stroke()
                circle(ctx, lx, ly, L.r - 6.5); ctx.stroke()
                const rot = tick * 0.06
                ctx.strokeStyle = 'rgba(255,255,255,0.5)'; ctx.lineWidth = 2
                for (let i = 0; i < 6; i++) {
                    const a = rot + i * Math.PI / 3
                    ctx.beginPath(); ctx.arc(lx, ly, L.r, a, a + 0.35); ctx.stroke()
                }
            }
            if (p.mode === 'loop') { frontLoop = loops[gs.activeLoopIdx] || null; loopFrontArc = Math.PI / 2 - p.phi }

            // ---- spikes: pulsing energy barbs ----
            for (const sp of z.spikes) {
                for (let x = sp[0]; x <= sp[1]; x += 12) {
                    const gy = groundY(z, x); if (gy === null) continue
                    const px = x - dx0, py = gy - dy0
                    if (px < -20 || px > view.w + 20) continue
                    const pulse = 0.7 + 0.3 * Math.sin(tick * 0.15 + x * 0.7)
                    ctx.fillStyle = P.spike
                    ctx.beginPath(); ctx.moveTo(px - 5, py); ctx.lineTo(px, py - 14 * pulse); ctx.lineTo(px + 5, py); ctx.closePath(); ctx.fill()
                    ctx.fillStyle = P.glow + (0.5 * pulse).toFixed(3) + ')'
                    ctx.fillRect(px - 5, py - 1.5, 10, 1.5)
                }
            }

            // ---- checkpoint: holo-beacon ----
            if (z.ck > 0) {
                const gy = groundY(z, z.ck)
                if (gy !== null) {
                    const px = z.ck - dx0, py = gy - dy0
                    const on = gs.save.zone === gs.zone && gs.save.x === z.ck
                    // #7277 gap 4: the dormant beacon was a 0.25-alpha grey ghost —
                    // no presence at play distance until you were on top of it.
                    // A ground glow plus a brighter, phase-offset ring pulse give it
                    // landmark presence; dormant stays neutral grey-blue so the zone
                    // accent still means "live save" and nothing else.
                    const pulse = 0.75 + 0.25 * Math.sin(tick * 0.12)
                    ctx.save(); ctx.translate(px, py); ctx.scale(1, 0.32)
                    const gg0 = ctx.createRadialGradient(0, 0, 1, 0, 0, 26)
                    gg0.addColorStop(0, on ? P.glow + (0.32 * pulse).toFixed(3) + ')' : 'rgba(150,175,225,' + (0.34 * pulse).toFixed(3) + ')')
                    gg0.addColorStop(1, on ? P.glow + '0)' : 'rgba(150,175,225,0)')
                    ctx.fillStyle = gg0; ctx.beginPath(); ctx.arc(0, 0, 26, 0, Math.PI * 2); ctx.fill()
                    ctx.restore()
                    ctx.fillStyle = P.panel0
                    ctx.beginPath(); ctx.moveTo(px - 7, py); ctx.lineTo(px + 7, py); ctx.lineTo(px + 4, py - 8); ctx.lineTo(px - 4, py - 8); ctx.closePath(); ctx.fill()
                    ctx.strokeStyle = on ? P.accent : 'rgba(155,175,220,0.9)'; ctx.lineWidth = 1.5; ctx.stroke()
                    const hgt = on ? 46 : 30
                    const bg2 = ctx.createLinearGradient(0, py - hgt, 0, py)
                    bg2.addColorStop(0, 'rgba(255,255,255,0)')
                    bg2.addColorStop(1, on ? P.glow + '0.55)' : 'rgba(150,170,215,0.45)')
                    ctx.fillStyle = bg2; ctx.fillRect(px - 3, py - hgt, 6, hgt)
                    for (let k = 0; k < 3; k++) {
                        const ry = py - 12 - ((tick * 0.4 + k * 14) % 40)
                        ctx.strokeStyle = on ? P.glow + '0.5)' : 'rgba(165,185,230,' + (0.5 + 0.2 * Math.sin(tick * 0.12 + k * 2.1)).toFixed(3) + ')'
                        ctx.lineWidth = 1.5
                        ctx.beginPath(); ctx.ellipse(px, ry, 5 + k, 1.8, 0, 0, Math.PI * 2); ctx.stroke()
                    }
                }
            }

            // ---- goal: warp gate ----
            {
                const gy = groundY(z, z.goal)
                if (gy !== null) {
                    const px = z.goal - dx0, py = gy - dy0
                    ctx.strokeStyle = P.panel0; ctx.lineWidth = 6
                    ctx.beginPath(); ctx.ellipse(px + 10, py - 34, 20, 34, 0, 0, Math.PI * 2); ctx.stroke()
                    ctx.strokeStyle = P.accent; ctx.lineWidth = 2
                    ctx.beginPath(); ctx.ellipse(px + 10, py - 34, 23, 37, 0, 0, Math.PI * 2); ctx.stroke()
                    const gg = ctx.createRadialGradient(px + 10, py - 34, 2, px + 10, py - 34, 22)
                    gg.addColorStop(0, '#eaffff'); gg.addColorStop(0.4, P.ring); gg.addColorStop(1, P.sky0)
                    ctx.fillStyle = gg
                    ctx.beginPath(); ctx.ellipse(px + 10, py - 34, 17, 31, 0, 0, Math.PI * 2); ctx.fill()
                    ctx.strokeStyle = 'rgba(255,255,255,0.6)'; ctx.lineWidth = 1
                    for (let k = 0; k < 3; k++) {
                        const a0 = tick * 0.08 + k * 2.1
                        ctx.beginPath(); ctx.ellipse(px + 10, py - 34, 10 + k * 4, 20 + k * 5, 0, a0, a0 + 2.2); ctx.stroke()
                    }
                }
            }

            // ---- springs: jump pads that charge and flash ----
            for (const sp of z.springs) {
                const px = sp[0] - dx0, py = sp[1] - dy0
                if (px < -30 || px > view.w + 30) continue
                const fired = tick - (gs.spent.get(sp) || -99)
                const flash = fired >= 0 && fired < 18
                // anticipatory squash (#12941 look pass): a grounded hero closing
                // on the pad inside 70px makes the coil take a breath — plate
                // sinks and spreads, chevron flattens by the same amount — the
                // squash-and-stretch the original's launchers give before they
                // fire. Renderer-side only; the sim still launches on contact.
                const arm = !flash && p.mode === 'track' && p.x > sp[0] - 70 && p.x < sp[0] + 6
                    ? Math.min(1, (70 - Math.abs(p.x - sp[0])) / 70) : 0
                const sq = arm * 2.5
                ctx.fillStyle = P.panel0
                ctx.fillRect(px - 11 - sq * 0.6, py - 5 + sq * 0.5, 22 + sq * 1.2, 5 - sq * 0.5)
                ctx.strokeStyle = flash ? '#ffffff' : P.accent; ctx.lineWidth = 1.5
                ctx.strokeRect(px - 11 - sq * 0.6, py - 5 + sq * 0.5, 22 + sq * 1.2, 5 - sq * 0.5)
                const lift = (flash ? -6 : 0) + sq
                ctx.strokeStyle = flash ? '#ffffff' : P.accent; ctx.lineWidth = 2
                ctx.beginPath(); ctx.moveTo(px - 7, py - 8 + lift); ctx.lineTo(px, py - 14 + lift + sq * 0.4); ctx.lineTo(px + 7, py - 8 + lift); ctx.stroke()
                ctx.beginPath(); ctx.moveTo(px - 5, py - 12 + lift); ctx.lineTo(px, py - 17 + lift + sq * 0.4); ctx.lineTo(px + 5, py - 12 + lift); ctx.stroke()
            }

            // ---- spring-high route telegraph (#934): dashed chevrons arcing from
            // the pad to the deck top, so the "this spring goes OVER there" read
            // exists before the player is committed. Deterministic parabola, no RNG.
            for (const d of (z.springHighs || [])) {
                const padX = d.sx - dx0, padY = d.py + d.h - dy0 - 16
                const landX = d.px0 + 180 - dx0, landY = d.py - dy0 - 12
                if (landX < -40 || padX > view.w + 120) continue
                for (let i = 0; i < 5; i++) {
                    const t = 0.14 + i * 0.19
                    const cx2 = padX + (landX - padX) * t
                    const cy2 = padY + (landY - padY) * t - (d.h * 0.9 + 46) * Math.sin(Math.PI * t)
                    if (cx2 < -16 || cx2 > view.w + 16) continue
                    const puls = 0.35 + 0.3 * Math.sin(tick * 0.12 - i * 0.9)
                    ctx.strokeStyle = `rgba(255,210,63,${(puls * (1 - i * 0.12)).toFixed(3)})`
                    ctx.lineWidth = 1.8
                    ctx.beginPath(); ctx.moveTo(cx2 - 4, cy2 - 4); ctx.lineTo(cx2 + 3, cy2); ctx.lineTo(cx2 - 4, cy2 + 4); ctx.stroke()
                }
            }

            // ---- boost pads: sprint strips that add speed along the slope ----
            for (const b of z.boosts) {
                const [bx1, bx2] = b
                const px1 = bx1 - dx0, px2 = bx2 - dx0
                if (px2 < -30 || px1 > view.w + 30) continue
                const gy1 = groundY(z, bx1), gy2 = groundY(z, bx2)
                if (gy1 === null || gy2 === null) continue
                const py1 = gy1 - dy0, py2 = gy2 - dy0
                const span = bx2 - bx1
                // #934: the half-pipe's floor strip is a PIPE boost — it must read
                // differently from the runway strips: hot white core, denser and
                // faster chevrons, so terrain speed sources are told apart.
                const pipe = span < 200
                ctx.fillStyle = P.glow + (pipe ? '0.26)' : '0.16)')
                ctx.beginPath(); ctx.moveTo(px1, py1); ctx.lineTo(px2, py2); ctx.lineTo(px2, py2 + 6); ctx.lineTo(px1, py1 + 6); ctx.closePath(); ctx.fill()
                ctx.strokeStyle = pipe ? 'rgba(255,255,255,0.8)' : P.accent; ctx.lineWidth = 2
                const nCh = pipe ? 4 : 3
                for (let i = 0; i < nCh; i++) {
                    const wx = bx1 + ((tick * (pipe ? 6 : 4) + i * (span / nCh)) % span)
                    const wy = groundY(z, wx); if (wy === null) continue
                    const ax = wx - dx0, ay = wy - dy0
                    const cs = pipe ? 7 : 5
                    ctx.beginPath(); ctx.moveTo(ax - cs, ay - cs); ctx.lineTo(ax + cs * 0.6, ay); ctx.lineTo(ax - cs, ay + cs); ctx.stroke()
                }
                ctx.strokeStyle = P.accent; ctx.lineWidth = 1.5
                ctx.beginPath(); ctx.moveTo(px1, py1); ctx.lineTo(px2, py2); ctx.stroke()
                if (pipe) {
                    ctx.strokeStyle = 'rgba(255,255,255,0.35)'; ctx.lineWidth = 1
                    ctx.beginPath(); ctx.moveTo(px1, py1 + 6); ctx.lineTo(px2, py2 + 6); ctx.stroke()
                }
            }

            // ---- rings: spinning holo-rings that sparkle ----
            for (let i = 0; i < z.rings.length; i++) {
                if (gs.taken.has(i + gs.zone * 100)) continue
                const [rx, ry] = z.rings[i]
                const px = rx - dx0, py = ry - dy0 + Math.sin(tick / 12 + i) * 2
                if (px < -20 || px > view.w + 20) continue
                const wob = Math.abs(Math.cos(tick / 9 + i))
                ctx.strokeStyle = P.ring; ctx.lineWidth = 3
                ctx.beginPath(); ctx.ellipse(px, py, 9 * wob + 1, 9, 0, 0, Math.PI * 2); ctx.stroke()
                ctx.strokeStyle = 'rgba(255,255,255,0.65)'; ctx.lineWidth = 1
                ctx.beginPath(); ctx.ellipse(px, py, 5 * wob, 5.5, 0, 0, Math.PI * 2); ctx.stroke()
                const sp2 = Math.sin(tick * 0.11 + i * 1.7)
                if (sp2 > 0.93) {
                    ctx.strokeStyle = 'rgba(255,255,255,0.9)'; ctx.lineWidth = 1
                    const rr = 6 * (sp2 - 0.93) / 0.07
                    ctx.beginPath(); ctx.moveTo(px - rr, py); ctx.lineTo(px + rr, py); ctx.moveTo(px, py - rr); ctx.lineTo(px, py + rr); ctx.stroke()
                }
            }

            // ---- the fast lane's rings: only the high route passes through them ----
            for (let i = 0; i < (z.highRings || []).length; i++) {
                if (gs.taken.has(i + 60 + gs.zone * 100)) continue
                const [rx, ry] = z.highRings[i]
                const px = rx - dx0, py = ry - dy0 + Math.sin(tick / 12 + i) * 2
                if (px < -20 || px > view.w + 20) continue
                const wob = Math.abs(Math.cos(tick / 9 + i))
                ctx.strokeStyle = P.ring; ctx.lineWidth = 3
                ctx.beginPath(); ctx.ellipse(px, py, 9 * wob + 1, 9, 0, 0, Math.PI * 2); ctx.stroke()
                ctx.strokeStyle = 'rgba(255,255,255,0.65)'; ctx.lineWidth = 1
                ctx.beginPath(); ctx.ellipse(px, py, 5 * wob, 5.5, 0, 0, Math.PI * 2); ctx.stroke()
            }

            // ---- scatter: shed rings that fade back over ~3s ----
            for (const r of gs.scatter) {
                const px = r.x - dx0, py = r.y - dy0
                if (px < -20 || px > view.w + 20) continue
                const life = Math.max(0, (r.until - tick) / 180)
                const blink = life < 0.35 ? (Math.sin(tick * 0.5) > 0 ? 1 : 0.25) : 1
                ctx.globalAlpha = 0.35 + 0.65 * life * blink
                ctx.strokeStyle = P.ring; ctx.lineWidth = 2.5
                ctx.beginPath(); ctx.ellipse(px, py, 8, 8, 0, 0, Math.PI * 2); ctx.stroke()
                ctx.globalAlpha = 1
            }

            // ---- drones: patrols, hovers, hoppers, divers — rotors spin,
            // bodies glow; each family wears its own accent (#10828) ----
            for (let i = 0; i < (z.drones || []).length; i++) {
                if (gs.droneDown.has(gs.zone * 100 + i)) continue
                const d = dronePos(gs, i)
                const px = d.x - dx0, py = d.y - dy0
                if (px < -20 || px > view.w + 20) continue
                // proximity tell: the rotor spins up as the body closes in
                const dd = Math.hypot(d.x - gs.p.x, d.y - (gs.p.y - BODY_R))
                const prox = Math.max(0, 1 - dd / 300)
                const rot = tick * (0.6 + 2.6 * prox)
                const r = DRONE_R
                ctx.fillStyle = P.panel0
                ctx.beginPath(); ctx.ellipse(px, py, r * 1.15, r * 0.8, 0, 0, Math.PI * 2); ctx.fill()
                ctx.strokeStyle = P.spike; ctx.lineWidth = 2
                ctx.beginPath(); ctx.ellipse(px, py, r * 1.15, r * 0.8, 0, 0, Math.PI * 2); ctx.stroke()
                ctx.fillStyle = P.glow + '0.9)'
                ctx.beginPath(); ctx.arc(px, py - 1, r * 0.28, 0, Math.PI * 2); ctx.fill()
                ctx.strokeStyle = 'rgba(255,255,255,0.7)'; ctx.lineWidth = 2
                ctx.beginPath(); ctx.moveTo(px - (r + 4) * Math.cos(rot), py - r * 0.75 - 2 * Math.sin(rot)); ctx.lineTo(px + (r + 4) * Math.cos(rot), py - r * 0.75 + 2 * Math.sin(rot)); ctx.stroke()
                if (d.kind === 'hop') {
                    // ground family, ember zone: a shock-skid — two legs angled
                    // down, amber rim once the body is close (the rotor tell
                    // already spun up; this is the family's own signature)
                    ctx.strokeStyle = '#ff9f43'
                    ctx.lineWidth = 2
                    ctx.beginPath()
                    ctx.moveTo(px - r * 0.7, py + r * 0.55); ctx.lineTo(px - r * 1.15, py + r * 1.25)
                    ctx.moveTo(px + r * 0.7, py + r * 0.55); ctx.lineTo(px + r * 1.15, py + r * 1.25)
                    ctx.stroke()
                    if (prox > 0.35) {
                        ctx.globalAlpha = (prox - 0.35) * 0.9
                        ctx.strokeStyle = '#ff9f43'; ctx.lineWidth = 1.5
                        ctx.beginPath(); ctx.ellipse(px, py, r * 1.35, r * 1.0, 0, 0, Math.PI * 2); ctx.stroke()
                        ctx.globalAlpha = 1
                    }
                } else if (d.kind === 'diver') {
                    // air family: a strike nose + a faint dashed dive lane to
                    // the floor, brightening as the plunge lands
                    ctx.fillStyle = '#ff5a5a'
                    ctx.beginPath()
                    ctx.moveTo(px - 5, py + r * 0.5); ctx.lineTo(px + 5, py + r * 0.5); ctx.lineTo(px, py + r * 1.5)
                    ctx.closePath(); ctx.fill()
                    ctx.strokeStyle = `rgba(255,90,90,${(0.12 + 0.3 * prox).toFixed(3)})`
                    ctx.lineWidth = 1.5
                    ctx.setLineDash([4, 6])
                    ctx.beginPath(); ctx.moveTo(px, py + r * 1.6); ctx.lineTo(px, py + r * 1.6 + 90); ctx.stroke()
                    ctx.setLineDash([])
                }
            }

            // #10812: the roll-teach chip — rides above the patrol that
            // threatened, in the HUD's own chip language (dark slab, cyan rim,
            // pulse) with a pointer down to the threat. It dies with the drone
            // (the cue answers the action) or when the window closes; a dead
            // patrol never wears it.
            if (rollCueT > 0 && rollCueZone === gs.zone && !gs.droneDown.has(gs.zone * 100 + rollCueDrone)) {
                const dc = dronePos(gs, rollCueDrone)
                const cpx = dc.x - dx0, cpy = dc.y - dy0
                if (cpx > -60 && cpx < view.w + 60) {
                    const pulse = 0.55 + 0.45 * Math.sin(tick * 0.22)
                    const cw = 66, chh = 22, ccx = cpx - cw / 2, ccy = cpy - DRONE_R - 36
                    ctx.save()
                    ctx.globalAlpha = Math.min(1, rollCueT / 30)
                    ctx.fillStyle = 'rgba(3,8,16,0.82)'
                    ctx.strokeStyle = `rgba(102,246,255,${(0.45 + 0.5 * pulse).toFixed(3)})`
                    ctx.lineWidth = 1.5
                    ctx.fillRect(ccx, ccy, cw, chh)
                    ctx.strokeRect(ccx, ccy, cw, chh)
                    ctx.beginPath()
                    ctx.moveTo(cpx - 5, ccy + chh); ctx.lineTo(cpx + 5, ccy + chh); ctx.lineTo(cpx, ccy + chh + 7)
                    ctx.closePath()
                    ctx.fillStyle = `rgba(102,246,255,${(0.3 + 0.4 * pulse).toFixed(3)})`
                    ctx.fill()
                    ctx.fillStyle = '#aef6ff'
                    ctx.font = '700 13px monospace'
                    ctx.textAlign = 'center'; ctx.textBaseline = 'middle'
                    ctx.fillText('↓ ROLL', cpx, ccy + chh / 2 + 0.5)
                    ctx.restore()
                }
            }

            // ---- afterimages, then the hero ----
            const spdNow = p.mode === 'air' ? Math.hypot(p.vx, p.vy) : Math.abs(p.s || 0)
            ensureWhoosh()
            setWhoosh(screenRef.current === 'play' && spdNow > RUN_TOP
                ? (spdNow - RUN_TOP) / (VMAX - RUN_TOP) : 0)
            const hpx = Math.round(p.x - dx0), hpy = Math.round(p.y - BODY_R - dy0)
            // sash history: world-locked (the camera rides the hero, so screen
            // history would collapse to a stub); drains when the body is gone
            if (p.mode === 'track' || p.mode === 'air' || p.mode === 'loop') {
                sashHist.push({ x: p.x, y: p.y - BODY_R })
                if (sashHist.length > 9) sashHist.shift()
            } else if (sashHist.length) sashHist.shift()
            if (spdNow > RUN_TOP * 0.8 && p.mode === 'track') {
                trail.push({ x: hpx, y: hpy })
                if (trail.length > 6) trail.shift()
            } else if (trail.length) trail.shift()
            for (let i = 0; i < trail.length; i++) {
                ctx.globalAlpha = 0.05 + i * 0.02
                ctx.fillStyle = HERO
                circle(ctx, trail[i].x, trail[i].y, BODY_R * 0.8); ctx.fill()
            }
            ctx.globalAlpha = 1
            // ---- sash: the trailing element at ANY speed (ART.md Rule 2) ----
            // A position-history ribbon off the neck: it trails while the runner
            // rolls, sways with a slow flutter, settles to a stub at rest and
            // traces the loop's arc inside a loop. Screen = world - cam like
            // every other spatial contract. Drawn BEHIND the body with a hard
            // dark outline ring in the rim-light colour family, so the
            // paint-check's unique HERO core colour stays provable (#7295).
            if (!blinkHidden() && sashHist.length > 1) {
                const n = sashHist.length
                const pts = [{ x: hpx + 0.6, y: hpy - 5.2 }]
                for (let i = n - 1; i >= 0; i--) {
                    const h = sashHist[i], k = (n - i) / n
                    pts.push({
                        x: h.x - dx0 + 0.6,
                        y: h.y - dy0 - 5.2 + Math.sin(tick * 0.13 + i * 0.9) * (0.6 + k * 2.4) - k * 1.2,
                    })
                }
                // smooth the history polyline (critique #1 of #11889): straight
                // capsule segments between widely-spaced ticks ranked the ribbon
                // like a rod; a 3-point average per joint lets it bend like cloth
                const sm = [pts[0]]
                for (let i = 1; i < pts.length - 1; i++) {
                    sm.push({
                        x: (pts[i - 1].x + pts[i].x * 2 + pts[i + 1].x) / 4,
                        y: (pts[i - 1].y + pts[i].y * 2 + pts[i + 1].y) / 4,
                    })
                }
                sm.push(pts[pts.length - 1])
                // three tapered passes: hard dark outline, wide cloth core that
                // fades along the length, thin bright edge. Wider than the old
                // 2-pass thread so it reads as fabric at play zoom, and still no
                // HERO core colour — the paint-check's unique core stays provable (#7295)
                for (let pass = 0; pass < 3; pass++) {
                    for (let i = 1; i < sm.length; i++) {
                        const k = i / sm.length
                        const w = pass === 0 ? 6.2 - k * 3.4 : pass === 1 ? 5.0 - k * 2.6 : 1.6 - k * 1.1
                        const col = pass === 0 ? 'rgba(2,9,16,0.85)'
                            : pass === 1 ? `rgba(150,228,255,${(0.85 - k * 0.4).toFixed(3)})`
                                : `rgba(230,252,255,${(0.8 - k * 0.45).toFixed(3)})`
                        capsule(ctx, sm[i - 1].x, sm[i - 1].y, sm[i].x, sm[i].y, w, col)
                    }
                }
            }
            drawHero(hpx, hpy)

            // the active loop's near half goes OVER the hero — you go through it
            if (frontLoop && loopFrontArc !== null) {
                const lx = frontLoop.cx - dx0, ly = frontLoop.cy - dy0
                ctx.strokeStyle = P.glow + '0.85)'; ctx.lineWidth = 6
                ctx.beginPath(); ctx.arc(lx, ly, frontLoop.r, loopFrontArc - Math.PI / 2, loopFrontArc + Math.PI / 2); ctx.stroke()
                ctx.strokeStyle = P.accent; ctx.lineWidth = 2
                ctx.beginPath(); ctx.arc(lx, ly, frontLoop.r + 6.5, loopFrontArc - Math.PI / 2, loopFrontArc + Math.PI / 2); ctx.stroke()
                ctx.beginPath(); ctx.arc(lx, ly, frontLoop.r - 6.5, loopFrontArc - Math.PI / 2, loopFrontArc + Math.PI / 2); ctx.stroke()
            }

            // particles
            for (let i = parts.length - 1; i >= 0; i--) {
                const pa = parts[i]; pa.t++; pa.x += pa.vx; pa.y += pa.vy; pa.vy += 0.15
                if (pa.t > 26) { parts.splice(i, 1); continue }
                ctx.globalAlpha = 1 - pa.t / 26; ctx.fillStyle = pa.col
                ctx.fillRect(pa.x - dx0, pa.y - dy0, 2, 2)
            }
            ctx.globalAlpha = 1

            // screen-wide speed lines near top speed
            if (spdNow > RUN_TOP) {
                const k = Math.min(1, (spdNow - RUN_TOP) / (VMAX - RUN_TOP))
                ctx.strokeStyle = `rgba(220,240,255,${(0.06 + 0.22 * k).toFixed(3)})`
                ctx.lineWidth = 1.5
                for (let i = 0; i < 9; i++) {
                    const yy = (i * 61 + 23) % view.h
                    const len = 26 + k * 60 + (i % 3) * 14
                    const xx = view.w - ((tick * (spdNow * 0.02) + i * 173) % (view.w + len))
                    ctx.beginPath(); ctx.moveTo(xx, yy); ctx.lineTo(xx + len, yy); ctx.stroke()
                }
            }

            // ---- bloom: bright sources -> downscale blur -> additive composite ----
            gctx.clearRect(0, 0, view.w, view.h)
            gctx.globalCompositeOperation = 'lighter'
            gctx.strokeStyle = P.accent; gctx.lineWidth = 2.5
            for (const s of z.segs) {
                const [x1, y1, x2, y2] = s
                const px1 = x1 - dx0, px2 = x2 - dx0, py1 = y1 - dy0, py2 = y2 - dy0
                if (px2 < -30 || px1 > view.w + 30) continue
                gctx.beginPath(); gctx.moveTo(px1, py1); gctx.lineTo(px2, py2); gctx.stroke()
            }
            gctx.strokeStyle = P.ring; gctx.lineWidth = 3
            for (let i = 0; i < z.rings.length; i++) {
                if (gs.taken.has(i + gs.zone * 100)) continue
                const [rx, ry] = z.rings[i]
                const px = rx - dx0, py = ry - dy0 + Math.sin(tick / 12 + i) * 2
                if (px < -20 || px > view.w + 20) continue
                gctx.beginPath(); gctx.ellipse(px, py, 9, 9, 0, 0, Math.PI * 2); gctx.stroke()
            }
            gctx.strokeStyle = P.accent; gctx.lineWidth = 1.8
            for (const s of (z.routes ? z.routes.high : [])) {
                const px1 = s[0] - dx0, px2 = s[2] - dx0, py1 = s[1] - dy0, py2 = s[3] - dy0
                if (px2 < -30 || px1 > view.w + 30) continue
                gctx.beginPath(); gctx.moveTo(px1, py1); gctx.lineTo(px2, py2); gctx.stroke()
            }
            gctx.strokeStyle = P.ring; gctx.lineWidth = 3
            for (let i = 0; i < (z.highRings || []).length; i++) {
                if (gs.taken.has(i + 60 + gs.zone * 100)) continue
                const [rx, ry] = z.highRings[i]
                const px = rx - dx0, py = ry - dy0 + Math.sin(tick / 12 + i) * 2
                if (px < -20 || px > view.w + 20) continue
                gctx.beginPath(); gctx.ellipse(px, py, 9, 9, 0, 0, Math.PI * 2); gctx.stroke()
            }
            for (const L of (z.loops || [])) {
                gctx.strokeStyle = P.accent; gctx.lineWidth = 4
                gctx.beginPath(); gctx.arc(L.cx - dx0, L.cy - dy0, L.r, 0, Math.PI * 2); gctx.stroke()
            }
            gctx.fillStyle = P.spike
            for (const sp of z.spikes) {
                for (let x = sp[0]; x <= sp[1]; x += 12) {
                    const px = x - dx0; if (px < -20 || px > view.w + 20) continue
                    const gy = groundY(z, x); if (gy === null) continue
                    gctx.fillRect(px - 4, gy - dy0 - 12, 8, 10)
                }
            }
            if (z.ck > 0 && gs.save.zone === gs.zone && gs.save.x === z.ck) {
                gctx.fillStyle = P.accent
                const gy = groundY(z, z.ck)
                if (gy !== null) gctx.fillRect(z.ck - 3 - dx0, gy - 40 - dy0, 6, 38)
            }
            gctx.fillStyle = P.ring
            {
                const gy = groundY(z, z.goal)
                if (gy !== null) { gctx.beginPath(); gctx.ellipse(z.goal + 10 - dx0, gy - 34 - dy0, 17, 31, 0, 0, Math.PI * 2); gctx.fill() }
            }
            gctx.globalCompositeOperation = 'source-over'
            sctx.clearRect(0, 0, smallC.width, smallC.height)
            sctx.drawImage(glowC, 0, 0, smallC.width, smallC.height)
            ctx.save()
            ctx.globalCompositeOperation = 'lighter'
            ctx.globalAlpha = 0.85
            ctx.drawImage(smallC, 0, 0, view.w, view.h)
            ctx.globalAlpha = 0.4
            ctx.drawImage(glowC, 0, 0, view.w, view.h)
            ctx.restore()

            // zone title card
            // #12932: the card band rides the view — landscape keeps the
            // shipped 72/82 anchors, the tall portrait view drops the block to
            // 30% so it clears the DOM HUD chips (right group ends ~209px on
            // a notched phone) instead of landing on them.
            const cardY = view.h >= 400 ? Math.round(view.h * 0.3) : 72
            if (gs.zone !== lastZoneSeen) { lastZoneSeen = gs.zone; zoneCard = 120 }
            if (zoneCard > 0) {
                zoneCard--
                const a = zoneCard > 100 ? (120 - zoneCard) / 20 : zoneCard < 30 ? zoneCard / 30 : 1
                ctx.save()
                ctx.globalAlpha = Math.max(0, Math.min(1, a))
                ctx.textAlign = 'center'
                ctx.fillStyle = 'rgba(255,255,255,0.92)'
                ctx.font = '700 17px monospace'
                ctx.fillText(ZONE_TAG[gs.zone], view.w / 2, cardY)
                ctx.fillStyle = P.accent
                ctx.fillRect(view.w / 2 - 70, cardY + 10, 140, 2)
                ctx.restore()
            }

            // goal tally: a count-up of the time + ring bonus
            if (tallyAnim) {
                tallyAnim.t++
                const k = Math.min(1, tallyAnim.t / 28)
                const dt = Math.round(tallyAnim.time * k)
                const dr = Math.round(tallyAnim.rings * k)
                ctx.save()
                ctx.textAlign = 'center'
                ctx.font = '700 15px monospace'
                ctx.fillStyle = 'rgba(255,255,255,0.95)'
                ctx.fillText(`TIME   +${dt}`, view.w / 2, cardY + 32)
                ctx.fillStyle = P.accent
                ctx.fillText(`RINGS  +${dr}`, view.w / 2, cardY + 50)
                ctx.restore()
                if (tallyAnim.t > 55) tallyAnim = null
            }

            if (shake < 0.4) shake = 0
            wheelAng += (spdNow * FIXED_DT) / BODY_R
        }

        const hud = hudRef.current
        let lastHud = 0
        const syncHud = () => {
            const now = performance.now()
            if (now - lastHud < 80) return
            lastHud = now
            const p = gs.p
            const spd = Math.min(1, Math.abs(p.s) / VMAX)
            if (hud.rings) hud.rings.textContent = String(gs.rings).padStart(2, '0')
            if (hud.time) hud.time.textContent = fmtClock(gs.tick / 60)
            if (hud.score) hud.score.textContent = String(gs.score).padStart(5, '0')
            if (hud.zone) hud.zone.textContent = ZONES[gs.zone].name
            if (hud.meter) hud.meter.style.width = `${(spd * 100).toFixed(0)}%`
            if (hud.meter) hud.meter.style.background = spd > 0.62 ? '#ff5a5a' : spd > 0.32 ? '#ffb14d' : '#5aff9a'
            if (hud.toast) { hud.toast.textContent = toastMsg; hud.toast.style.opacity = toast > 0 ? '1' : '0' }
            if (toast > 0 && !pausedRef.current) toast--
        }

        const frame = (ts) => {
            raf = requestAnimationFrame(frame)
            if (!last) last = ts
            const ft = Math.min(ts - last, 250)   // world-second catch-up cap (heist lesson)
            last = ts
            if (!pausedRef.current) {
                if (contractHoldsLoop()) { acc = 0 }
                else {
                    acc += ft
                    while (acc >= SIM_MS) { doSim(); acc -= SIM_MS }
                }
            }
            // bed lifecycle: plays only during a live run (attract has no
            // gesture yet, so it stays silent); switches with the sector.
            // #833: the grid lifts with your speed, SSX-style — resting tempo
            // while you coast at the flat-run cap, up to -16% at VMAX.
            const wantMusic = screenRef.current === 'play' && !pausedRef.current && !gs.end
            if (wantMusic) {
                const bed = MUSIC[RUNNER_BEDS[gs.zone]]
                const step = musicStep(bed.step, Math.max(0, gs.p.s || 0))
                if (!musicOn || gs.zone !== musicZone) {
                    audioController.setMusicStep(step)
                    audioController.startMusic(RUNNER_BEDS[gs.zone])
                    musicOn = true
                    musicZone = gs.zone
                } else {
                    audioController.setMusicStep(step)
                }
            } else if (musicOn) {
                musicOn = false
                audioController.stopMusic()
            }
            paint()
            syncHud()
        }

        const startPlay = () => {
            gs = makeGame()
            evLog.length = 0; parts.length = 0; trail.length = 0; sashHist.length = 0
            watchingRef.current = false; setWatching(false); watchPlan = null // #1637 a new run starts in your hands
            rollCueDone = false; rollCueT = 0; rollCueZone = -1 // #10812 a fresh run teaches again
            setMode('play')
            audioController.playSweep(330, 660, 0.2, 'square', 0.07)
        }

        const onDown = (e) => {
            dbg.kp++
            const code = e.shiftKey && e.code === 'Slash' ? 'Question' : e.code
            if (code === 'Question') { pausedRef.current = !pausedRef.current; setPaused(pausedRef.current); return }
            if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Space'].includes(e.code)) e.preventDefault()
            const sc = screenRef.current
            if (sc === 'attract') { startPlay(); return }
            if (sc === 'over') { if (performance.now() - overAtRef.current > 900) setMode('attract'); return }
            if (pausedRef.current || e.repeat) return
            // #1637 WATCH: Y seats the proven plan from the live runner; any
            // driving key takes over; Y re-plans and seats from exactly HERE.
            if (isWatchKey(e)) {
                if (watchingRef.current) releaseWatch()
                else if (seatWatcher()) { watchingRef.current = true; setWatching(true); playWatchStart() }
                return
            }
            if (watchingRef.current && isTakeoverKey(e)) releaseWatch()
            if (e.code === 'ArrowLeft') keys.left = true
            if (e.code === 'ArrowRight') keys.right = true
            if (e.code === 'ArrowDown') keys.down = true // #10812 the roll — the sim always had it, no input ever carried it
            if (JUMP_KEYS.includes(e.code)) jumpEdge = true
        }
        const onUp = (e) => {
            if (e.code === 'ArrowLeft') keys.left = false
            if (e.code === 'ArrowRight') keys.right = false
            if (e.code === 'ArrowDown') keys.down = false
            if (JUMP_KEYS.includes(e.code) && gs.p.mode === 'air') jumpCut = true
        }
        const onBlur = () => { keys.left = keys.right = keys.down = false }
        const onPointer = () => {
            const sc = screenRef.current
            if (sc === 'attract') startPlay()
            else if (sc === 'over' && performance.now() - overAtRef.current > 900) setMode('attract')
            else if (sc === 'play' && watchingRef.current) releaseWatch() // #1637 a tap on the strip takes the wheel
        }
        window.addEventListener('keydown', onDown)
        window.addEventListener('keyup', onUp)
        window.addEventListener('blur', onBlur)
        window.addEventListener('pointerdown', onPointer)

        const resize = () => {
            const r = wrap.getBoundingClientRect()
            if (!r.width || !r.height) return
            // #12932: a portrait stage gets a portrait VIEWPORT — the world
            // fills the device instead of letterboxing to a ~220px strip. The
            // buffer follows the view dims (2x, neon stays crisp); realloc
            // resets the ctx state, so the draw transform and smoothing are
            // re-applied here. Landscape keeps the shipped fit byte-identical.
            const aspect = r.height / r.width
            const portrait = aspect >= PORTRAIT_ASPECT
            const w = portrait ? Math.round(VIEW_W / PORTRAIT_ZOOM) : VIEW_W
            const h = portrait ? Math.round(w * aspect) : VIEW_H
            if (w !== view.w || h !== view.h) {
                view.w = w; view.h = h
                canvas.width = w * 2; canvas.height = h * 2
                glowC.width = w; glowC.height = h
                smallC.width = w / 4; smallC.height = h / 4
                ctx.setTransform(2, 0, 0, 2, 0, 0)
                ctx.imageSmoothingEnabled = true
                sctx.imageSmoothingEnabled = true
            }
            if (portrait) {
                canvas.style.width = `${r.width}px`
                canvas.style.height = `${r.height}px`
            } else {
                const sc = Math.min(r.width / view.w, r.height / view.h)
                canvas.style.width = `${view.w * sc}px`
                canvas.style.height = `${view.h * sc}px`
            }
        }
        window.addEventListener('resize', resize)
        resize()
        raf = requestAnimationFrame(frame)

        if (import.meta.env.DEV) {
            window.__runnerTest = {
                watching: () => watchingRef.current, // #1637 WATCH probes
                watchSfx: watchSfxLog,
                probe: () => {
                    const p = gs.p, c = cam()
                    return {
                        screen: screenRef.current, tick: gs.tick, zone: gs.zone, zoneName: ZONES[gs.zone].name,
                        x: Math.round(p.x * 10) / 10, y: Math.round(p.y * 10) / 10, mode: p.mode,
                        rolling: !!p.rolling,
                        rollCue: rollCueT > 0, rollCueDone, // #10812 the teach cue's state
                        vx: Math.round(p.vx || 0), vy: Math.round(p.vy || 0), s: Math.round(p.s || 0),
                        cam: c,
                        // THE screen pixel the hero is painted at (screen = world - cam)
                        at: { x: Math.round(p.x - c.x), y: Math.round(p.y - BODY_R - c.y) },
                        rings: gs.rings, score: gs.score, deaths: gs.deaths,
                        loopTaken: gs.loopTaken, phi: Math.round(p.phi * 100) / 100,
                        cut: !!p.cut,
                        save: { ...gs.save }, goal: ZONES[gs.zone].goal, end: gs.end,
                        invuln: p.invuln, blink: blinkHidden(), speed: Math.round(Math.abs(p.s || 0)),
                        music: audioController._musicState(),
                        taken: [...gs.taken], evLog: evLog.slice(-80),
                        hist: hist.slice(-60), dbg: { ...dbg },
                    }
                },
                evLog, cam: () => cam(),
                start: startPlay,
                board: () => board(),
                // DEV rig: move the body (SETUP ONLY — physics, spikes, death,
                // the loop all still come from the real step() loop).
                teleport: (x) => {
                    if (screenRef.current !== 'play' || gs.end) return false
                    const z = ZONES[gs.zone], gy = groundY(z, x)
                    if (gy === null) return false
                    gs.p.x = x; gs.p.y = gy; gs.p.s = 0; gs.p.vx = 0; gs.p.vy = 0; gs.p.mode = 'track'
                    return true
                },
                setSpeed: (v) => { if (screenRef.current === 'play') gs.p.s = v },
                dbg,
            }
            mountDbg({
                title: 'MOMENTUM RUNNER',
                getState: () => {
                    const p = gs.p
                    return [
                        `${ZONES[gs.zone].name}  x ${p.x.toFixed(0)} y ${p.y.toFixed(0)}  ${p.mode}  s ${(p.s || 0).toFixed(0)}  vy ${(p.vy || 0).toFixed(0)}`,
                        `rings ${gs.rings}  score ${gs.score}  deaths ${gs.deaths}  inv ${p.invuln}  save z${gs.save.zone}@${gs.save.x}  loop ${gs.loopTaken ? 'TAKEN' : '-'}`,
                        `screen ${screenRef.current}  paused ${pausedRef.current}  tick ${gs.tick}`,
                    ]
                },
                actions: [
                    { label: 'PROGNOSIS', run: () => {
                        if (gs.end) return `already ${gs.end}`
                        const c = { ...gs, p: { ...gs.p }, save: { ...gs.save },
                            taken: new Set(gs.taken), spent: new Map(gs.spent), ev: [] }
                        const plan = planRun(c)
                        return plan.ok
                            ? `WINNABLE: autopilot wins from here in ${plan.script.length}t, ` +
                              `min gap margin ${Math.min(...plan.receipt.gaps.map(q => q.margin)).toFixed(0)}px`
                            : `NOT WINNABLE: ${(plan.receipt.warnings.join('; ') || `stuck after ${plan.script.length}t (end=${plan.end})`)}`
                    } },
                    { label: '+5 RINGS', run: () => { gs.rings += 5; return `rings ${gs.rings}` } },
                    { label: 'BOOST', run: () => {
                        if (gs.p.mode === 'air') gs.p.vx = Math.min(1150, gs.p.vx + 400)
                        else gs.p.s = Math.max(gs.p.s, 900)
                        return `s ${(gs.p.s || gs.p.vx).toFixed(0)}`
                    } },
                ],
            })
            exposeGame({
                id: 'momentum',
                buttons: ['left', 'right', 'up', 'a', 'down'], // #10812 the roll is a real pad button now
                reset: (seed) => {
                    contractSeed = seed >>> 0
                    gs = makeGame()
                    evLog.length = 0
                    parts.length = 0
                    trail.length = 0
                    sashHist.length = 0
                    hist.length = 0
                    cprev = {}
                    keys.left = keys.right = keys.down = false
                    jumpEdge = jumpCut = false
                    rollCueDone = false; rollCueT = 0; rollCueZone = -1 // #10812
                    demoAt = 0
                    shake = 0
                    setMode('play')
                },
                tick: (pad) => {
                    if (gs.end) { gs.tick += 1; return }
                    const before = gs.ev.length
                    const aNow = !!pad.a || !!pad.up
                    step(gs, {
                        right: !!pad.right, left: !!pad.left,
                        jumpEdge: aNow && !(cprev.a || cprev.up),
                        jumpCut: !aNow && (cprev.a || cprev.up) && gs.p.mode === 'air',
                        down: !!pad.down, // #10812 the contract carries the roll like every other pad field
                    })
                    maybeEnterLoop(gs)
                    handleEvents(gs.ev.slice(before))
                    cprev = { a: !!pad.a, up: !!pad.up }
                },
                state: () => {
                    const p = gs.p
                    const s = `${gs.tick}|${p.x.toFixed(2)},${p.y.toFixed(2)},${(p.s || 0).toFixed(2)},${p.mode}|` +
                        `${gs.zone}|${gs.rings}|${gs.score}|${gs.deaths}|${gs.loopTaken ? 1 : 0}|${gs.end || '-'}`
                    let h = 2166136261
                    for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619)
                    return {
                        tick: gs.tick, score: gs.score, done: !!gs.end,
                        seed: contractSeed, zone: gs.zone, rings: gs.rings,
                        deaths: gs.deaths,
                        // the runner is live state: the #1130 juice audit's motion
                        // channel and the #1131 boredom map cannot see a hero the
                        // contract hides (a sprinting course read as 90s dead air).
                        pos: [Math.round(p.x), Math.round(p.y)],
                        vx: Math.round(p.vx || 0), s: Math.round(p.s || 0),
                        hash: h >>> 0,
                    }
                },
                canvas: () => canvas,
            })
        }

        // #1473: production-safe feedback state — the world is FIXED (sim.js and
        // attract.js hold zero Math.random; ZONES/rings/drones are authored tables
        // and the bg silhouettes use literal seeds 11/23/37). The only entropy is
        // deco — wind-noise buffer, burst particles, camera shake, ring-pickup
        // pitch jitter — so there is no seed to fake; {tick,score,done} pinpoints
        // a run. (contractSeed is the harness's echo and never reaches the sim.
        // Sits after the DEV block so the inert echo line can't read as a seed.)
        exposeFeedbackState(() => ({ tick: gs.tick, score: gs.score, done: !!gs.end, rings: gs.rings, zone: gs.zone }))

        return () => {
            unexposeFeedbackState()
            if (import.meta.env.DEV) { if (window.__runnerTest) delete window.__runnerTest; unmountDbg(); unexposeGame() }
            if (whoosh.src) { try { whoosh.src.stop() } catch { /* already stopped */ } }
            audioController.stopMusic()
            window.removeEventListener('keydown', onDown)
            window.removeEventListener('keyup', onUp)
            window.removeEventListener('blur', onBlur)
            window.removeEventListener('pointerdown', onPointer)
            window.removeEventListener('resize', resize)
            cancelAnimationFrame(raf)
            canvas.remove()
        }
    }, [setMode])

    const handleResume = useCallback(() => { setPaused(false); pausedRef.current = false }, [])

    const play = screen === 'play'
    return (
        <div className="fixed inset-0 bg-black flex items-center justify-center overflow-hidden select-none" style={{ touchAction: 'none', left: 'var(--rail-w, 0px)', right: 'var(--rail-w, 0px)' }}>
            <div ref={stageRef} className="absolute inset-0 flex items-center justify-center" />

            {/* #1637 WATCH — planRun() drives the sector from the live runner;
                any input takes over. Pill below the chrome band (#437). On
                narrow phones the pill drops below the stacked right HUD group
                (#10785) — as a translate, so the wrapper's style edges keep
                riding the safe-area insets watchpillcheck parses. */}
            {play && watching && <WatchToast className="absolute z-50 top-[calc(10.75rem + var(--sat,0px))] max-sm:top-[calc(14.25rem+var(--sat,0px))]" />}
            {play && !paused && (
                <div className="absolute z-50 pointer-events-auto max-sm:translate-y-14" style={{ top: 'calc(7.4rem + var(--sat, 0px))', right: 'calc(0.75rem + var(--sar, 0px))' }}>
                    <WatchButton on={watching} />
                </div>
            )}

            <div className={`absolute inset-0 pointer-events-none transition-opacity duration-300 ${play ? 'opacity-100' : 'opacity-0'}`}>
                <div className="absolute flex items-center gap-2 font-mono text-xs" style={{ top: 'calc(4.9rem + var(--sat, 0px))', left: 'calc(0.75rem + var(--sal, 0px))' }}>
                    <div className="skew-x-[-8deg] border border-cyan-300/70 bg-black/50 px-3 py-1" style={{ boxShadow: '0 0 12px rgba(102,246,255,0.25), inset 0 0 8px rgba(102,246,255,0.12)' }}>
                        <span className="block text-[8px] tracking-[0.25em] text-cyan-300/70">SECTOR</span>
                        <span ref={setHud('zone')} className="text-cyan-100 font-bold tracking-wider" />
                    </div>
                    <div className="skew-x-[-8deg] border border-amber-300/60 bg-black/50 px-3 py-1.5" style={{ boxShadow: '0 0 12px rgba(255,200,80,0.22)' }}>
                        <span className="text-amber-300 font-bold text-sm">◎ <span ref={setHud('rings')}>00</span></span>
                    </div>
                    <div className="skew-x-[-8deg] border border-cyan-300/40 bg-black/50 px-3 py-1" style={{ boxShadow: '0 0 12px rgba(102,246,255,0.15), inset 0 0 8px rgba(102,246,255,0.12)' }}>
                        <span className="block text-[8px] tracking-[0.25em] text-cyan-200/70">TIME</span>
                        <span ref={setHud('time')} data-clock="1" className="text-cyan-100 font-bold text-sm tracking-wider">0:00</span>
                    </div>
                </div>
                <div className="absolute flex items-center gap-3 top-[calc(4.9rem+var(--sat,0px))] max-sm:top-[calc(7.6rem+var(--sat,0px))]" style={{ right: 'calc(0.75rem + var(--sar, 0px))' }}>
                    <div className="flex items-center gap-2 skew-x-[-8deg] border border-cyan-300/40 bg-black/50 px-3 py-1.5" style={{ boxShadow: '0 0 12px rgba(102,246,255,0.15)' }}>
                        <span className="text-[8px] tracking-[0.25em] text-cyan-200/70 font-mono">VELOCITY</span>
                        <div className="w-28 h-2.5 bg-black/60 overflow-hidden border border-cyan-300/30"><div ref={setHud('meter')} className="h-full" style={{ width: '0%' }} /></div>
                    </div>
                    {/* scout r2 (#12913): the score number carried no label of its
                        own and sat hard against the VELOCITY meter, so the HUD read
                        as "VELOCITY 00400" — the reward signal misread as speed. The
                        caption rides in the chips' own language (8px cyan, same
                        tracking) above the number, and the column keeps the portrait
                        row stack (#10785) intact. */}
                    <span className="flex flex-col items-end">
                        <span className="text-[8px] tracking-[0.25em] text-cyan-200/70 font-mono">SCORE</span>
                        <span className="text-2xl font-black text-white tracking-wider" style={{ textShadow: '0 0 14px rgba(102,246,255,0.8)' }}><span ref={setHud('score')}>00000</span></span>
                    </span>
                </div>
                <div ref={setHud('toast')} data-toast="1" className="absolute inset-x-0 top-[30%] text-center text-amber-200 font-mono font-bold text-2xl tracking-[0.3em] transition-opacity duration-500" style={{ opacity: 0, textShadow: '0 0 16px #fa0' }} />
            </div>

            {screen === 'attract' && (
                <>
                    <div className="absolute inset-0 bg-black/55 pointer-events-none" />
                    {/* #1656 — the forgotten-how-to-play tap: start AND watch, one button. */}
                    <div className="absolute z-[70] left-1/2 -translate-x-1/2 pointer-events-auto" style={{ bottom: '24%' }}>
                        <AttractWatchButton />
                    </div>
                    <div className="absolute inset-x-0 top-7 text-center pointer-events-none">
                        <h1 className="text-5xl font-black tracking-tight text-cyan-100" style={{ textShadow: '0 0 18px rgba(102,246,255,0.75), 0 4px 0 rgba(8,40,60,0.9), 0 10px 30px #000' }}>
                            MOMENTUM<span className="text-orange-400" style={{ textShadow: '0 0 18px rgba(255,140,60,0.8)' }}> RUNNER</span>
                        </h1>
                    </div>
                    <div className="absolute inset-x-0 bottom-5 text-center pointer-events-none px-8">
                        <p className="text-white font-mono font-bold text-sm animate-pulse tracking-widest">{PRESS}</p>
                        <AttractMessage className="text-cyan-200/85 mt-2" messages={MESSAGES} />
                        <span className="block mt-2 text-emerald-300/90 font-mono font-bold tracking-widest text-xs">{WATCH_ATTRACT_HINT}</span>
                    </div>
                </>
            )}

            {screen === 'over' && end && (
                <div className="absolute inset-0 bg-black/70 flex flex-col items-center justify-center text-amber-50 font-mono px-6">
                    <h2 className="text-4xl font-black mb-1 text-amber-300">GOAL!</h2>
                    <p className="text-lg mb-4">{end.score} pts · {end.deaths} deaths · {fmtClock(end.secs || 0)}</p>
                    <div className="bg-black/50 border border-amber-500/40 rounded-lg p-4 w-80 max-w-full text-sm">
                        <div className="text-amber-300 font-bold mb-1 tracking-widest">RUN LOG</div>
                        {board().map((r, i) => (
                            <div key={i} className="flex justify-between gap-2"><span>{i + 1}.</span><span>{r.deaths} deaths</span><span>{r.secs != null ? fmtClock(r.secs) : '—'}</span><span>{r.score}</span></div>
                        ))}
                    </div>
                    <p className="mt-5 animate-pulse font-bold">TAP / PRESS ANY KEY</p>
                </div>
            )}

            {paused && <PauseOverlay game={GAMES.find(g => g.label === 'MOMENTUM RUNNER')} onResume={handleResume} />}
            {/* scout r2 (#12913): the float stick's zone is the invisible left half —
                a thumb has no anchor on a game whose whole verb is "hold right."
                Opt into the shared stick well (#11144/#11129 shape): the zone floors
                at the thumb's rest anchor, so the steering verb finally has a place
                to live. Same opt-in the shelf's steering games already carry. */}
            <VirtualControls visible={play && !paused} stickWell />
        </div>
    )
}

export default MomentumGame
