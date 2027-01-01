// WWI DOGFIGHT — the cockpit. The sky lives in ./sim.js (pure, step(state,
// input) at 30 Hz, zero Math.random) and the patrols in ./levels.js; this
// file only paints, listens, and proves the issue's muscles on screen:
//
//   - flight model  → the chase cam is mounted to the SIM's own yaw/pitch/
//     roll; whatever the sim says the nose is doing, that is where the world
//     swings, so "pixels vs state" is the same audit in a browser as in Node,
//   - instruments   → painted round period dials (#2316): ASI with stall arc
//     and red band, two-hand altimeter — canvas faces from ./index.jsx's
//     painters, needles driven straight from gs.p; the belt counter, throttle
//     and the ASI/ALT number readouts stay DOM refs written each frame —
//     the numbers a pilot actually flies by, never a React re-render storm,
//   - determinism   → attract mode IS recordMission()'s proven witness fed
//     back through the real step(), tick for tick; the DEV hook re-replays
//     your live stream and compares hashes.
//
// Arrows pitch and bank (the wings turn you — there is no rudder miracle),
// SPACE is the synchronized Vickers (it only fires rounds the sim will
// honour), Q/E throttle. Altitude is ammo. The deck is the deadline.

import React, { useEffect, useRef, useState, useCallback } from 'react'
import * as THREE from 'three'
import PauseOverlay from '../../components/PauseOverlay'
import VirtualControls from '../../components/VirtualControls'
import AttractMessage from '../../components/AttractMessage'
import { PRESS, MESSAGES } from './attract.js'
import { GAMES } from '../../config/games'
import { audioController } from '../../utils/AudioController'
import { mountDbg, unmountDbg } from '../../utils/DebugKit'
import { exposeGame, unexposeGame, contractHoldsLoop, exposeFeedbackState, unexposeFeedbackState } from '../../utils/gameContract'
import WatchButton, { WatchToast, AttractWatchButton } from '../../components/WatchButton'
import { isWatchKey, isTakeoverKey, playWatchStart, playWatchStop, watchSfxLog, WATCH_ATTRACT_HINT } from '../../utils/watch'
import { CFG, FIXED_DT, newGame, step, pilotInput, recordMission, replay, stateHash, cloneGame, tailThreat, leadPoint, boxState } from './sim.js'
import { MISSION_COUNT, buildMission } from './levels.js'

const GOLD = 2.399963229728653 // golden angle — deterministic puff offsets
// #13172 — the after-sortie beat: the sky keeps living OVER_BEAT_MS after the
// end (the last crash's column rises, the flash settles) before the card
// covers it. The sim is frozen by then; this runs on render time.
const OVER_BEAT_MS = 2600
// #13172 — the near-miss band: a round closer than this to the scout but
// outside the hit radius still cracks past the canopy. The hit radius is
// 6.5 m, so the audible band is 6.5–26 m — a merge's worth of geometry.
const NEAR_R = 26
const NO_BULLETS = [] // the guns are silent once the run is over: no frozen tracers hang in the beat or behind the card

// ---- painted instruments (#2316) — round period dials, not text + bars ----
// The face is static (bezel, cream dial, ticks, numerals, arcs) and cached per
// canvas; only the needles move, painted straight from gs.p inside syncHud —
// the same DOM-ref-from-sim pattern as the numbers (no React re-render storm).
// The harness reads the needle angle off dataset.needle (deg, canvas coords:
// 0° = 3 o'clock, clockwise) and demands ink on the face.
const DIAL_PX = 96
const RAD = Math.PI / 180
const FACE_CACHE = new WeakMap()

const ASI_MAX = 260 // kt on the dial
const ASI_START = 135 // 0 kt sits at 7-8 o'clock, sweeping 270° clockwise
const ASI_SWEEP = 270
const ASI_STALL_KT = CFG.stall * 1.944 // ≈64 kt: below this the wing stops flying
const ASI_RED = 200 // never-exceed band starts here
const asiAngle = (kt) => ASI_START + ASI_SWEEP * Math.min(1, Math.max(0, kt / ASI_MAX))

const paintDial = (c, build, needles) => {
    if (!c) return
    const dpr = Math.min(2, window.devicePixelRatio || 1)
    const px = Math.round(DIAL_PX * dpr)
    if (c.width !== px) { c.width = px; c.height = px }
    let e = FACE_CACHE.get(c)
    if (!e || e.dpr !== dpr) {
        e = { dpr, f: document.createElement('canvas') }
        e.f.width = px; e.f.height = px
        const f = e.f.getContext('2d')
        f.setTransform(dpr, 0, 0, dpr, 0, 0)
        build(f, DIAL_PX)
        FACE_CACHE.set(c, e)
    }
    const ctx = c.getContext('2d')
    ctx.setTransform(1, 0, 0, 1, 0, 0)
    ctx.clearRect(0, 0, px, px)
    ctx.drawImage(e.f, 0, 0)
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    needles(ctx, DIAL_PX)
}

// brass-rimmed cream face shared by both instruments
const dialBody = (g, S) => {
    const cx = S / 2, cy = S / 2
    g.fillStyle = '#171310'; g.beginPath(); g.arc(cx, cy, S / 2 - 1, 0, 7); g.fill()
    g.strokeStyle = '#8a6b33'; g.lineWidth = 2.5
    g.beginPath(); g.arc(cx, cy, S / 2 - 2.5, 0, 7); g.stroke()
    const faceR = S / 2 - 7
    const rg = g.createRadialGradient(cx, cy * 0.75, 4, cx, cy, faceR)
    rg.addColorStop(0, '#f2e7c4'); rg.addColorStop(1, '#d9c69a')
    g.fillStyle = rg; g.beginPath(); g.arc(cx, cy, faceR, 0, 7); g.fill()
    return { cx, cy, faceR }
}

const buildAsi = (g, S) => {
    const { cx, cy, faceR } = dialBody(g, S)
    g.lineCap = 'butt'
    g.strokeStyle = '#b0201a'; g.lineWidth = 3.5 // stall arc + red band
    g.beginPath(); g.arc(cx, cy, faceR - 4, asiAngle(0) * RAD, asiAngle(ASI_STALL_KT) * RAD); g.stroke()
    g.beginPath(); g.arc(cx, cy, faceR - 4, asiAngle(ASI_RED) * RAD, asiAngle(ASI_MAX) * RAD); g.stroke()
    for (let kt = 0; kt <= ASI_MAX; kt += 10) {
        const major = kt % 40 === 0
        const a = asiAngle(kt) * RAD
        const r0 = faceR - (major ? 9 : 5.5)
        g.strokeStyle = '#241c10'; g.lineWidth = major ? 1.6 : 1
        g.beginPath()
        g.moveTo(cx + Math.cos(a) * r0, cy + Math.sin(a) * r0)
        g.lineTo(cx + Math.cos(a) * (faceR - 1.5), cy + Math.sin(a) * (faceR - 1.5))
        g.stroke()
        if (major && kt < ASI_MAX) {
            g.fillStyle = '#241c10'
            g.font = `bold ${Math.round(S * 0.1)}px ui-monospace, Menlo, monospace`
            g.textAlign = 'center'; g.textBaseline = 'middle'
            g.fillText(String(kt), cx + Math.cos(a) * (faceR - 16), cy + Math.sin(a) * (faceR - 16))
        }
    }
}

// altimeter: one turn = 1000 m (numerals = 100 m), short hand counts thousands
const altAngle = (m) => -90 + 360 * ((m % 1000) / 1000)

const buildAlt = (g, S) => {
    const { cx, cy, faceR } = dialBody(g, S)
    g.lineCap = 'butt'
    for (let m = 0; m < 1000; m += 20) {
        const major = m % 100 === 0
        const a = altAngle(m) * RAD
        const r0 = faceR - (major ? 9 : 5.5)
        g.strokeStyle = '#241c10'; g.lineWidth = major ? 1.6 : 1
        g.beginPath()
        g.moveTo(cx + Math.cos(a) * r0, cy + Math.sin(a) * r0)
        g.lineTo(cx + Math.cos(a) * (faceR - 1.5), cy + Math.sin(a) * (faceR - 1.5))
        g.stroke()
        if (major) {
            g.fillStyle = '#241c10'
            g.font = `bold ${Math.round(S * 0.1)}px ui-monospace, Menlo, monospace`
            g.textAlign = 'center'; g.textBaseline = 'middle'
            g.fillText(String(m / 100), cx + Math.cos(a) * (faceR - 16), cy + Math.sin(a) * (faceR - 16))
        }
    }
}

const dialNeedle = (g, cx, cy, deg, len, tail, w, color) => {
    const a = deg * RAD
    g.save(); g.translate(cx, cy); g.rotate(a)
    g.strokeStyle = color; g.lineWidth = w; g.lineCap = 'round'
    g.beginPath(); g.moveTo(-tail, 0); g.lineTo(len, 0); g.stroke()
    g.restore()
}

const paintAsi = (c, kt) => {
    if (!c) return
    const deg = asiAngle(kt)
    c.dataset.needle = deg.toFixed(1)
    paintDial(c, buildAsi, (g, S) => {
        const cx = S / 2, cy = S / 2, faceR = S / 2 - 7
        dialNeedle(g, cx, cy, deg, faceR - 9, 9, 2, '#7c1208')
        g.fillStyle = '#3b2f1d'; g.beginPath(); g.arc(cx, cy, 3.5, 0, 7); g.fill()
    })
}

const paintAlt = (c, m) => {
    if (!c) return
    const deg = altAngle(m), deg2 = -90 + 360 * ((m % 10000) / 10000)
    c.dataset.needle = deg.toFixed(1)
    c.dataset.needle2 = deg2.toFixed(1)
    paintDial(c, buildAlt, (g, S) => {
        const cx = S / 2, cy = S / 2, faceR = S / 2 - 7
        dialNeedle(g, cx, cy, deg2, faceR - 22, 7, 4, '#141210')
        dialNeedle(g, cx, cy, deg, faceR - 8, 10, 2, '#141210')
        g.fillStyle = '#3b2f1d'; g.beginPath(); g.arc(cx, cy, 3.5, 0, 7); g.fill()
    })
}

// Raised once from renderer.capabilities.getMaxAnisotropy() before the scene's
// textures are built (#6867): without anisotropic filtering the mip chain eats
// the airframe's rib lines and roundel rings at chase-cam grazing angles.
let MAX_ANISO = 4

const texFrom = (w, h, paint) => {
    const c = document.createElement('canvas')
    c.width = w; c.height = h
    paint(c.getContext('2d'), w, h)
    const t = THREE.CanvasTexture ? new THREE.CanvasTexture(c) : null
    if (t) { t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = MAX_ANISO }
    return t
}

const rgba = (hex, a) => {
    const n = parseInt(hex.slice(1), 16)
    return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`
}

// A tiny deterministic hash for the texture's pseudo-random placement —
// same seed, same sky: replays and fresh tabs see the same field.
const groundRand = (i, j) => {
    let h = (i * 374761393 + j * 668265263) | 0
    h = Math.imul(h ^ (h >>> 13), 1274126177)
    return ((h ^ (h >>> 16)) >>> 0) / 4294967296
}

// Soft-edged organic blotch — one radial-gradient blob, drawn 9x so it tiles.
const drawBlob = (x, cx, cy, rx, ry, col, alpha) => {
    for (const dx of [-512, 0, 512]) for (const dy of [-512, 0, 512]) {
        const px = cx + dx, py = cy + dy
        x.save()
        x.translate(px, py)
        x.scale(1, ry / rx)
        const g = x.createRadialGradient(0, 0, 2, 0, 0, rx)
        g.addColorStop(0, rgba(col, alpha))
        g.addColorStop(0.55, rgba(col, alpha * 0.62))
        g.addColorStop(1, rgba(col, 0))
        x.fillStyle = g
        x.beginPath(); x.arc(0, 0, rx, 0, 7); x.fill()
        x.restore()
    }
}

// The ground: an aerial patchwork — jittered field parcels with hedgerow
// boundaries, per-parcel crop rows and harvest patches, tree clumps, a rimmed
// pond, dirt roads and two-scale grain. Everything is deterministic
// (groundRand) and periodic at the tile edge. The tile is 1024 device px over
// a 371 m world repeat (7x over the 2600 m plane): half the repetition of the
// old 14x/512 px quilt, ~46 m parcels instead of ~31 m, and mid-scale crop
// texture that survives the mip chain at flight altitude instead of the
// sub-metre stipple the mips eat (docs/ART.md: ground has grain; MODERN:
// structure, not felt). Painted in a 512-space grid, scaled to the device px.
const groundTex = () => texFrom(1024, 1024, (x, w) => {
    x.scale(w / 512, w / 512)
    const u = 512
    // Base — loam that reads as fields from the air, not a flat fill.
    // Albedo carries the dawn: the 23° key only grazes an up-facing plane
    // (~26% N·L), so ambient does the lighting — the palette is lifted and
    // value-widened here or the fields render as one dark olive carpet.
    const base = x.createLinearGradient(0, 0, 0, u)
    base.addColorStop(0, '#6d874e')
    base.addColorStop(0.5, '#79935a')
    base.addColorStop(1, '#61754a')
    x.fillStyle = base
    x.fillRect(0, 0, u, u)

    // Regional variation — soft olive/meadow swells under the parcels, plus
    // harvest-gold and deep-meadow swells so the patchwork is not one olive
    // family at distance.
    drawBlob(x, 126, 88, 212, 86, '#7d9159', 0.34)
    drawBlob(x, 388, 300, 222, 96, '#5a6e3c', 0.30)
    drawBlob(x, 60, 330, 190, 120, '#8a945c', 0.26)
    drawBlob(x, 300, 60, 180, 100, '#a89a6a', 0.30)   // pale straw swell
    drawBlob(x, 460, 430, 170, 110, '#b89f66', 0.32)  // harvest gold
    drawBlob(x, 210, 220, 150, 90, '#788c50', 0.22)
    drawBlob(x, 90, 460, 160, 100, '#8a7048', 0.28)   // ploughed umber
    drawBlob(x, 430, 150, 130, 90, '#42522c', 0.30)   // dark woodland

    // Field parcels: a jittered N×N grid. Corner and edge-midpoint jitter is
    // periodic (wrap) and shared by neighbouring cells, so parcels close with
    // no cracks and the pattern wraps across the tile seam.
    const N = 8, cw = u / N
    const wrap = (v) => ((v % N) + N) % N
    const vj = (i, j) => [
        i * cw + (groundRand(wrap(i) * 3 + 1, wrap(j) * 7 + 2) - 0.5) * cw * 0.42,
        j * cw + (groundRand(wrap(i) * 5 + 3, wrap(j) * 11 + 4) - 0.5) * cw * 0.42,
    ]
    const mh = (i, j) => { // horizontal edge (i,j)→(i+1,j) midpoint
        const a = vj(i, j), b = vj(i + 1, j)
        return [(a[0] + b[0]) / 2 + (groundRand(wrap(i) * 13 + 5, wrap(j) * 17 + 6) - 0.5) * cw * 0.3,
            (a[1] + b[1]) / 2 + (groundRand(wrap(i) * 19 + 7, wrap(j) * 23 + 8) - 0.5) * cw * 0.3]
    }
    const mv = (i, j) => { // vertical edge (i,j)→(i,j+1) midpoint
        const a = vj(i, j), b = vj(i, j + 1)
        return [(a[0] + b[0]) / 2 + (groundRand(wrap(i) * 29 + 9, wrap(j) * 31 + 10) - 0.5) * cw * 0.3,
            (a[1] + b[1]) / 2 + (groundRand(wrap(i) * 37 + 11, wrap(j) * 41 + 12) - 0.5) * cw * 0.3]
    }
    const parcelPath = (i, j) => {
        const a = vj(i, j), b = vj(i + 1, j), c = vj(i + 1, j + 1), d = vj(i, j + 1)
        const m1 = mh(i, j), m2 = mv(i + 1, j), m3 = mh(i, j + 1), m4 = mv(i, j)
        x.beginPath()
        x.moveTo(a[0], a[1])
        x.quadraticCurveTo(m1[0], m1[1], b[0], b[1])
        x.quadraticCurveTo(m2[0], m2[1], c[0], c[1])
        x.quadraticCurveTo(m3[0], m3[1], d[0], d[1])
        x.quadraticCurveTo(m4[0], m4[1], a[0], a[1])
        x.closePath()
    }
    const parcels = ['#7c9455', '#95a061', '#5c7040', '#a5946a', '#738852', '#879b5e',
        '#6b7e4a', '#8e9a5e', '#b89f66', '#a89d66', '#617544', '#829252']
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
        const r = groundRand(i * 43 + 13, j * 47 + 14)
        const col = rgba(parcels[(i * 5 + j * 3 + Math.floor(r * 12)) % parcels.length], 0.5 + r * 0.4)
        // Canvas does not wrap draws: a quad crossing the tile edge is drawn
        // clipped on both sides, so paint every parcel at every wrap offset
        // that actually lands on the tile (like drawBlob) or the seam shows a
        // strip of bare base. The bbox test skips the offsets fully off-canvas.
        const bx0 = i * cw - cw * 0.4, bx1 = (i + 1) * cw + cw * 0.4
        const by0 = j * cw - cw * 0.4, by1 = (j + 1) * cw + cw * 0.4
        for (const dx of [-u, 0, u]) for (const dy of [-u, 0, u]) {
            if (bx1 + dx < 0 || bx0 + dx > u || by1 + dy < 0 || by0 + dy > u) continue
            x.save()
            x.translate(dx, dy)
            parcelPath(i, j)
            x.fillStyle = col
            x.fill()
            // Crop rows — one direction per parcel, clipped inside it: furrows
            // at ~4 m spacing with a lighter headland every third pass. This
            // mid-scale texture is what survives the mip chain at altitude;
            // the tone-only parcel read flat before it.
            x.save()
            parcelPath(i, j)
            x.clip()
            const ang = groundRand(i * 53 + 17, j * 59 + 19) * Math.PI
            const ca = Math.cos(ang), sa = Math.sin(ang)
            const step = 9 + groundRand(i * 61 + 23, j * 67 + 29) * 5
            const pcx = i * cw + cw / 2, pcy = j * cw + cw / 2
            const furrow = (t) => {
                x.beginPath()
                x.moveTo(pcx + ca * t - sa * cw, pcy + sa * t + ca * cw)
                x.lineTo(pcx + ca * t + sa * cw, pcy + sa * t - ca * cw)
                x.stroke()
            }
            x.strokeStyle = 'rgba(26,34,14,0.30)'
            x.lineWidth = 2
            for (let t = -cw; t <= cw; t += step) furrow(t)
            x.strokeStyle = 'rgba(214,222,168,0.22)'
            x.lineWidth = 1
            for (let t = -cw + step / 2; t <= cw; t += step * 3) furrow(t)
            x.restore()
            // Harvest patch — one plucked tone inside the parcel.
            const hx = pcx + (groundRand(i * 71 + 31, j * 73 + 37) - 0.5) * cw * 0.4
            const hy = pcy + (groundRand(i * 79 + 41, j * 83 + 43) - 0.5) * cw * 0.4
            drawBlob(x, hx, hy, cw * 0.34, cw * 0.26, r > 0.6 ? '#b89f66' : '#485c34', 0.34)
            parcelPath(i, j)
            x.strokeStyle = 'rgba(30,42,18,0.40)' // hedgerow — doubled on shared edges
            x.lineWidth = 2.2
            x.stroke()
            x.restore()
        }
    }

    // Pond — wet-earth rim, shallow water, deeper centre; drawBlob wraps it
    // across the seam.
    drawBlob(x, 396, 128, 32, 21, '#55603c', 0.45)
    drawBlob(x, 396, 128, 26, 17, '#5c7d8d', 0.5)
    drawBlob(x, 396, 128, 14, 9, '#42606f', 0.55)

    // Tree clumps at a few parcel corners — dark soft dots, the mid-scale cue
    // that sells "farmland from the air".
    for (let t = 0; t < 14; t++) {
        const c0 = vj(Math.floor(groundRand(t, 71) * N), Math.floor(groundRand(t, 72) * N))
        const n = 4 + Math.floor(groundRand(t, 73) * 5)
        for (let k = 0; k < n; k++) {
            const tx = c0[0] + (groundRand(t * 11 + k, 74) - 0.5) * 30
            const ty = c0[1] + (groundRand(t * 11 + k, 75) - 0.5) * 30
            const rr = 3.2 + groundRand(t * 11 + k, 76) * 3.6
            drawBlob(x, tx, ty, rr, rr * (0.65 + groundRand(t * 11 + k, 77) * 0.5), '#2c3a1a', 0.62)
        }
    }

    // Fine grain — dense stipple in two scales, darker and lighter at low
    // alpha. The coarse speckle is what survives the mip chain at altitude;
    // the stipple is per-tile random, so the seam needs no wrap copies.
    for (let i = 0; i < 3600; i++) {
        const px = groundRand(i, 61) * u, py = groundRand(i, 77) * u
        const s = 1 + groundRand(i, 89) * 1.4
        const light = groundRand(i, 101) > 0.5
        x.fillStyle = light ? 'rgba(126,146,84,0.16)' : 'rgba(30,40,20,0.18)'
        x.fillRect(px, py, s, s)
    }
    for (let i = 0; i < 800; i++) {
        const px = groundRand(i, 113) * u, py = groundRand(i, 127) * u
        const light = groundRand(i, 139) > 0.5
        x.fillStyle = light ? 'rgba(140,158,96,0.10)' : 'rgba(26,34,18,0.12)'
        x.fillRect(px, py, 2 + groundRand(i, 151) * 2, 2 + groundRand(i, 157) * 2)
    }

    // A whisper of the dawn key over the whole tile so the unlit patchwork
    // sits in the amber light instead of floating in midday green (#7994).
    x.fillStyle = rgba('#ffba6e', 0.12)
    x.fillRect(0, 0, u, u)

    // Roads — dirt tracks with a soft shoulder, a faint lighter centre line
    // and a third track so no two views read the same pair of curves.
    const road = (points) => {
        for (const dx of [-u, 0, u]) {
            x.lineCap = 'round'
            x.beginPath()
            x.moveTo(points[0][0] + dx, points[0][1])
            x.quadraticCurveTo(points[1][0] + dx, points[1][1], points[2][0] + dx, points[2][1])
            x.strokeStyle = 'rgba(58,64,38,0.34)'; x.lineWidth = 24; x.stroke()
            x.strokeStyle = 'rgba(122,106,72,0.85)'; x.lineWidth = 10; x.stroke()
            x.strokeStyle = 'rgba(214,204,170,0.30)'; x.lineWidth = 2.6; x.stroke()
        }
    }
    road([[30, 500], [200, 300], [180, 120]])
    road([[512, 210], [330, 260], [300, 420]])
    road([[90, 180], [260, 60], [430, 90]])
})

// Cumulus skin (docs/ART.md MODERN: texture, not flat fills — the old single
// radial blob stretched to 0.42 read as a grey smear in both attract and play).
// A row of radial-gradient lobes over a flat shadowed deck; 'source-atop'
// tints underside shade and the sun-lit crown only where cloud already is,
// 'destination-out' cuts the flat base and softens the canvas edges so the
// stretched sprite never shows a seam. seed 0 = towering cumulus, 1 = stratus.
const cloudTex = (seed) => texFrom(256, 128, (x, w, h) => {
    const stratus = seed === 1
    const base = h * (stratus ? 0.62 : 0.74)
    const lobes = stratus ? 5 : 7
    // Self-shadow pass first (#12874): every lobe drops a mauve shade
    // down-right of itself, so the mass has a shadow side and reads as
    // volume — the old single lit-lobe pass gave the underside band all
    // the shading work and the cloud still read as a flat sticker.
    for (let i = 0; i < lobes; i++) {
        const t = (i + 0.5) / lobes
        const cx = w * (0.08 + 0.84 * t + (groundRand(i, seed + 3) - 0.5) * 0.06)
        const bell = Math.sin(Math.PI * t) ** (stratus ? 0.6 : 1.1)
        const r = h * (stratus ? 0.3 : 0.24) * (0.45 + bell) * (0.75 + groundRand(i, seed + 5) * 0.5)
        const cy = base - r * (stratus ? 0.35 : 0.62)
        const sx = cx + r * 0.22, sy = cy + r * 0.26
        const gs = x.createRadialGradient(sx, sy, r * 0.1, sx, sy, r * 1.02)
        gs.addColorStop(0, 'rgba(126,98,122,0.85)')
        gs.addColorStop(0.7, 'rgba(126,98,122,0.4)')
        gs.addColorStop(1, 'rgba(126,98,122,0)')
        x.fillStyle = gs
        x.beginPath(); x.arc(sx, sy, r * 1.02, 0, 7); x.fill()
    }
    for (let i = 0; i < lobes; i++) {
        const t = (i + 0.5) / lobes
        const cx = w * (0.08 + 0.84 * t + (groundRand(i, seed + 3) - 0.5) * 0.06)
        const bell = Math.sin(Math.PI * t) ** (stratus ? 0.6 : 1.1)
        const r = h * (stratus ? 0.3 : 0.24) * (0.45 + bell) * (0.75 + groundRand(i, seed + 5) * 0.5)
        const cy = base - r * (stratus ? 0.35 : 0.62)
        const g = x.createRadialGradient(cx, cy, r * 0.15, cx, cy, r)
        g.addColorStop(0, 'rgba(255,244,228,0.95)')
        g.addColorStop(0.62, 'rgba(250,236,214,0.6)')
        g.addColorStop(1, 'rgba(250,236,214,0)')
        x.fillStyle = g
        x.beginPath(); x.arc(cx, cy, r, 0, 7); x.fill()
    }
    x.globalCompositeOperation = 'source-atop'
    // Underside shade: deeper mauve and starting higher than the old band,
    // so the shadow side survives the sprite's opacity over a bright sky.
    let g = x.createLinearGradient(0, base - h * 0.44, 0, base)
    g.addColorStop(0, 'rgba(104,78,106,0)')
    g.addColorStop(1, 'rgba(104,78,106,0.8)')
    x.fillStyle = g; x.fillRect(0, 0, w, base)
    // Crown on the LEFT flank: the dawn keys from the left horizon, so the
    // sun-lit side is the left, not the top — a top-lit crown reads overcast.
    g = x.createLinearGradient(0, 0, w * 0.75, 0)
    g.addColorStop(0, 'rgba(255,214,150,0.6)')
    g.addColorStop(1, 'rgba(255,214,150,0)')
    x.fillStyle = g; x.fillRect(0, 0, w, base - h * 0.2)
    x.globalCompositeOperation = 'destination-out'
    const fade = (x0, x1) => {
        const gg = x.createLinearGradient(x0, 0, x1, 0)
        gg.addColorStop(0, 'rgba(0,0,0,1)'); gg.addColorStop(1, 'rgba(0,0,0,0)')
        x.fillStyle = gg; x.fillRect(Math.min(x0, x1), 0, Math.abs(x1 - x0), h)
    }
    g = x.createLinearGradient(0, base - h * 0.06, 0, h)
    g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(0,0,0,1)')
    x.fillStyle = g; x.fillRect(0, base - h * 0.06, w, h)
    fade(0, w * 0.1); fade(w, w * 0.9)
    x.globalCompositeOperation = 'source-over'
})

const sparkTex = () => texFrom(32, 32, (x, w) => {
    const g = x.createRadialGradient(w / 2, w / 2, 1, w / 2, w / 2, w / 2)
    g.addColorStop(0, 'rgba(255,240,180,1)'); g.addColorStop(0.4, 'rgba(255,150,40,0.8)')
    g.addColorStop(1, 'rgba(255,80,0,0)')
    x.fillStyle = g; x.fillRect(0, 0, w, w)
})

// A code-generated vertical sky (docs/ART.md MODERN: skies have gradients).
// Canvas top = zenith, mid ≈ horizon band, bottom = haze below the deck.
const skyTex = () => texFrom(4, 256, (x, w, h) => {
    const g = x.createLinearGradient(0, 0, 0, h)
    // The visible sky band (0–45° elevation) maps to v≈[0.25,0.5] on the dome,
    // so the dawn has to live there: rich blue at the top of frame, gold hugging
    // the horizon. The old spread put the deep zenith above 45° — never seen —
    // and the pale #7d8ba6 mid-stop filled the frame (read overcast, not dawn).
    g.addColorStop(0.00, '#16305e')
    g.addColorStop(0.28, '#2a477c')
    g.addColorStop(0.36, '#4a6390')
    g.addColorStop(0.45, '#b98a70')
    g.addColorStop(0.50, '#f5c88f')
    g.addColorStop(0.56, '#dfa874')
    g.addColorStop(1.00, '#6b654e')
    x.fillStyle = g; x.fillRect(0, 0, w, h)
})

// Soft warm sun halo — additive bloom, hollow centre, haze falloff. The
// centre used to be white-hot, which saturated the frame where the sun
// BODY sits (#12924 gap 1): disc and bloom fused into one featureless
// blob with no limb. A warm, weaker centre lets the crisp disc read as a
// body against its own bloom; the haze falloff is unchanged.
const sunHaloTex = () => texFrom(128, 128, (x, w) => {
    const g = x.createRadialGradient(w / 2, w / 2, 2, w / 2, w / 2, w / 2)
    g.addColorStop(0.00, 'rgba(255,236,200,0.55)')
    g.addColorStop(0.18, 'rgba(255,206,140,0.45)')
    g.addColorStop(0.55, 'rgba(255,170,90,0.30)')
    g.addColorStop(1.00, 'rgba(255,140,60,0)')
    x.fillStyle = g; x.fillRect(0, 0, w, w)
})

// The sun's BODY (#12924 gap 1): the halo alone is a diffuse glow — the
// dawn key had no visible source at 15° elevation, its bright centre
// washing into the gold horizon band. A crisp white-hot disc with a warm
// limb (steep falloff, so the edge reads as a body against the halo's
// bloom), original code-generated art; the halo sprite around it is the
// bloom. ~3.4° of arc at the halo's distance: readable at 720p, still a
// stylised dawn sun, not a scale model.
const sunCoreTex = () => texFrom(128, 128, (x, w) => {
    const g = x.createRadialGradient(w / 2, w / 2, 1, w / 2, w / 2, w / 2)
    g.addColorStop(0.00, 'rgba(255,253,246,1)')
    g.addColorStop(0.30, 'rgba(255,248,228,1)')
    g.addColorStop(0.40, 'rgba(255,230,180,0.95)')
    g.addColorStop(0.46, 'rgba(255,204,140,0.60)')
    g.addColorStop(0.62, 'rgba(255,176,100,0.22)')
    g.addColorStop(1.00, 'rgba(255,150,70,0)')
    x.fillStyle = g; x.fillRect(0, 0, w, w)
})

// Lighten/darken a hex colour by d (canvas + THREE both take '#rrggbb').
const shadeHex = (hex, d) => {
    const s = typeof hex === 'string' ? hex : `#${hex.toString(16).padStart(6, '0')}`
    const n = parseInt(s.slice(1), 16)
    const c = (v) => Math.max(0, Math.min(255, v + d)).toString(16).padStart(2, '0')
    return `#${c((n >> 16) & 255)}${c((n >> 8) & 255)}${c(n & 255)}`
}

// Doped-fabric wing/tail skin (docs/ART.md MODERN: no flat fills on the
// airframe). Canvas top = trailing edge, bottom = leading edge (the +y face
// of a BoxGeometry maps v=1 to -z). Chordwise light (LE catches the sun),
// spanwise tip shading, one sheen band, rib lines running spanwise with a
// lit ridge under each, an aileron hinge seam near the TE, LE/TE edge
// pinstripes, wrinkle stipple.
// marks: 'roundel' = the scout's original insignia per wing half; 'bands' =
// charcoal tip bands + LE pinstripe on the bandits; 'none' = tail fabric.
const fabricTex = (faction, keep, { w = 512, h = 128, ribs = 5, marks = 'roundel' } = {}) => {
    const base = faction === 0 ? '#9c8a54' : '#5c6250'
    return keep(texFrom(w, h, (x) => {
        const g = x.createLinearGradient(0, 0, 0, h)
        g.addColorStop(0, shadeHex(base, -34))
        g.addColorStop(0.55, base)
        g.addColorStop(1, shadeHex(base, 26))
        x.fillStyle = g; x.fillRect(0, 0, w, h)
        const sg = x.createLinearGradient(0, 0, w, 0)
        sg.addColorStop(0, 'rgba(18,14,8,0.34)')
        sg.addColorStop(0.16, 'rgba(18,14,8,0)')
        sg.addColorStop(0.84, 'rgba(18,14,8,0)')
        sg.addColorStop(1, 'rgba(18,14,8,0.34)')
        x.fillStyle = sg; x.fillRect(0, 0, w, h)
        const sh = x.createLinearGradient(0, h * 0.30, 0, h * 0.66)
        sh.addColorStop(0, 'rgba(255,250,225,0)')
        sh.addColorStop(0.5, 'rgba(255,250,225,0.16)')
        sh.addColorStop(1, 'rgba(255,250,225,0)')
        x.fillStyle = sh; x.fillRect(0, 0, w, h)
        // Ribs thick enough to survive the mip chain at chase distance (#6867):
        // dark station line with a lit ridge under each.
        x.lineWidth = 2.6
        for (let i = 1; i <= ribs; i++) {
            const y = (h * i) / (ribs + 1)
            x.strokeStyle = 'rgba(28,22,12,0.6)'
            x.beginPath(); x.moveTo(0, y); x.lineTo(w, y); x.stroke()
            x.strokeStyle = 'rgba(255,246,214,0.26)'
            x.beginPath(); x.moveTo(0, y + 2.6); x.lineTo(w, y + 2.6); x.stroke()
        }
        // Aileron hinge seam near the TE, then LE/TE edge pinstripes so the
        // planform keeps a hard outline when the wing is a few px on screen.
        x.strokeStyle = 'rgba(28,22,12,0.55)'; x.lineWidth = 3
        x.beginPath(); x.moveTo(0, h * 0.2); x.lineTo(w, h * 0.2); x.stroke()
        x.fillStyle = 'rgba(24,18,10,0.5)'
        x.fillRect(0, h - 4, w, 4)
        x.fillStyle = 'rgba(24,18,10,0.4)'
        x.fillRect(0, 0, w, 3)
        if (marks === 'roundel') {
            // Big enough to survive mip minification at chase-cam distance:
            // dark outline, saturated red ring, thin ivory, red boss.
            const R = h * 0.46
            for (const cx of [w * 0.25, w * 0.75]) {
                x.beginPath(); x.arc(cx, h * 0.5, R, 0, 7); x.fillStyle = 'rgba(22,16,9,0.85)'; x.fill()
                x.beginPath(); x.arc(cx, h * 0.5, R * 0.94, 0, 7); x.fillStyle = '#b23b28'; x.fill()
                x.beginPath(); x.arc(cx, h * 0.5, R * 0.58, 0, 7); x.fillStyle = '#f4eeda'; x.fill()
                x.beginPath(); x.arc(cx, h * 0.5, R * 0.32, 0, 7); x.fillStyle = '#b23b28'; x.fill()
            }
        } else if (marks === 'bands') {
            x.fillStyle = 'rgba(24,24,22,0.95)'
            x.fillRect(0, 0, w * 0.13, h)
            x.fillRect(w * 0.87, 0, w * 0.13, h)
            x.fillStyle = 'rgba(20,20,18,0.7)'
            x.fillRect(0, h - 5, w, 3)
        }
        for (let i = 0; i < 320; i++) {
            const px = groundRand(i, 131 + faction) * w, py = groundRand(i, 149 + faction) * h
            const light = groundRand(i, 163) > 0.5
            x.fillStyle = light ? 'rgba(255,248,220,0.10)' : 'rgba(24,18,10,0.12)'
            x.fillRect(px, py, 1 + groundRand(i, 173), 1)
        }
    }))
}

// Fuselage side skin: shoulder light, belly dark, one sheen band, four frame
// lines with rivet dots. Canvas left = nose on the +x face (mirrored on -x;
// the frames read symmetric either way).
const fuselageTex = (faction, keep) => {
    const base = faction === 0 ? '#b8a06a' : '#686e5a'
    return keep(texFrom(256, 96, (x, w, h) => {
        const g = x.createLinearGradient(0, 0, 0, h)
        g.addColorStop(0, shadeHex(base, 18))
        g.addColorStop(0.55, base)
        g.addColorStop(1, shadeHex(base, -30))
        x.fillStyle = g; x.fillRect(0, 0, w, h)
        const sh = x.createLinearGradient(0, h * 0.16, 0, h * 0.44)
        sh.addColorStop(0, 'rgba(255,250,225,0)')
        sh.addColorStop(0.5, 'rgba(255,250,225,0.12)')
        sh.addColorStop(1, 'rgba(255,250,225,0)')
        x.fillStyle = sh; x.fillRect(0, 0, w, h)
        for (const u of [0.22, 0.42, 0.62, 0.82]) {
            const px = w * u
            x.strokeStyle = 'rgba(28,22,12,0.5)'; x.lineWidth = 2
            x.beginPath(); x.moveTo(px, 0); x.lineTo(px, h); x.stroke()
            x.fillStyle = 'rgba(28,22,12,0.5)'
            for (let i = 1; i < 6; i++) x.fillRect(px - 1.5, (h * i) / 6 - 1, 3, 3)
        }
        for (let i = 0; i < 140; i++) {
            const px = groundRand(i, 181 + faction) * w, py = groundRand(i, 197 + faction) * h
            x.fillStyle = groundRand(i, 211) > 0.5 ? 'rgba(255,248,220,0.08)' : 'rgba(24,18,10,0.10)'
            x.fillRect(px, py, 1, 1)
        }
    }))
}

function buildBiplane(faction, keep) {
    const g = new THREE.Group()
    const body = faction === 0 ? 0xb8a06a : 0x686e5a
    const trim = faction === 0 ? 0xa03126 : 0x2b2b2b
    const wood = 0x6b4a26
    const wingCol = faction === 0 ? 0x9c8a54 : 0x5c6250
    // Phong, not Lambert: the airframe must take the key light's specular the
    // way sky and ground do (docs/ART.md MODERN).
    // Dawn floor (#7994's law, applied to the airframe): the 23° key gives a
    // lit surface ~26% N·L, so fabric cannot carry the look on the key alone —
    // the fields are PAINTED by the dawn palette, not lit by it, and the
    // airframe was the last lit object left, so it read as a black blob at
    // chase distance (#10051). The emissive floor is the same #ffc890
    // multiplier the ground wears: dawn brightness from every angle, with the
    // key's shading and spec on top of it, never a flat fill.
    const mat = (c, o = {}) => new THREE.MeshPhongMaterial({
        color: c, shininess: o.shin ?? 12, specular: o.spec ?? 0x14120c,
        ...(o.map ? { map: o.map } : null), ...(o.extra || null),
        ...(o.emi != null ? {
            emissive: o.emissive ?? 0xffc890, emissiveIntensity: o.emi,
            ...(o.map ? { emissiveMap: o.map } : null),
        } : null),
    })
    const wingSkin = fabricTex(faction, keep, { w: 512, h: 128, ribs: 5, marks: faction === 0 ? 'roundel' : 'bands' })
    const tailSkin = fabricTex(faction, keep, { w: 256, h: 96, ribs: 3, marks: 'none' })
    const fusSkin = fuselageTex(faction, keep)
    const wingTop = mat(0xffffff, { map: wingSkin, shin: 30, spec: 0x2e2a1c, emi: 0.55 })
    const wingSide = mat(wingCol, { shin: 18, emi: 0.4 })
    const fusSide = mat(0xffffff, { map: fusSkin, shin: 22, spec: 0x26221a, emi: 0.55 })
    /* Rounded-tip planform: an extruded Shape with semicircular ends. BoxGeometry
       wings read as planks at chase distance (#5732). ExtrudeGeometry emits
       shape-space UVs, so they are remapped to 0..1 or the fabric smears; caps
       are material group 0, side walls group 1 (wingSide is untextured, so its
       UVs don't matter). Trade-off: both caps share wingTop — the underside
       carries the roundels, accepted for the silhouette. */
    const planform = (halfSpan, halfChord, thick) => {
        const sh = new THREE.Shape()
        sh.moveTo(-halfSpan + halfChord, -halfChord)
        sh.lineTo(halfSpan - halfChord, -halfChord)
        sh.absarc(halfSpan - halfChord, 0, halfChord, -Math.PI / 2, Math.PI / 2, false)
        sh.lineTo(-halfSpan + halfChord, halfChord)
        sh.absarc(-halfSpan + halfChord, 0, halfChord, Math.PI / 2, Math.PI * 1.5, false)
        const geo = new THREE.ExtrudeGeometry(sh, {
            depth: thick, bevelEnabled: true, bevelThickness: 0.02, bevelSize: 0.02,
            bevelSegments: 1, curveSegments: 10,
        })
        geo.rotateX(-Math.PI / 2)
        geo.translate(0, thick / 2, 0)
        const uv = geo.attributes.uv
        for (let i = 0; i < uv.count; i++) {
            uv.setXY(i, (uv.getX(i) + halfSpan) / (2 * halfSpan), (uv.getY(i) + halfChord) / (2 * halfChord))
        }
        uv.needsUpdate = true
        return geo
    }
    // Widened fuselage: 0.55 wide against an 8-wide span read as a stub (#5732).
    const fus = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.72, 3.4), [
        fusSide, fusSide, mat(shadeHex(body, 12), { shin: 16, emi: 0.32 }), mat(shadeHex(body, -32), { shin: 8, emi: 0.2 }),
        mat(shadeHex(body, -6), { emi: 0.28 }), mat(shadeHex(body, -6), { emi: 0.28 }),
    ])
    // The dark cluster wears the dawn floor too (#12874 gap 2): #10051 lit the
    // wings and fuselage skins, but the nose block, firewall, coaming, helmet
    // and prop blades kept their void albedo — at chase distance the middle of
    // the airframe read as a black mass inside an otherwise dawn-lit frame.
    const nose = new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.7, 0.7), mat(0x3a3a3a, { shin: 46, spec: 0x4a4a4a, emi: 0.2 }))
    nose.position.set(0, 0.05, 1.9)
    // Cockpit: coaming, glass canopy, windscreen, pilot helmet — no more black
    // lump on the spine.
    const coaming = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.16, 0.66), mat(shadeHex(body, -40), { shin: 10, emi: 0.22 }))
    coaming.position.set(0, 0.4, -0.2)
    const glass = new THREE.Mesh(
        new THREE.SphereGeometry(0.24, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2),
        mat(0xa8c4d4, { shin: 110, spec: 0xd8ecf4, extra: { transparent: true, opacity: 0.5 } }),
    )
    glass.scale.set(1.05, 0.8, 1.6)
    glass.position.set(0, 0.46, -0.2)
    const screen = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.02, 0.2), mat(0xcfe0ea, { shin: 90, spec: 0xe8f4fa }))
    screen.rotation.x = -0.55
    screen.position.set(0, 0.5, 0.14)
    const helmet = new THREE.Mesh(new THREE.SphereGeometry(0.085, 10, 8), mat(0x4a3220, { shin: 20, emi: 0.25 }))
    helmet.position.set(0, 0.48, -0.26)
    const wing = (y, s) => {
        const w = new THREE.Mesh(planform(4 * s, 0.775 * s, 0.14), [wingTop, wingSide])
        w.position.set(0, y, 0.2)
        return w
    }
    const tail = new THREE.Mesh(planform(1.25, 0.4, 0.1),
        [mat(0xffffff, { map: tailSkin, shin: 26, spec: 0x2a2618, emi: 0.55 }), wingSide])
    tail.position.set(0, 0, -1.7)
    // Fin + rudder enlarged: the old 0.7×0.8 plate vanished at chase distance.
    const rudder = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.85, 0.95), mat(trim, { shin: 20, emi: 0.3 }))
    rudder.position.set(0, 0.34, -1.78)
    // Dark engine firewall plate behind the nose block (was misnamed 'stab').
    const firewall = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.72, 0.7), mat(0x3a3a3a, { shin: 30, emi: 0.2 }))
    firewall.position.set(0, 0.05, 1.75)
    const prop = new THREE.Group()
    for (const sgn of [1, -1]) {
        const b = new THREE.Mesh(new THREE.BoxGeometry(0.16, 2.4, 0.06), mat(wood, { shin: 22, spec: 0x241a0e, emi: 0.2 }))
        b.rotation.z = sgn * Math.PI / 2
        prop.add(b)
    }
    prop.position.set(0, 0.05, 2.35)
    const spinner = new THREE.Mesh(new THREE.ConeGeometry(0.15, 0.34, 12), mat(trim, { shin: 40, spec: 0x505050 }))
    spinner.rotation.x = Math.PI / 2
    spinner.position.set(0, 0.05, 2.42)
    // Translucent prop-blur disc: the two-blade prop strobes to nothing at
    // chase-cam frame rates; the disc keeps the arc read (#5732). The wash is
    // a radial alpha, not a flat coin (#12936): a uniform 14% disc has a hard
    // circular rim, and from the chase cam the airframe cuts that rim, so the
    // leftover arc read as a soft dark half-disc smudge under the belly — an
    // artifact, not a prop. Hole at the spinner, soft band at mid radius,
    // alpha to zero before the rim: no boundary left to read as a coin.
    // #12948 gap 1: at #12936's strength the wash died against the dawn floor
    // (peak alpha 0.6*0.18 = 0.11) and nothing moved inside it, so at chase
    // distance the nose read prop-less. The band is stronger now (peak
    // 0.8*0.26 = 0.21, rim still zero — no coin edge returns) and a swirl
    // layer of three soft arc streaks turns below the strobe floor, so the
    // eye locks motion instead of a static smudge.
    const blurTex = keep(texFrom(128, 128, (x, w) => {
        const g = x.createRadialGradient(w / 2, w / 2, w * 0.1, w / 2, w / 2, w * 0.5)
        g.addColorStop(0, 'rgba(36,28,18,0)')
        g.addColorStop(0.45, 'rgba(36,28,18,0.8)')
        g.addColorStop(0.78, 'rgba(36,28,18,0.42)')
        g.addColorStop(1, 'rgba(36,28,18,0)')
        x.fillStyle = g
        x.fillRect(0, 0, w, w)
    }))
    // Two-pass arc strokes (wide faint + narrow brighter, round caps): the
    // streaks have soft edges, so turning them never aliases into spokes.
    const swirlTex = keep(texFrom(128, 128, (x, w) => {
        for (const [lw, al] of [[0.11, 0.2], [0.05, 0.42]]) {
            x.strokeStyle = `rgba(36,28,18,${al})`
            x.lineWidth = w * lw
            x.lineCap = 'round'
            for (let i = 0; i < 3; i++) {
                const a0 = (i * Math.PI * 2) / 3
                x.beginPath()
                x.arc(w / 2, w / 2, w * 0.32, a0 - 0.55, a0 + 0.55)
                x.stroke()
            }
        }
    }))
    const blurGeo = new THREE.CircleGeometry(1.28, 26)
    const blur = new THREE.Mesh(
        blurGeo,
        new THREE.MeshBasicMaterial({ map: blurTex, transparent: true, opacity: 0.26, side: THREE.DoubleSide, depthWrite: false }),
    )
    blur.position.set(0, 0.05, 2.38)
    const swirl = new THREE.Mesh(
        blurGeo,
        new THREE.MeshBasicMaterial({ map: swirlTex, transparent: true, opacity: 0.5, side: THREE.DoubleSide, depthWrite: false }),
    )
    swirl.position.set(0, 0.05, 2.4)
    g.add(fus, nose, coaming, glass, screen, helmet, wing(1.15, 1), wing(-0.5, 0.92), tail, rudder, firewall, prop, spinner, blur, swirl)
    for (const sx of [2.6, 1.3, -1.3, -2.6]) {
        const strut = new THREE.Mesh(new THREE.BoxGeometry(0.1, 1.7, 0.1), mat(wood, { shin: 14, emi: 0.3 }))
        strut.position.set(sx, 0.35, 0.2)
        g.add(strut)
    }
    // Crossed bracing wires in the four bays between struts; the centre bay is
    // left open because a wire there would cross the cockpit. Radius 0.02 and
    // a dull finish: at 0.013 + high spec the wires aliased to dotted noise
    // at chase distance (#6867).
    const wireGeo = new THREE.CylinderGeometry(0.02, 0.02, 2.17, 4)
    const wireMat = mat(0x2e2920, { shin: 18, spec: 0x2a261e })
    for (const bx of [1.95, 0.85, -0.85, -1.95]) {
        for (const dir of [1, -1]) {
            const w = new THREE.Mesh(wireGeo, wireMat)
            w.position.set(bx, 0.32, 0.2)
            w.rotation.x = dir * 0.8
            g.add(w)
        }
    }
    const band = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.8, 0.3), mat(trim, { shin: 24 }))
    band.position.set(0, 0.02, -1.1)
    g.add(band)
    g.userData.prop = prop
    g.userData.swirl = swirl
    return g
}

const DogfightGame = () => {
    const stageRef = useRef(null)
    const [screen, setScreen] = useState('attract')
    const [paused, setPaused] = useState(false)
    const [end, setEnd] = useState(null)
    // #11230 gap 2: at phone portrait (390x844) the HUD row overflowed — the
    // mission box clipped off the right edge, the BELT and FUEL boxes sat on
    // top of each other, and the WATCH pill covered the FUEL box. Below 640px
    // the columns go compact: dials 64px, the mission box wraps to its own
    // row, and the right column drops below the pill band (pill bottom 7.5rem
    // plus the 8rem watch toast) so nothing clips and nothing overlaps.
    const [compact, setCompact] = useState(() => window.matchMedia('(max-width: 640px)').matches)
    useEffect(() => {
        const mq = window.matchMedia('(max-width: 640px)')
        const on = () => setCompact(mq.matches)
        mq.addEventListener('change', on)
        return () => mq.removeEventListener('change', on)
    }, [])
    const [watching, setWatching] = useState(false) // #1637 WATCH: dogfightcheck's pilot flies the scout
    const watchingRef = useRef(false)
    const screenRef = useRef('attract')
    const pausedRef = useRef(false)
    const overAtRef = useRef(0)
    // #11205 scout: the win card's NEXT PATROL button calls through here —
    // the effect closure owns startPlay, the JSX owns the button.
    const advanceRef = useRef(null)
    const setMode = useCallback((m) => { screenRef.current = m; setScreen(m) }, [])
    const hudRef = useRef({})
    const setHud = (k) => (el) => { hudRef.current[k] = el }

    useEffect(() => {
        const wrap = stageRef.current
        if (!wrap) return undefined
        const LITE = new URLSearchParams(location.search).has('lite')
        const canvas = document.createElement('canvas')
        canvas.dataset.dogStage = '1'
        canvas.className = 'block w-full h-full'
        canvas.style.touchAction = 'none'
        wrap.appendChild(canvas)

        const renderer = new THREE.WebGLRenderer({
            canvas, antialias: !LITE, alpha: false, powerPreference: 'high-performance',
            preserveDrawingBuffer: !!import.meta.env.DEV,
        })
        renderer.outputColorSpace = THREE.SRGBColorSpace
        renderer.setPixelRatio(LITE ? 1 : Math.min(window.devicePixelRatio || 1, 2))
        MAX_ANISO = Math.min(8, renderer.capabilities.getMaxAnisotropy())

        const scene = new THREE.Scene()
        scene.background = new THREE.Color(0xf5c88f)
        // Dawn haze: dense enough that the far ground melts into the sky's
        // horizon band (fog color = the dome's #f5c88f stop) instead of cutting
        // a hard seam. Engagement ranges (<500) stay under ~8% fog.
        scene.fog = new THREE.FogExp2(0xf5c88f, 0.00072)
        const camera = new THREE.PerspectiveCamera(72, 1, 0.5, 2600)
        scene.add(camera)
        // Dawn patrol: a 23° amber key from the left horizon (the look page's
        // light), against a cool sky-ambient so shadows stay blue, not mud.
        const sun = new THREE.DirectionalLight(0xffb46a, 2.9)
        // The look page's "amber sun low off the left wing" has to be IN the
        // frame: the scout spawns yaw 0 (fwd = +z) and the chase cam looks
        // down its tail, so screen-left is +x and the visible horizon band is
        // ~±52° of azimuth (72° vfov at 16:9). The old (-240, 70, +100) sat
        // 67° to screen-right — outside the fov — so the promised sun never
        // appeared and the aircraft read flat against its own dawn sky.
        // #12924 gap 1: at 34° azimuth / 15° elevation the sun body (and its
        // halo) landed BEHIND the left instrument column — the dawn key had a
        // source off screen of the HUD, unreadable at the default chase view.
        // 30° azimuth / 23° elevation puts the disc in the open sky wedge
        // above the panel tops, left of the DAWN PATROL chip: still low off
        // the left wing, still raking the cam-facing left flank, now with a
        // readable body (sunCoreTex) instead of a bleed between gauges.
        sun.position.set(185, 157, 320)
        // Horizon bounce (#12874 gap 2): the key rakes the front-left, but the
        // chase cam sees the plane's REAR and left flank — faces the 23° key
        // gives ~0 N·L — so the airframe that should carry the dawn read as a
        // grey-brown mass. The look page's gold horizon fog is a light source
        // too: a weak gold bounce off the left-rear horizon puts dawn on every
        // chase-visible face without touching the key's modeling. Ground,
        // clouds and sky are unlit (Basic materials / sprites), so only the
        // airframes answer it.
        const bounce = new THREE.DirectionalLight(0xf5c88f, 1.05)
        bounce.position.set(150, 26, -210)
        scene.add(sun, bounce, new THREE.HemisphereLight(0x9db4d4, 0x514634, 0.5))

        const disposables = []
        const keep = (o) => { disposables.push(o); return o }

        // Gradient sky dome (BackSide, unfogged) so the horizon carries depth
        // instead of a flat fill — the single biggest MODERN fidelity lift here.
        const skyDome = new THREE.Mesh(
            keep(new THREE.SphereGeometry(2560, 32, 16)),
            keep(new THREE.MeshBasicMaterial({ map: keep(skyTex()), side: THREE.BackSide, fog: false, depthWrite: false })),
        )
        scene.add(skyDome)
        // A visible sun where the key light actually comes from, for direction.
        const halo = new THREE.Sprite(new THREE.SpriteMaterial({
            map: keep(sunHaloTex()), transparent: true, depthWrite: false,
            blending: THREE.AdditiveBlending, opacity: 0.9, fog: false,
        }))
        const sunDir = sun.position.clone().normalize().multiplyScalar(2300)
        halo.position.copy(sunDir); halo.scale.set(620, 620, 1)
        halo.renderOrder = 1
        scene.add(halo)
        // The sun's body on top of the bloom (#12924 gap 1): same
        // azimuth/elevation as the key light, a crisp disc so the dawn
        // has a visible source and not only a glow. Additive over the
        // halo's centre; renderOrder keeps it above the bloom's falloff.
        const sunCore = new THREE.Sprite(new THREE.SpriteMaterial({
            map: keep(sunCoreTex()), transparent: true, depthWrite: false,
            blending: THREE.AdditiveBlending, opacity: 1, fog: false,
        }))
        sunCore.position.copy(sunDir)
        sunCore.scale.set(300, 300, 1)
        sunCore.renderOrder = 2
        scene.add(sunCore)

        const gTex = keep(groundTex())
        gTex.wrapS = gTex.wrapT = THREE.RepeatWrapping
        // 7x over 2600 m = ~371 m per 1024 px tile: half the repetition of the
        // old 14x and ~46 m parcels instead of ~31 m.
        gTex.repeat.set(7, 7)
        // Grazing-angle ground is where mipmaps blur detail to felt; max
        // anisotropy keeps the patchwork legible out to the horizon (as Beezee).
        gTex.anisotropy = renderer.capabilities.getMaxAnisotropy()
        // Unlit ground: the plane is flat, so a lit material applies ONE
        // uniform factor everywhere — with the 23° key at ~26% N·L that factor
        // is ambient-only, and it crushed the painted patchwork into a dark
        // olive carpet (#7994). The fields are painted BY the dawn palette
        // instead of lit by it; fog still bands the horizon, sky still keys.
        // The warm tint is that dawn in the material: the low amber key's
        // multiplier on the albedo, so fields read gold-warm, not cool olive.
        const ground = new THREE.Mesh(new THREE.PlaneGeometry(2600, 2600), new THREE.MeshBasicMaterial({ map: gTex, color: 0xffc890 }))
        ground.rotation.x = -Math.PI / 2
        scene.add(ground)

        // Two cumulus skins, per-cloud tilt/opacity/scale: a sky of identical
        // stretched blobs reads as wallpaper (the smear this replaces).
        // DECKS (#12874): the look page promises "cloud decks with mauve
        // undersides"; the old scatter gave every sprite its own altitude, so
        // no deck ever read and the mauve stayed a grey smear. Three altitude
        // bands, each an arc of chained sprites around the play space at its
        // own radius — from any heading a deck is a line across the sky, and
        // the far decks haze in the fog, which is the depth cue the scatter
        // never had.
        const cTexs = [keep(cloudTex(0)), keep(cloudTex(1))]
        const DECKS = [
            { y: 190, r: 520, step: 0.26, n: 12, th0: 0.4 },  // low deck: the climb punches through it
            { y: 305, r: 700, step: 0.21, n: 10, th0: 2.5 },  // mid deck: the chain across the view
            { y: 440, r: 880, step: 0.17, n: 8, th0: 4.4 },   // high wisps: stratus skin, hazed
        ]
        let ci = 0
        for (const d of DECKS) {
            const n = LITE ? Math.max(3, Math.round((d.n * 14) / 30)) : d.n
            for (let j = 0; j < n; j++, ci++) {
                const stratus = d.y > 400 || j % 4 === 3
                const s = new THREE.Sprite(new THREE.SpriteMaterial({
                    map: cTexs[stratus ? 1 : 0], transparent: true,
                    opacity: 0.62 + groundRand(ci, 99) * 0.28, depthWrite: false,
                }))
                s.material.rotation = (groundRand(ci, 97) - 0.5) * 0.16
                const sc = 120 + ((ci * 71) % 160) + (d.y > 400 ? 40 : 0)
                s.scale.set(sc, sc * (stratus ? 0.38 : 0.5), 1)
                const th = d.th0 + j * d.step + (groundRand(ci, 91) - 0.5) * 0.06
                const R = d.r + (groundRand(ci, 92) - 0.5) * 120
                s.position.set(Math.cos(th) * R, d.y + (groundRand(ci, 93) - 0.5) * 36, Math.sin(th) * R)
                scene.add(s)
            }
        }

        const scout = buildBiplane(0, keep)
        const bandits = [buildBiplane(1, keep), buildBiplane(1, keep), buildBiplane(1, keep)]
        scene.add(scout, ...bandits)

        // heat lives in the world, not just on the tape: the breech glows as
        // the barrel reddens and, past redline, throws cooling wisps off the
        // shroud. A pilot glancing at the aircraft mid-merge sees the gun die.
        const glow = new THREE.Sprite(new THREE.SpriteMaterial({
            map: keep(sparkTex()), transparent: true, depthWrite: false,
            blending: THREE.AdditiveBlending, opacity: 0,
        }))
        glow.position.set(0, 0.05, 2.75)
        scout.add(glow)

        const smokeTex = keep(texFrom(64, 64, (x, w) => {
            const g = x.createRadialGradient(w / 2, w / 2, 2, w / 2, w / 2, w / 2)
            g.addColorStop(0, 'rgba(70,66,60,0.55)'); g.addColorStop(0.6, 'rgba(60,58,54,0.28)')
            g.addColorStop(1, 'rgba(60,58,54,0)')
            x.fillStyle = g; x.fillRect(0, 0, w, w)
        }))
        const puffs = []
        // #13152: the budget grew with the emitters — a burning wreck's trail
        // and a crash column are sustained users, and the graceful cap (early
        // return) is the safety, not the design point.
        const PUFF_MAX = 72
        const spawnPuff = (x, y, z, sc, opt) => {
            if (puffs.length >= PUFF_MAX) return
            const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: smokeTex, transparent: true, depthWrite: false, opacity: opt?.opacity ?? 0.5 }))
            if (opt?.color !== undefined) s.material.color.set(opt.color)
            s.position.set(x, y, z); s.scale.set(sc, sc, 1)
            scene.add(s); puffs.push({
                s, t: 0, op: opt?.opacity ?? 0.5,
                life: opt?.life ?? (1.1 + ((puffs.length * 7) % 5) / 10), grow: sc * 3.2,
                rise: opt?.rise ?? 0, dx: opt?.dx ?? 0, dz: opt?.dz ?? 0,
                tag: opt?.tag,
            })
        }

        // Wound wisps ride the airframe (#11230). A world-space trail sweeps
        // past the chase camera in a fifth of a second and reads as nothing
        // from the pilot's own seat, so two sprites stay glued to the tail
        // and pulse with the crosses left; the world trail still carries the
        // story through banks and from outside.
        const wound = [0, 1].map((i) => {
            const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: smokeTex, transparent: true, depthWrite: false, opacity: 0 }))
            s.position.set(i ? -1.15 : 1.15, 0.15, -2.2)
            s.scale.set(2.4, 2.4, 1)
            scout.add(s)
            return s
        })

        // tracers: one Points cloud + one streak cloud per faction, recycled
        // from the sim's bullets. The art pass (#12375) found the old form —
        // an attenuated 2.4px point per bullet — invisible at the chase cam:
        // sub-pixel dots that additive gold washed out against the dawn sky,
        // so the look page's "streams that arc with the sight picture" never
        // arrived. Each bullet now drags a billboarded streak along its own
        // velocity (14 m at the 400 m/s muzzle, ~0.6 m wide so it survives
        // distance) and carries a screen-constant head bead. WebGL lines are
        // 1px and died on the horizon, hence quads, not LineSegments.
        const MAXB = 160
        const TRAIL_T = 0.035 // s of trail — the streak a tracer leaves in the eye
        const TRAIL_W = 0.55 // half-width in m — the streak's body at distance (~2px at a 300 m merge)
        const mkTracers = (color) => {
            const geo = keep(new THREE.BufferGeometry())
            const pos = new Float32Array(MAXB * 3)
            geo.setAttribute('position', new THREE.BufferAttribute(pos, 3))
            const pts = new THREE.Points(geo, keep(new THREE.PointsMaterial({
                size: 8, map: keep(sparkTex()), transparent: true, depthWrite: false,
                sizeAttenuation: false,
                blending: THREE.AdditiveBlending, color, fog: false, // light source: the aerial haze must not dull the streams that show where bandits are
            })))
            pts.frustumCulled = false
            scene.add(pts)
            const qgeo = keep(new THREE.BufferGeometry())
            const qpos = new Float32Array(MAXB * 12)
            qgeo.setAttribute('position', new THREE.BufferAttribute(qpos, 3))
            const qidx = new Uint16Array(MAXB * 6)
            for (let i = 0; i < MAXB; i++) {
                const v = i * 4
                qidx[i * 6] = v; qidx[i * 6 + 1] = v + 1; qidx[i * 6 + 2] = v + 2
                qidx[i * 6 + 3] = v; qidx[i * 6 + 4] = v + 2; qidx[i * 6 + 5] = v + 3
            }
            qgeo.setIndex(new THREE.BufferAttribute(qidx, 1))
            const quads = new THREE.Mesh(qgeo, keep(new THREE.MeshBasicMaterial({
                // solid gold body, not additive: a stream aimed away from the
                // cam crosses the pale horizon band, where additive washes to
                // nothing — the body must carry its own colour, the head bead
                // (additive spark) carries the glow.
                transparent: true, opacity: 0.9, depthWrite: false, side: THREE.DoubleSide,
                color, fog: false,
            })))
            quads.frustumCulled = false
            scene.add(quads)
            return { geo, pos, qgeo, qpos, pts, quads }
        }
        const T0 = mkTracers(0xffd76a)
        const T1 = mkTracers(0xff5a3c)
        const _axis = new THREE.Vector3(), _view = new THREE.Vector3(), _side = new THREE.Vector3(), _mid = new THREE.Vector3()
        const paintTracers = (t, bullets, faction) => {
            let n = 0
            for (const b of bullets) {
                if (b.faction !== faction || n >= MAXB) continue
                const i3 = n * 3, i12 = n * 12
                t.pos[i3] = b.x; t.pos[i3 + 1] = b.y; t.pos[i3 + 2] = b.z
                // head at the bullet, tail dragged back along the velocity;
                // the quad faces the camera so the streak keeps its width
                const tx = b.x - b.vx * TRAIL_T, ty = b.y - b.vy * TRAIL_T, tz = b.z - b.vz * TRAIL_T
                _axis.set(tx - b.x, ty - b.y, tz - b.z).normalize()
                _mid.set((b.x + tx) / 2, (b.y + ty) / 2, (b.z + tz) / 2)
                _view.copy(camera.position).sub(_mid)
                _side.crossVectors(_axis, _view)
                // edge-on stream (fired straight along the view): the cross
                // product collapses, so fall back to a horizontal side — the
                // bead chain still reads, but the body keeps some width
                if (_side.lengthSq() < 1e-6) { _side.set(-_axis.z, 0, _axis.x); if (_side.lengthSq() < 1e-6) _side.set(1, 0, 0) }
                _side.normalize().multiplyScalar(TRAIL_W)
                const o = i12
                t.qpos[o] = b.x + _side.x; t.qpos[o + 1] = b.y + _side.y; t.qpos[o + 2] = b.z + _side.z
                t.qpos[o + 3] = b.x - _side.x; t.qpos[o + 4] = b.y - _side.y; t.qpos[o + 5] = b.z - _side.z
                t.qpos[o + 6] = tx - _side.x; t.qpos[o + 7] = ty - _side.y; t.qpos[o + 8] = tz - _side.z
                t.qpos[o + 9] = tx + _side.x; t.qpos[o + 10] = ty + _side.y; t.qpos[o + 11] = tz + _side.z
                n++
            }
            for (let i = n; i < MAXB; i++) {
                t.pos[i * 3 + 1] = -9999
                const o = i * 12
                for (let k = 0; k < 4; k++) { t.qpos[o + k * 3] = 0; t.qpos[o + k * 3 + 1] = -9999; t.qpos[o + k * 3 + 2] = 0 }
            }
            t.geo.attributes.position.needsUpdate = true
            t.qgeo.attributes.position.needsUpdate = true
            t.pts.visible = n > 0
            t.quads.visible = n > 0
        }

        // muzzle bloom: the stream's other half of the look page's promise —
        // a spark at the muzzle on every shot, gold for the scout, red for
        // the bandits, gone in two frames. Spawned from the shot event's own
        // bullet, so the flash sits where the stream begins.
        const flashes = []
        const FLASH_MAX = 24
        const flashTex = keep(sparkTex())
        const spawnFlash = (x, y, z, color) => {
            if (flashes.length >= FLASH_MAX) return
            const s = new THREE.Sprite(new THREE.SpriteMaterial({
                map: flashTex, transparent: true, depthWrite: false,
                blending: THREE.AdditiveBlending, color, opacity: 0.95,
            }))
            s.position.set(x, y, z); s.scale.set(2.6, 2.6, 1)
            scene.add(s)
            flashes.push({ s, t: 0 })
        }

        const booms = []
        const spawnBoom = (x, y, z) => {
            const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: cTexTint, transparent: true, depthWrite: false }))
            s.position.set(x, y, z); s.scale.set(4, 4, 1)
            scene.add(s)
            booms.push({ s, t: 0 })
        }
        const cTexTint = keep(sparkTex())

        // #13152 — the ground's answer to the kill fall. The sim announces the
        // fall (wreck, deadT 20) and the landing (impact, the deck crossing);
        // the renderer pays both halves: a burning trail + fire glow while the
        // airframe comes down, then dirt, a distant flash, and a smoke column
        // that lingers past the boom. WWI dogfights are made of burning
        // aeroplanes coming down — the player must be able to point at where
        // one landed. Every offset here is golden-angle off gs.tick or the
        // impact's own index: no Math.random in anything the eye can compare
        // against a receipt.
        const burning = new Set() // foe ids the wreck call has claimed
        const trailAt = [-1, -1, -1] // #13152: last sim tick each slot trailed on —
        // one puff per SIM tick, latched: a 60 fps frame that ran no tick must
        // not double-spawn at the same frozen position
        const columns = []        // lingering crash-site columns: { x, z, t, acc, seed }
        const groundFlashes = []  // { s, t } — the warm flattened flash at an impact
        const spawnGroundFlash = (x, z) => {
            if (groundFlashes.length >= 6) return
            const s = new THREE.Sprite(new THREE.SpriteMaterial({
                map: cTexTint, transparent: true, depthWrite: false,
                blending: THREE.AdditiveBlending, color: 0xffa858, opacity: 0.9,
            }))
            // flattened: a ground fire reads as an ellipse on the patchwork,
            // never as the airburst sphere the kill boom is
            s.position.set(x, 1.8, z); s.scale.set(8, 5, 1)
            scene.add(s)
            groundFlashes.push({ s, t: 0 })
        }
        // one fire glow per bandit slot (ids run 1..n over the foe list) —
        // additive smoke-tex orange: a soft fire, not a spark
        const wreckFires = [0, 1, 2].map(() => {
            const s = new THREE.Sprite(new THREE.SpriteMaterial({
                map: smokeTex, transparent: true, depthWrite: false,
                blending: THREE.AdditiveBlending, color: 0xff7a30, opacity: 0,
            }))
            scene.add(s)
            return s
        })
        const groundAnswer = (x, z) => {
            // dirt plume: earth-coloured puffs at the fall's own coordinates,
            // rising and drifting outward — the field kicks dust back up
            for (let i = 0; i < 6; i++) {
                const a = gs.tick * GOLD + i * GOLD * 2
                const r = 1.2 + i * 0.8
                spawnPuff(x + Math.cos(a) * r, 0.7 + (i % 3) * 0.6, z + Math.sin(a) * r, 3.0 + (i % 3) * 0.8, {
                    color: 0xb08a5a, opacity: 0.55, life: 1.9,
                    rise: 1.4 + (i % 3) * 0.5, dx: Math.cos(a) * 1.6, dz: Math.sin(a) * 1.6,
                })
            }
            spawnGroundFlash(x, z)
            // the column that lingers past the boom — the field remembers
            columns.push({ x, z, t: 0, acc: 0, seed: (columns.length * 37 + gs.tick * 7) % 97 })
            if (columns.length > 3) columns.shift()
            // the thud: distance-gated — a crash 600 m out is a whisper, not
            // a boom, and the pilot's own shake is reserved for the pilot's
            // own bad day
            const d = Math.hypot(x - gs.p.x, z - gs.p.z)
            const vol = Math.max(0.015, 0.12 * (1 - Math.min(1, d / 1400)))
            audioController.playNoise(0.3, vol)
            audioController.playTone(62, 0.4, 'sine', vol * 0.9)
            if (d < 160) shake = Math.min(0.35, shake + 0.2 * (1 - d / 160))
        }

        // #13172 — the ground answers GUNFIRE, not just falls: one small dirt
        // puff per round that falls short, at the round's own mark (the miss
        // event carries x/z — the bullet is already spent when it arrives).
        // Small and brief, and capped on its own count: a sustained spray
        // reads as the field flinching under the bursts, never as a smoke
        // screen crowding the crash columns out of the shared puff pool.
        const DIRT_MAX = 10
        let dirtLive = 0
        const spawnDirt = (x, z) => {
            if (dirtLive >= DIRT_MAX) return
            dirtLive++
            const a = gs.tick * GOLD
            spawnPuff(x + Math.cos(a) * 0.4, 0.9, z + Math.sin(a) * 0.4, 1.4, {
                color: 0x9a7a52, opacity: 0.5, life: 0.55, rise: 1.8, tag: 'dirt',
            })
        }

        let raf = 0, last = 0, acc = 0
        let gs = newGame(0)
        let mission = 0
        let lastEnd = null // #11205: how the last sortie ended, for the win card's next-patrol door
        let contractSeed = 0
        let throttle = 0.85
        const keys = new Set()
        let demoCmds = null, demoBy = null, demoMission = 0
        let toast = 0, toastMsg = ''
        let engineAcc = 0, engineBeat = 0, flash = 0
        let shake = 0
        let overheatSeen = 0
        let tailCalled = false // #11401: the break call fires once per entry
        let boxCalled = false // #13134: the turn-back call fires once per crossing
        let lastCrackAt = 0 // #13172: the near-miss crack's rate limit — render time
        const nearCracked = new WeakSet() // #13172: one voice per round, ever — bullets are objects, the latch never leaks
        let overBeatAt = 0, overBeatPending = false // #13172: the after-sortie beat

        const say = (m) => { toastMsg = m; toast = 120 }

        const handleEvents = (evts) => {
            for (const e of evts) {
                if (e.type === 'shot') {
                    // the bloom sits on the bullet the shot just made — the
                    // stream's origin, wherever the cone put the muzzle
                    for (let i = gs.bullets.length - 1; i >= 0; i--) {
                        const b = gs.bullets[i]
                        if (b.owner === e.who) { spawnFlash(b.x, b.y, b.z, e.who === 0 ? 0xffd76a : 0xff5a3c); break }
                    }
                    if (e.who === 0) {
                        // the report tells the truth about the barrel: a hot
                        // Vickers cracks thin and high, discipline stays deep
                        const hot = gs.p.heat >= 0.75
                        audioController.playNoise(hot ? 0.032 : 0.05, hot ? 0.075 : 0.06)
                        if (hot) audioController.playTone(900 + gs.p.heat * 600, 0.03, 'square', 0.022)
                        shake = Math.min(0.4, shake + 0.12)
                    }
                    else audioController.playTone(180, 0.05, 'square', 0.02)
                } else if (e.type === 'dry') audioController.playTone(220, 0.05, 'square', 0.04)
                else if (e.type === 'jam') {
                    if (e.who === 0) { audioController.playTone(140, 0.14, 'square', 0.06); say('GUNS JAMMED — STRIP THE STOPPER') }
                }
                else if (e.type === 'jamclear') {
                    if (e.who === 0) { audioController.playTone(520, 0.06, 'square', 0.04); say('STOPPER CLEAR — GUNS BACK') }
                }
                else if (e.type === 'overheat') {
                    // the Vickers is red: keep holding and the tracers walk
                    if (e.who === 0) { overheatSeen++; audioController.playTone(96, 0.18, 'square', 0.05); say('BARRELS RED HOT — BREAK YOUR BURSTS') }
                }
                else if (e.type === 'hit') {
                    if (e.victim === 0) { audioController.playNoise(0.1, 0.09); flash = 1; shake = 0.5; say('YOU HIT — EVASIVE!') }
                    // A bandit that takes a hit and lives cries: the impact
                    // blip plus a falling groan under it, its own voice before
                    // the 'down' sweep claims it — the wound the hp chip shows
                    // finally has a sound (#11235). The killing blow keeps the
                    // plain blip; the 'down' event right behind it speaks.
                    else if (e.hp > 0) { audioController.playTone(130, 0.08, 'square', 0.06); audioController.playSweep(640, 210, 0.16, 'sawtooth', 0.05); say('BANDIT WOUNDED') }
                    else { audioController.playTone(130, 0.08, 'square', 0.06); say('DIRECT HIT') }
                } else if (e.type === 'down') {
                    spawnBoom(...(e.who === 0 ? [gs.p.x, gs.p.y, gs.p.z] : (() => {
                        // #13152: the boom sits on the airframe that actually
                        // went down — this used to look the foe up by e.victim,
                        // a faction STRING, so the find never matched and every
                        // kill bloomed on foes[0] instead
                        const f = gs.foes.find((q) => q.id === e.who) || gs.foes[0]
                        return [f.x, f.y, f.z]
                    })()))
                    if (e.victim === 'bandit') { audioController.playSweep(300, 700, 0.4, 'square', 0.08); say('BANDIT DOWN') } else audioController.playSweep(300, 40, 0.8, 'sawtooth', 0.1)
                } else if (e.type === 'stall') audioController.playSweep(340, 120, 0.35, 'sawtooth', 0.07)
                else if (e.type === 'fuelow') {
                    // the fuel calls once at each threshold — amber at T-30,
                    // red and urgent at T-10 (#11230); a pilot in a merge
                    // isn't watching the corner, the sky says it for them
                    if (e.left <= 10) {
                        audioController.playTone(660, 0.09, 'square', 0.06)
                        audioController.playTone(660, 0.09, 'square', 0.06)
                        say('FUEL CRITICAL — FINISH IT NOW')
                    } else {
                        audioController.playTone(440, 0.08, 'square', 0.05)
                        audioController.playTone(330, 0.1, 'square', 0.05)
                        say('30 SECONDS OF FUEL — HOME OR DOWN HIM')
                    }
                }
                else if (e.type === 'crash') { audioController.playNoise(0.3, 0.12); shake = 0.8 }
                else if (e.type === 'wreck') {
                    // #13152: the sim told the sky this airframe is falling —
                    // from now it is a burning wreck: trail + fire until the
                    // deck answers. A fall that crossed the deck before
                    // deadT 20 (a kill at tree-top height) is already
                    // answered; a landed wreck must not trail.
                    const f = gs.foes.find((q) => q.id === e.who)
                    if (f && f.y > CFG.deck) burning.add(e.who)
                } else if (e.type === 'impact') {
                    // #13152: the ground's turn — and only the bandits' falls
                    // are the player's story; the scout's own end belongs to
                    // the over panel.
                    if (e.faction === 1) {
                        burning.delete(e.who)
                        const f = gs.foes.find((q) => q.id === e.who)
                        if (f) groundAnswer(f.x, f.z)
                    }
                } else if (e.type === 'miss' && e.why === 'dirt') {
                    // #13172: the round found the dirt — the field answers at
                    // the round's own mark. Both sides' guns: a bandit's short
                    // burst scars the patchwork too, and the player's own spray
                    // finally leaves where it went. 'flight' misses (the round
                    // retires mid-air) stay silent — nothing below to answer.
                    spawnDirt(e.x, e.z)
                }
            }
        }

        const finishRun = () => {
            watchingRef.current = false; setWatching(false) // #1637 the sortie ends in your hands
            lastEnd = gs.end
            setEnd({ end: gs.end, why: gs.why, ticks: gs.tick, mission, belt: [gs.p.belt, gs.p.total], hp: gs.p.hp })
            audioController[gs.end === 'win' ? 'playSweep' : 'playDeath'](...(gs.end === 'win' ? [330, 990, 0.9, 'square', 0.09] : []))
            // #13152: the sim freezes at the over panel — no fire may stay
            // lit on a frozen airframe behind it (the columns may smolder:
            // they run on render time, and a field still burning under the
            // win card is the point)
            for (const f of wreckFires) f.material.opacity = 0
            burning.clear()
            // #13172 gap 4 — the after-sortie beat: the end used to slam the
            // card over the sky the instant the last round landed, before the
            // eye could read the last crash. The card is held for
            // OVER_BEAT_MS — the columns rise, the flash settles, the ground
            // finishes answering — then opens. The tap guard arms WITH the
            // card, not with the end: keys held through the crash must not
            // bounce a card the pilot has not seen yet.
            overBeatAt = performance.now() + OVER_BEAT_MS
            overBeatPending = true
        }

        const startPlay = (m = 0) => {
            watchingRef.current = false; setWatching(false) // #1637 a new sortie starts in your hands
            lastEnd = null
            mission = ((m % MISSION_COUNT) + MISSION_COUNT) % MISSION_COUNT
            gs = newGame(mission)
            gs.cmds = []
            throttle = 0.85
            keys.clear()
            overheatSeen = 0
            tailCalled = false
            // #13152: a new sortie starts with a quiet field — the previous
            // one's wrecks, columns and flashes belong to the last sky
            burning.clear()
            trailAt.fill(-1)
            columns.length = 0
            overBeatPending = false // #13172: a new sortie cancels any beat the last one left pending
            for (const b of groundFlashes) { scene.remove(b.s); b.s.material.dispose() }
            groundFlashes.length = 0
            for (const f of wreckFires) f.material.opacity = 0
            setMode('play')
            say('ALTI-SPEED FOR HEIGHT — CLIMB AND FIND THEM')
            audioController.playSweep(220, 660, 0.3, 'square', 0.07)
        }

        const buildDemo = (i) => {
            demoMission = i
            const g = recordMission(i)
            demoCmds = g.cmds
            demoBy = new Map(demoCmds.map((c) => [c.tick, c.in]))
            gs = newGame(i)
        }

        const doSim = () => {
            if (screenRef.current === 'attract') {
                const inp = demoBy.get(gs.tick) ?? null
                step(gs, inp)
                gs.cmds.length = 0
                handleEvents(gs.events.splice(0))
                if (gs.end) buildDemo((demoMission + 1) % MISSION_COUNT)
            } else if (screenRef.current === 'play' && !gs.end) {
                // #1637 WATCH: seat dogfightcheck's own pilot — the same
                // closed-loop brain the harness re-fights both patrols with
                // (lead on the bullet's flight time, predictHit receipts, energy
                // throttle). It reads only state, so any seat is honest.
                const ai = watchingRef.current ? pilotInput(gs) : null
                if (ai) {
                    throttle = ai.throttle // the lever follows the plane — takeover resumes where the pilot left it
                    gs.cmds.push({ tick: gs.tick, in: ai })
                    step(gs, ai)
                    handleEvents(gs.events.splice(0))
                    if (gs.end) finishRun()
                    return
                }
                const up = keys.has('ArrowUp') ? 1 : 0, dn = keys.has('ArrowDown') ? 1 : 0
                const lf = keys.has('ArrowLeft') ? 1 : 0, rt = keys.has('ArrowRight') ? 1 : 0
                if (keys.has('KeyE')) throttle = Math.min(1, throttle + 0.01)
                if (keys.has('KeyQ')) throttle = Math.max(0, throttle - 0.01)
                const inp = {
                    roll: rt - lf,
                    pitch: up - dn,
                    throttle,
                    fire: keys.has('Space'),
                }
                gs.cmds.push({ tick: gs.tick, in: inp })
                step(gs, inp)
                handleEvents(gs.events.splice(0))
                if (gs.end) finishRun()
            }
        }

        // #13172 gap 3 — the near-miss crack: a round that passes within
        // NEAR_R of the scout without hitting still cracks past the canopy.
        // Renderer-side on purpose: the sim's event grammar stays untouched
        // (stateHash/replay law), and this is pure perception. One voice per
        // round (WeakSet latch — spent bullets are garbage anyway), at most
        // one every 180 ms of render time, so a whole burst passing close
        // reads as a riff, not a drum solo. Volume falls off with distance:
        // a round at the hit radius screams, one at NEAR_R is a whisper.
        const nearMissCrack = () => {
            if (screenRef.current !== 'play' || !gs || gs.end || !gs.p.alive) return
            const now = performance.now()
            if (now - lastCrackAt < 180) return
            const p = gs.p
            for (const b of gs.bullets) {
                if (nearCracked.has(b)) continue
                const dx = b.x - p.x, dy = b.y - p.y, dz = b.z - p.z
                const d = Math.sqrt(dx * dx + dy * dy + dz * dz)
                if (d >= CFG.hitR && d < NEAR_R) {
                    nearCracked.add(b)
                    lastCrackAt = now
                    audioController.playNoise(0.05 + 0.04 * (1 - d / NEAR_R), 0.03 + 0.11 * (1 - d / NEAR_R))
                    break
                }
            }
        }

        const fwdv = (p) => {
            const cp = Math.cos(p.pitch)
            return { x: Math.sin(p.yaw) * cp, y: Math.sin(p.pitch), z: Math.cos(p.yaw) * cp }
        }

        const placePlane = (mesh, p) => {
            mesh.visible = true
            mesh.position.set(p.x, p.y, p.z)
            mesh.rotation.order = 'YXZ'
            mesh.rotation.set(-p.pitch, p.yaw, -p.roll)
            mesh.userData.prop.rotation.z += p.throttle * 1.2 + 0.4
            // The wash swirl turns with the throttle, capped under the strobe
            // floor (0.09 rad/frame full = ~16°/frame apparent over the three
            // streaks): motion the eye reads as turning, never as spokes (#12948).
            mesh.userData.swirl.rotation.z += 0.04 + p.throttle * 0.05
        }

        const frame = (ts) => {
            raf = requestAnimationFrame(frame)
            if (!last) last = ts
            const ft = Math.min(ts - last, 250)
            last = ts
            if (!pausedRef.current) {
                if (contractHoldsLoop()) { acc = 0 }
                else {
                    acc += ft
                    let guard = 0
                    while (acc >= FIXED_DT * 1000 && guard < 20) { doSim(); acc -= FIXED_DT * 1000; guard++ }
                    if (guard >= 20) acc = 0
                }
                nearMissCrack()
            }
            // #13172 gap 4 — the beat closes on render time, pause or no: the
            // card opens when the window ends, and the tap guard arms with it.
            if (overBeatPending && performance.now() >= overBeatAt) {
                overBeatPending = false
                overAtRef.current = performance.now()
                setMode('over')
            }

            const p = gs.p
            const f = fwdv(p)
            const camGoal = new THREE.Vector3(p.x - f.x * 15, p.y - f.y * 15 + 4.2, p.z - f.z * 15)
            if (shake > 0) {
                camGoal.x += (Math.random() - 0.5) * shake
                camGoal.y += (Math.random() - 0.5) * shake
                shake = Math.max(0, shake - 0.03)
            }
            camera.position.lerp(camGoal, 0.22)
            camera.up.set(-f.x * Math.sin(p.roll), Math.cos(p.roll), -f.z * Math.sin(p.roll))
            camera.lookAt(p.x + f.x * 16, p.y + f.y * 16 + 1.4, p.z + f.z * 16)
            camera.fov = 72 + Math.min(10, Math.max(0, (p.v - 60) * 0.14))
            camera.updateProjectionMatrix()
            // Sky follows the camera so its surface is never inside the far clip.
            skyDome.position.copy(camera.position)
            halo.position.copy(camera.position).addScaledVector(sunDir, 0.8)
            // The body rides with the bloom (#12924 gap 1): world-fixed it
            // parallaxed off its own halo within seconds of flight, leaving
            // the dawn key sourceless again at the default chase view.
            sunCore.position.copy(camera.position).addScaledVector(sunDir, 0.8)

            placePlane(scout, p)
            if (!p.alive) scout.visible = false
            gs.foes.forEach((q, i) => {
                const mesh = bandits[i]
                if (!mesh) return
                if (q.alive || q.y > 3) placePlane(mesh, q)
                else mesh.visible = false
            })
            // #13172 gap 4: the frozen sky keeps its columns and fires, but
            // the tracers in flight when the run ended stop being drawn —
            // hang them still and the beat reads as a freeze-frame bug, not
            // as a sky catching its breath.
            const tracers = gs.end ? NO_BULLETS : gs.bullets
            paintTracers(T0, tracers, 0)
            paintTracers(T1, tracers, 1)

            // in-world heat: the breech glows with the barrel, and past the
            // redline the cooling shroud throws wisps. Spawn positions come
            // off gs.tick (golden-angle offsets), never Math.random.
            const ht = Math.min(1, Math.max(0, p.heat))
            const playLive = screenRef.current === 'play' && p.alive
            glow.material.opacity = playLive && ht >= 0.3 ? Math.min(0.95, (ht - 0.25) * 1.25) : 0
            glow.scale.set(1.1 + ht * 1.8, 1.1 + ht * 1.8, 1)
            glow.material.color.setRGB(1, 1 - ht * 0.55, Math.max(0.08, 1 - ht * 0.9))
            if (playLive && ht > 0.6 && gs.tick % 5 === 0) {
                const a = gs.tick * GOLD
                spawnPuff(p.x + f.x * 2.2 + Math.cos(a) * 0.5, p.y + f.y * 2.2 + 0.35, p.z + f.z * 2.2 + Math.sin(a) * 0.5, 1.6)
            }
            // damaged bandits fly dirty: an airframe at one wound trails smoke
            if (screenRef.current === 'play') {
                for (const q of gs.foes) {
                    if (q.alive && q.hp <= 1 && gs.tick % 4 === q.id % 4) {
                        const a = gs.tick * GOLD + q.id
                        spawnPuff(q.x - Math.sin(q.yaw) * 2 + Math.cos(a) * 0.6, q.y + 0.3, q.z - Math.cos(q.yaw) * 2 + Math.sin(a) * 0.6, 2.2)
                    }
                }
                // #13152: the burning wreck's own fall — one heavy dark puff
                // per sim tick (latched off gs.tick), and the fire rides the
                // airframe down, flickering off gs.tick. The airframe falls
                // at 172→330 m/s through the burn, so the ribbon goes from
                // continuous to ragged as the wreck comes apart — the field
                // gets the last word anyway. The impact event retires the
                // wreck; the deck gate is the belt-and-braces for a sim
                // frozen mid-fall.
                for (const q of gs.foes) {
                    const fire = wreckFires[q.id - 1]
                    if (!burning.has(q.id) || q.y <= CFG.deck) { if (fire) fire.material.opacity = 0; continue }
                    if (trailAt[q.id - 1] !== gs.tick) {
                        trailAt[q.id - 1] = gs.tick
                        const a = gs.tick * GOLD + q.id
                        spawnPuff(q.x + Math.cos(a) * 0.9, q.y + 0.4, q.z + Math.sin(a) * 0.9, 3.8,
                            { color: 0x3f3b36, opacity: 0.5, life: 1.0, rise: 0.5 })
                    }
                    if (fire) {
                        const fl = 4.0 + Math.sin(gs.tick * 0.9 + q.id * 2.1) * 1.0
                        fire.position.set(q.x, q.y + 0.2, q.z)
                        fire.scale.set(fl, fl * 0.8, 1)
                        fire.material.opacity = q.y > 3 ? 0.8 : 0
                    }
                }
                // ...and the scout answers for itself (#11230): at two of its
                // four crosses the tail trails the same dirty smoke, and at
                // one cross left the trail doubles in cadence and weight. The
                // world used to answer for the enemy and not for the pilot.
                if (playLive && p.hp <= 2 && gs.tick % (p.hp <= 1 ? 2 : 3) === 0) {
                    const a = gs.tick * GOLD
                    const heavy = p.hp <= 1
                    spawnPuff(p.x - f.x * 2.4 + Math.cos(a) * 0.5, p.y - f.y * 2.4 + 0.3, p.z - f.z * 2.4 + Math.sin(a) * 0.5, heavy ? 2.9 : 2.0)
                }
            }
            // wound wisps: severity from the crosses left, a triangle-wave
            // rise and a slow pulse so they read as smoke, not as a decal
            const sev = playLive ? (p.hp <= 1 ? 1 : p.hp <= 2 ? 0.7 : 0) : 0
            wound.forEach((s, i) => {
                const ph = gs.tick * 0.11 + i * 2.1
                const r = (gs.tick * 0.03 + i * 0.7) % 2
                const rise = r < 1 ? r : 2 - r
                // climb clear of the airframe so the wisp silhouettes against
                // sky, not against the woodwork behind it — contrast is the
                // whole read from the chase camera
                s.material.opacity = sev * (0.5 + 0.2 * Math.sin(ph))
                const sc = 2.4 + sev * 1.6 + 0.5 * Math.sin(ph * 0.7)
                s.scale.set(sc, sc, 1)
                s.position.y = 0.1 + rise * 2.1 * sev
            })
            for (let i = puffs.length - 1; i >= 0; i--) {
                const b = puffs[i]
                b.t += ft / 1000
                const k = b.t / b.life
                b.s.scale.set(b.grow * (0.5 + k), b.grow * (0.5 + k), 1)
                b.s.material.opacity = Math.max(0, b.op * (1 - k))
                // #13152: plumes rise, crash dust drifts — the puff family's
                // first motion, so dirt and smoke carry upward instead of
                // blooming in place
                if (b.rise) b.s.position.y += b.rise * ft / 1000
                if (b.dx) b.s.position.x += b.dx * ft / 1000
                if (b.dz) b.s.position.z += b.dz * ft / 1000
                if (k >= 1) { scene.remove(b.s); b.s.material.dispose(); puffs.splice(i, 1); if (b.tag === 'dirt') dirtLive-- }
            }
            // #13152: the ground flash — a warm flattened bloom, gone in half
            // a second: distant by the time the eye settles on it
            for (let i = groundFlashes.length - 1; i >= 0; i--) {
                const b = groundFlashes[i]
                b.t += ft / 1000
                const k = b.t / 0.55
                b.s.scale.set(8 + k * 14, 5 + k * 8, 1)
                b.s.material.opacity = Math.max(0, 0.9 * (1 - k))
                if (k >= 1) { scene.remove(b.s); b.s.material.dispose(); groundFlashes.splice(i, 1) }
            }
            // #13152: the lingering column — fire-lit at the base while the
            // wreck's fire feeds it, dark above, widening and rising with
            // age. It outlives the boom (1.6 s) three times over: the field
            // remembers the crash long after the flash is gone.
            for (let i = columns.length - 1; i >= 0; i--) {
                const c = columns[i]
                c.t += ft / 1000
                c.acc += ft
                const EMIT_MS = LITE ? 260 : 130 // the software-rendered CI gets a thinner column
                const EMIT_FOR = 5.0
                if (c.t < EMIT_FOR) {
                    while (c.acc >= EMIT_MS) {
                        c.acc -= EMIT_MS
                        const age = c.t / EMIT_FOR
                        const a = gs.tick * GOLD + c.seed + c.t * 2.7
                        const spread = 0.9 + age * 1.5
                        // the source is ON THE GROUND (the fire burns there) and
                        // the RISE carries the smoke up: a connected stack from
                        // the dirt to ~25 m, leaning with the wind drift. The
                        // earlier ramp-the-source-up model made the puffs
                        // converge into a floating band — smoke does not do that.
                        // 25 m at 250 m out is a pilot-pointable column; a WWI
                        // crash column was visible for kilometres, this is the
                        // arena's honest scale
                        spawnPuff(c.x + Math.cos(a) * spread, 0.9 + (c.seed % 3) * 0.5, c.z + Math.sin(a) * spread,
                            4.0 + age * 3.0, { color: age < 0.3 ? 0x7a4a30 : 0x4a4640, opacity: 0.5, life: 4.5, rise: 5.5, dx: 1.4, dz: 0.6 })
                    }
                }
                if (c.t > EMIT_FOR + 4.8) columns.splice(i, 1) // keep the record until the last puff fades
            }
            for (let i = booms.length - 1; i >= 0; i--) {
                const b = booms[i]
                b.t += ft / 1000
                const k = b.t / 1.6
                b.s.scale.set(4 + k * 40, 4 + k * 40, 1)
                b.s.material.opacity = Math.max(0, 1 - k)
                if (k >= 1) { scene.remove(b.s); booms.splice(i, 1) }
            }
            // muzzle blooms: two frames of spark at the muzzle, then gone
            for (let i = flashes.length - 1; i >= 0; i--) {
                const b = flashes[i]
                b.t += ft / 1000
                const k = b.t / 0.09
                b.s.scale.set(2.6 + k * 1.6, 2.6 + k * 1.6, 1)
                b.s.material.opacity = Math.max(0, 0.95 * (1 - k))
                if (k >= 1) { scene.remove(b.s); b.s.material.dispose(); flashes.splice(i, 1) }
            }

            engineAcc += ft
            if (engineAcc > 130 && screenRef.current === 'play' && p.alive && !pausedRef.current) {
                engineAcc = 0
                engineBeat++
                // The engine carries the wounds the tail wisps already show
                // (#11230 gap 5's tiers): a wounded scout coughs a low rattle
                // on the beat — every 4th beat at two crosses, every 2nd at
                // one — and the note sags a few Hz, so the ear hears the hp
                // chip even when the eyes are on the tail (#11235).
                const heavy = p.hp <= 1
                const hurt = heavy ? 2 : p.hp <= 2 ? 4 : 0
                audioController.playTone(58 + p.v * 1.05 + throttle * 34 - (heavy ? 7 : hurt ? 3 : 0), 0.1, 'sawtooth', 0.016)
                if (hurt && engineBeat % hurt === 0) audioController.playNoise(heavy ? 0.05 : 0.032, 0.05)
            }

            syncHud()
            renderer.render(scene, camera)
        }

        let lastHud = 0
        const syncHud = () => {
            const now = performance.now()
            if (now - lastHud < 80) return
            lastHud = now
            const p = gs.p
            const h = hudRef.current
            const knots = Math.max(0, Math.round(p.v * 1.944))
            if (h.asi) h.asi.textContent = String(knots)
            paintAsi(h.asiDial, knots)
            const altM = Math.max(0, p.y)
            if (h.alt) h.alt.textContent = String(Math.round(altM))
            paintAlt(h.altDial, altM)
            if (h.belt) h.belt.textContent = String(Math.max(0, p.belt))
            if (h.beltBar) h.beltBar.style.width = `${(Math.max(0, p.belt) / p.total) * 100}%`
            if (h.gunBar) {
                // the gun-heat tape: what the player sprays, the sky answers
                const ht = Math.min(1, Math.max(0, p.heat))
                h.gunBar.style.width = `${Math.round(ht * 100)}%`
                h.gunBar.style.background = ht >= 0.75 ? '#ef4444' : ht > CFG.heatSoft ? '#fb923c' : '#fde047'
            }
            if (h.jam) h.jam.style.opacity = p.alive && p.jamT > 0 ? (Math.floor(now / 160) % 2 ? '1' : '0.15') : '0'
            if (h.thr) h.thr.style.height = `${Math.round(throttle * 100)}%`
            if (h.clock) {
                // the clock tells the fuel story before it runs dry: amber in
                // the last 30 seconds, red-blinking in the last 10 (#11230)
                const fuelS = gs.clock - gs.tick / 30
                h.clock.textContent = `${Math.max(0, Math.ceil(fuelS))}`
                h.clock.style.color = fuelS <= 10 ? (Math.floor(now / 220) % 2 ? '#ef4444' : '#fca5a5') : fuelS <= 30 ? '#fbbf24' : ''
            }
            if (h.sky) {
                // the tally of the sky you have left (#11230 gap 6): one glyph
                // per bandit still flying, one dot per one downed — the arc of
                // the patrol closing, read at a glance without a number hunt.
                // The house glyph style the hp chip set ('✚' full, '·' spent).
                const alive = gs.foes.reduce((n, q) => n + (q.alive ? 1 : 0), 0)
                h.sky.textContent = '✈'.repeat(alive) + '·'.repeat(gs.foes.length - alive)
            }
            if (h.tail) {
                // #11401 THE TAIL LIGHT: the sky finally says who is astern.
                // The pilot has always flown by this geometry (sim.tailThreat);
                // the chip and the one-shot break call are the cockpit reading
                // the same read — a tell the player deserves, never a rule.
                const thr = p.alive ? tailThreat(gs) : null
                h.tail.style.opacity = thr ? (Math.floor(now / 160) % 2 ? '1' : '0.25') : '0'
                if (thr) h.tailNum.textContent = `${Math.round(thr.d)}m`
                if (thr && !tailCalled) {
                    tailCalled = true
                    say('BANDIT ON YOUR TAIL — BREAK')
                    audioController.playTone(196, 0.07, 'square', 0.05)
                    audioController.playTone(147, 0.11, 'square', 0.05)
                } else if (!thr) tailCalled = false
            }
            if (h.home) {
                // #13134 THE BOX LIGHT: the fence bends the bandits' turn-home at
                // 0.82 r — the machine never gets lost in the patrol box. The
                // human flies without it, so the cockpit answers: while the line
                // is crossed, a steady home tell (bank direction + distance), and
                // a one-shot call at the fence so leaving the fight never reads
                // as silence. Reads sim.boxState — the fence's own geometry.
                const bs = p.alive ? boxState(gs) : null
                const out = !!(bs && bs.out)
                h.home.style.opacity = out ? '1' : '0'
                if (out) {
                    // the arrow points the SHORT way round; dead behind has no
                    // short way, so ▼ says "turn around" instead of a coin flip
                    const arrow = Math.abs(bs.home) > Math.PI - 0.35 ? '▼'
                        : bs.home > 0.35 ? '◀' : bs.home < -0.35 ? '▶' : '▲'
                    h.homeNum.textContent = `${arrow} ${Math.round(bs.d)}m`
                }
                if (out && !boxCalled) {
                    boxCalled = true
                    say('LEAVING THE PATROL BOX — TURN BACK')
                    audioController.playSweep(330, 150, 0.3, 'square', 0.05)
                } else if (!out) boxCalled = false
            }
            if (h.stall) h.stall.style.opacity = p.alive && p.stalled ? (Math.floor(now / 160) % 2 ? '1' : '0.2') : '0'
            if (h.bank) h.bank.style.transform = `rotate(${-p.roll * 57.3}deg)`
            if (h.hp) h.hp.textContent = '✚'.repeat(Math.max(0, p.hp)) + '·'.repeat(Math.max(0, 4 - p.hp))
            let tgt = null, bd = 1e18
            for (const q of gs.foes) {
                if (!q.alive) continue
                const d = Math.hypot(q.x - p.x, q.y - p.y, q.z - p.z)
                if (d < bd) { bd = d; tgt = q }
            }
            if (h.tgt) h.tgt.textContent = tgt ? `${Math.round(bd)}m` : '—'
            if (h.mission) h.mission.textContent = gs.name
            if (h.toast) { h.toast.textContent = toastMsg; h.toast.style.opacity = toast > 0 ? '1' : '0' }
            if (toast > 0 && !pausedRef.current) toast--
            if (h.flash) { h.flash.style.opacity = flash > 0 ? String(flash * 0.6) : '0'; flash = Math.max(0, flash - 0.06) }
            if (h.ret) {
                const nx = tgt ? v2px(tgt) : null
                h.ret.style.opacity = nx ? '1' : '0'
                if (nx) { h.ret.style.left = `${nx.x}%`; h.ret.style.top = `${nx.y}%` }
                // the gun-sight answers the gun: the ring blooms as the barrel
                // heats — the burst rule taught in the world, without any text
                h.ret.style.transform = `translate(-50%,-50%) scale(${(1 + Math.min(1, p.heat) * 0.9).toFixed(3)})`
                h.ret.style.color = p.heat >= 0.75 ? '#f87171' : 'rgba(253,224,71,0.8)'
            }
            // #13106 scout: the lead pip — where a round fired NOW arrives,
            // solved by the sim's receipt-honest leadPoint (the pip's own
            // solve; the autopilot's policy aim over-leads on purpose —
            // see sim.js). The reticle sits on the foe; the pip sits on the
            // answer. Fly the reticle onto the pip and the guns do the rest.
            if (h.lead) {
                const lp = tgt ? leadPoint(p, tgt) : null
                const np = lp ? v2px(lp) : null
                h.lead.style.opacity = np ? '0.85' : '0'
                if (np) { h.lead.style.left = `${np.x}%`; h.lead.style.top = `${np.y}%` }
            }
        }
        const v2px = (q) => {
            const v = new THREE.Vector3(q.x, q.y, q.z).project(camera)
            if (v.z > 1 || Math.abs(v.x) > 1.05 || Math.abs(v.y) > 1.05) return null
            return { x: (v.x * 0.5 + 0.5) * 100, y: (-v.y * 0.5 + 0.5) * 100 }
        }

        const onDown = (e) => {
            const code = e.shiftKey && e.code === 'Slash' ? 'Question' : e.code
            if (code === 'Question') { pausedRef.current = !pausedRef.current; setPaused(pausedRef.current); return }
            if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Space'].includes(e.code)) e.preventDefault()
            const sc = screenRef.current
            if (sc === 'attract') {
                if (e.code === 'Digit2') return startPlay(1)
                startPlay(0); return
            }
            if (sc === 'over') {
                if (performance.now() - overAtRef.current < 900) return
                if (e.code === 'KeyR' || e.code === 'Enter') { startPlay(mission); return }
                // #11205 scout: a cleared patrol offers the next sky. Before
                // this, THE CIRCUS had exactly one door — the marquee's
                // cycling "PRESS 2" hint — and the win card sent a cleared
                // pilot back into the same fight ("R flies it back").
                if (e.code === 'KeyN' && lastEnd === 'win' && mission + 1 < MISSION_COUNT) { startPlay(mission + 1); return }
                setMode('attract'); return
            }
            if (pausedRef.current) return
            // #1637 WATCH: Y seats the proven pilot anywhere (it flies closed-loop);
            // any flying control — stick keys, guns or throttle — takes the yoke back.
            if (isWatchKey(e)) {
                if (watchingRef.current) { watchingRef.current = false; setWatching(false); playWatchStop() }
                else if (!gs.end) { watchingRef.current = true; setWatching(true); playWatchStart() }
                return
            }
            if (watchingRef.current && isTakeoverKey(e)) { watchingRef.current = false; setWatching(false); playWatchStop() }
            keys.add(e.code)
        }
        const onUp = (e) => keys.delete(e.code)
        const onBlur = () => keys.clear()
        const onPointer = () => {
            const sc = screenRef.current
            if (sc === 'attract') { startPlay(0); return }
            if (sc === 'over' && performance.now() - overAtRef.current > 900) setMode('attract')
        }
        // #1637 WATCH: a touch on the sky means you want the yoke — hand back.
        const onStagePointer = () => {
            if (screenRef.current === 'play' && watchingRef.current) { watchingRef.current = false; setWatching(false); playWatchStop() }
        }
        window.addEventListener('keydown', onDown)
        window.addEventListener('keyup', onUp)
        window.addEventListener('blur', onBlur)
        window.addEventListener('pointerdown', onPointer)
        canvas.addEventListener('pointerdown', onStagePointer)
        // #11205: the win card's touch button — the same 900 ms guard the
        // keys honour, and the same door N takes.
        advanceRef.current = () => {
            if (performance.now() - overAtRef.current < 900) return
            if (lastEnd === 'win' && mission + 1 < MISSION_COUNT) startPlay(mission + 1)
        }

        const resize = () => {
            const r = wrap.getBoundingClientRect()
            if (!r.width || !r.height) return
            renderer.setSize(r.width, r.height, false)
            camera.aspect = r.width / r.height
            camera.updateProjectionMatrix()
        }
        window.addEventListener('resize', resize)
        resize()
        buildDemo(0)
        raf = requestAnimationFrame(frame)

        if (import.meta.env.DEV) {
            const ledgerOk = () => [gs.p, ...gs.foes].every((q) =>
                q.belt + q.hits + q.missed + gs.bullets.filter((b) => b.owner === q.id).length === q.total)
            window.__dogTest = {
                probe: () => ({
                    screen: screenRef.current, tick: gs.tick, end: gs.end, why: gs.why, mission,
                    p: { x: gs.p.x, y: gs.p.y, z: gs.p.z, yaw: gs.p.yaw, pitch: gs.p.pitch, roll: gs.p.roll, v: gs.p.v, belt: gs.p.belt, hp: gs.p.hp, alive: gs.p.alive, stalled: gs.p.stalled, heat: gs.p.heat, jam: gs.p.jamT, throttle },
                    foes: gs.foes.map((q) => ({ x: q.x, y: q.y, z: q.z, v: q.v, alive: q.alive, hp: q.hp })),
                    bullets: gs.bullets.length,
                    // #13152: the renderer's half of the kill story, countable —
                    // a harness grades the ground answer, not just the sky
                    burning: burning.size, columns: columns.length, puffs: puffs.length, gflashes: groundFlashes.length,
                    // #13152: the newest puff heads — world pos, opacity, scale —
                    // so a harness can grade WHERE the ground answer lands
                    puffHeads: puffs.slice(-6).map((b) => ({ x: Math.round(b.s.position.x), y: Math.round(b.s.position.y), z: Math.round(b.s.position.z), o: +b.s.material.opacity.toFixed(2), s: +b.s.scale.x.toFixed(1) })),
                    ledger: ledgerOk(),
                    total: gs.p.total,
                    foeFired: gs.foes.reduce((s, f) => s + f.fired, 0),
                    overheat: overheatSeen,
                    cmds: gs.cmds.length,
                    demoTick: screenRef.current === 'attract' ? gs.tick : null,
                }),
                // #13152: screen pixel of ANY world point — the pixels-vs-state
                // audit's general form, so a staged effect can be graded at the
                // pixel it is supposed to land on
                look: (x, y, z) => {
                    const v = new THREE.Vector3(x, y, z).project(camera)
                    return { x: Math.round((v.x * 0.5 + 0.5) * wrap.clientWidth), y: Math.round((-v.y * 0.5 + 0.5) * wrap.clientHeight), behind: v.z > 1 }
                },
                // client-space pixel of a live bandit — the pixels-vs-state audit
                project: (i) => {
                    const q = gs.foes[i]
                    if (!q) return null
                    const v = new THREE.Vector3(q.x, q.y, q.z).project(camera)
                    if (v.z > 1) return null
                    return { x: (v.x * 0.5 + 0.5) * wrap.clientWidth, y: (-v.y * 0.5 + 0.5) * wrap.clientHeight, alive: q.alive }
                },
                // #11401: park a live bandit astern (or ahead) of the scout —
                // the kit's cheat family (HIT ME's shape), so the TAIL light's
                // lit/dark arc can be pinned on demand instead of waited for.
                tail: (on) => {
                    const f = gs.foes.find((q) => q.alive)
                    if (!f) return 'no live bandit to park'
                    const s = Math.sin(gs.p.yaw), c = Math.cos(gs.p.yaw)
                    const dir = on ? -150 : 150
                    f.x = gs.p.x + s * dir
                    f.z = gs.p.z + c * dir
                    f.y = gs.p.y
                    return on ? 'bandit parked astern 150m — the TAIL light must answer'
                        : 'bandit parked ahead — the TAIL light must go dark'
                },
                start: startPlay,
                // #13134: park the scout at a chosen spot/heading relative to
                // the patrol box — the BOX light's lit/dark/arrow arc pinned on
                // demand, the tail() family's shape: the cue graded on geometry,
                // not waited for on fuel.
                place: (x, z, yaw, y) => {
                    gs.p.x = x
                    gs.p.z = z
                    if (yaw !== undefined) gs.p.yaw = yaw
                    // #13152: an optional altitude — staging a ground-answer
                    // photo needs the pilot LOW, or the crash site sits below
                    // the chase cam's cone
                    if (y !== undefined) gs.p.y = y
                    return `scout at ${Math.round(x)},${Math.round(y ?? gs.p.y)},${Math.round(z)} d=${Math.round(Math.hypot(x - gs.arena.cx, z - gs.arena.cz))}m fence=${Math.round(gs.arena.r * 0.82)}m`
                },
                // #13152: put a bandit in the burning-fall story on demand —
                // the tail()/place() family's shape: the wreck trail, the
                // fire and the ground's answer graded on geometry, not
                // waited for on a merge. The fall itself runs on the real
                // step(): wreck at deadT 20, impact at the deck crossing.
                // The default distance keeps the whole story inside the
                // chase cam's cone — at 150 m spawn altitude a crash site
                // under ~220 m out sits below the 72° frame.
                wreck: (i, alt, dist = 300, lat = 0) => {
                    const f = gs.foes[i] || gs.foes.find((q) => q.alive)
                    if (!f) return 'no bandit to down'
                    const s = Math.sin(gs.p.yaw), c = Math.cos(gs.p.yaw)
                    // lat: a lateral offset keeps the staged fall clear of the
                    // player's own airframe silhouette — straight ahead, the
                    // wreck passes BEHIND the scout mesh and the newest puffs
                    // hide inside it
                    f.x = gs.p.x + s * dist + c * lat; f.z = gs.p.z + c * dist - s * lat
                    f.y = alt ?? Math.max(CFG.deck + 80, gs.p.y + 30)
                    f.hp = 0; f.alive = false; f.deadT = 0
                    gs.events.push({ type: 'down', who: f.id, victim: 'bandit' })
                    handleEvents(gs.events.splice(0))
                    return `bandit ${f.id} down at ${Math.round(f.y)}m, ${dist}m ahead — the fall, the fire and the ground answer are all on camera`
                },
                // #11205: synchronous sim chunks for the play check (the
                // #10928 idiom) — the real pilot on the real step(), no rAF
                // pacing, and the sortie still ends through finishRun, the
                // same door a real win takes. Commands are recorded so
                // replayCheck stays honest.
                drive: (n) => {
                    for (let k = 0; k < n && !gs.end; k++) {
                        const ai = pilotInput(gs)
                        gs.cmds.push({ tick: gs.tick, in: ai })
                        step(gs, ai)
                        handleEvents(gs.events.splice(0))
                    }
                    if (gs.end && screenRef.current === 'play') finishRun()
                    return gs.end
                },
                hash: () => stateHash(gs),
                // #1637 watchcheck pilot drives these.
                watching: () => watchingRef.current,
                watchSfx: watchSfxLog,
                replayCheck: () => {
                    const g2 = replay(mission, gs.cmds, { maxTicks: gs.tick })
                    return { live: stateHash(gs), replay: stateHash(g2), match: stateHash(gs) === stateHash(g2), cmds: gs.cmds.length, tick: gs.tick }
                },
                prognose: () => {
                    if (gs.end) return `already ${gs.end}`
                    const g2 = cloneGame(gs)
                    let t = 0
                    while (!g2.end && t < g2.clock * 30) { step(g2, pilotInput(g2)); t++ }
                    return g2.end === 'win'
                        ? `WINNABLE: the pilot still clears this patrol from THIS state (${Math.round(g2.tick / 30)} more seconds, belt ${g2.p.belt})`
                        : `NOT WINNABLE from here: ${g2.end} — ${g2.why}`
                },
            }
            exposeGame({
                id: 'dogfight',
                buttons: ['left', 'right', 'up', 'down', 'a', 'b'],
                reset: (seed) => {
                    contractSeed = seed >>> 0
                    startPlay(contractSeed)
                },
                tick: (pad) => {
                    if (gs.end) { gs.tick += 1; return }
                    if (pad.b) throttle = Math.min(1, throttle + 0.01)
                    const inp = {
                        roll: (pad.right ? 1 : 0) - (pad.left ? 1 : 0),
                        pitch: (pad.up ? 1 : 0) - (pad.down ? 1 : 0),
                        throttle,
                        fire: !!pad.a,
                    }
                    gs.cmds.push({ tick: gs.tick, in: inp })
                    step(gs, inp)
                    handleEvents(gs.events.splice(0))
                },
                state: () => ({
                    tick: gs.tick, score: gs.foes.filter((f) => !f.alive).length, done: !!gs.end,
                    seed: contractSeed, mission, end: gs.end, why: gs.why,
                    hp: gs.p.hp, belt: gs.p.belt, bullets: gs.bullets.length, heat: gs.p.heat, jam: gs.p.jamT,
                    hash: stateHash(gs),
                }),
                canvas: () => canvas,
            })
            mountDbg({
                title: 'WWI DOGFIGHT',
                getState: () => [
                    `${gs.name} tick ${gs.tick} end ${gs.end || '-'} throttle ${throttle.toFixed(2)}`,
                    `v ${gs.p.v.toFixed(1)} m/s  alt ${gs.p.y.toFixed(0)} m  hp ${gs.p.hp}  belt ${gs.p.belt}/${gs.p.total}  guns ${Math.round(gs.p.heat * 100)}%${gs.p.jamT > 0 ? '  JAMMED' : ''}`,
                    `bullets ${gs.bullets.length}  bandits ${gs.foes.filter((f) => f.alive).length}/${gs.foes.length}  ledger ${ledgerOk() ? 'exact' : 'BROKEN'}`,
                ],
                actions: [
                    { label: 'PROGNOSIS', run: () => window.__dogTest.prognose() },
                    { label: '+1 ROUND', run: () => { gs.p.belt++; gs.p.total++; return `belt ${gs.p.belt} — slack the solver is NOT allowed to assume` } },
                    { label: 'REDLINE GUNS', run: () => { gs.p.heat = 1; return 'barrel at 100% — hold the trigger and watch the tracers walk' } },
                    { label: 'FORCE JAM', run: () => { gs.p.jamT = 150; gs.p.heat = 1; return 'gear seized for 5 s — the trigger is dead until the stopper comes out' } },
                    { label: 'HIT ME', run: () => { gs.p.hp--; if (gs.p.hp <= 0) { gs.p.alive = false; gs.p.deadT = 0; gs.events.push({ type: 'crash', who: 0 }) } return `hp ${gs.p.hp}` } },
                    { label: 'BANDIT ON TAIL', run: () => window.__dogTest.tail(true) },
                    { label: 'DOWN A BANDIT', run: () => window.__dogTest.wreck() },
                ],
            })
        }

        // #1473: production-safe feedback state, every build. Dogfight's sim
        // (sim.js) is audited zero-Math.random/zero-Date — patrols are scripted
        // proofs (see README); the only Math.random left in this file is camera
        // shake, which reads state but never writes it. No world to re-seed, so
        // the report is seedless: {tick,done,score=bandits downed,mission}.
        exposeFeedbackState(() => ({ tick: gs ? gs.tick : 0, done: !!gs && gs.end != null, score: gs ? gs.foes.filter((f) => !f.alive).length : 0, mission }))

        return () => {
            unexposeFeedbackState()
            advanceRef.current = null
            if (import.meta.env.DEV) { if (window.__dogTest) delete window.__dogTest; unmountDbg(); unexposeGame() }
            window.removeEventListener('keydown', onDown)
            window.removeEventListener('keyup', onUp)
            window.removeEventListener('blur', onBlur)
            window.removeEventListener('resize', resize)
            window.removeEventListener('pointerdown', onPointer)
            canvas.removeEventListener('pointerdown', onStagePointer)
            cancelAnimationFrame(raf)
            for (const b of booms) scene.remove(b.s)
            for (const b of flashes) { scene.remove(b.s); b.s.material.dispose() }
            for (const b of puffs) { scene.remove(b.s); b.s.material.dispose() }
            for (const b of groundFlashes) { scene.remove(b.s); b.s.material.dispose() }
            for (const f of wreckFires) { scene.remove(f); f.material.dispose() }
            scene.remove(glow); glow.material.dispose()
            disposables.forEach((d) => { if (d.dispose) d.dispose() })
            renderer.forceContextLoss()
            renderer.dispose()
            canvas.remove()
        }
    }, [setMode])

    const handleResume = useCallback(() => { setPaused(false); pausedRef.current = false }, [])
    const play = screen === 'play'

    return (
        <div className="fixed inset-0 bg-black flex items-center justify-center overflow-hidden select-none" style={{ touchAction: 'none', left: 'var(--rail-w, 0px)', right: 'var(--rail-w, 0px)' }}>
            <div ref={stageRef} className="absolute inset-0" />

            <div className={`absolute inset-0 pointer-events-none transition-opacity duration-300 ${play ? 'opacity-100' : 'opacity-0'}`}>
                <div data-hud="left" className={`absolute left-3 flex items-start text-amber-50 font-mono ${compact ? 'flex-wrap gap-2' : 'gap-4'}`} style={{ top: 'calc(6.5rem + var(--sat, 0px))' }}>
                    <div className="bg-black/40 border border-amber-200/30 rounded px-2 py-1 text-center">
                        <canvas data-dial="asi" ref={setHud('asiDial')} className="block" style={{ width: compact ? '64px' : '96px', height: compact ? '64px' : '96px' }} />
                        <div className="text-[9px] tracking-widest opacity-70 mt-0.5">AIRSPEED kt</div>
                        <div id="dog-asi" ref={setHud('asi')} className="text-lg font-bold text-amber-200 leading-5">0</div>
                    </div>
                    <div className="bg-black/40 border border-amber-200/30 rounded px-2 py-1 text-center">
                        <canvas data-dial="alt" ref={setHud('altDial')} className="block" style={{ width: compact ? '64px' : '96px', height: compact ? '64px' : '96px' }} />
                        <div className="text-[9px] tracking-widest opacity-70 mt-0.5">ALT m</div>
                        <div id="dog-alt" ref={setHud('alt')} className="text-lg font-bold text-sky-200 leading-5">0</div>
                        <div ref={setHud('bank')} className="text-base leading-5" style={{ transform: 'rotate(0deg)' }}>◹</div>
                    </div>
                    <div className="bg-black/40 border border-amber-200/30 rounded px-2 py-1">
                        <div className="text-[9px] tracking-widest opacity-70">BELT</div>
                        <div id="dog-belt" ref={setHud('belt')} className="text-xl font-bold text-yellow-100">0</div>
                        <div className="w-10 h-1.5 bg-black/50 mt-1 rounded overflow-hidden">
                            <div ref={setHud('beltBar')} className="h-full bg-yellow-300" style={{ width: '100%' }} />
                        </div>
                        <div className="text-[9px] tracking-widest opacity-70 mt-1">GUNS</div>
                        <div className="w-10 h-1.5 bg-black/50 rounded overflow-hidden">
                            <div id="dog-gunheat" ref={setHud('gunBar')} className="h-full bg-yellow-300" style={{ width: '0%' }} />
                        </div>
                        <div ref={setHud('jam')} className="text-[8px] font-bold text-red-400 leading-3 transition-opacity duration-100" style={{ opacity: 0 }}>JAM</div>
                        <div className="text-[9px] tracking-widest opacity-70 mt-1">THR</div>
                        <div className="w-10 h-2 bg-black/50 rounded overflow-hidden flex items-end">
                            <div ref={setHud('thr')} className="w-full bg-orange-400" style={{ height: '85%' }} />
                        </div>
                    </div>
                    <div className={compact ? 'basis-full [&>div]:w-fit' : ''}>
                        <div ref={setHud('mission')} className="bg-black/40 border border-amber-200/30 rounded px-2 py-1 text-[10px] tracking-widest text-amber-100">DAWN PATROL</div>
                        <div className="mt-1 bg-black/40 border border-amber-200/30 rounded px-2 py-1 text-[10px] text-amber-100">TGT <span ref={setHud('tgt')}>—</span> · <span ref={setHud('hp')} className="text-red-300">✚✚✚✚</span></div>
                    </div>
                </div>
                {/* #11230 gap 2: the column sits below the WATCH pill band
                    (pill 76-120) AND the watch-toast band (128-~164 wrapped
                    on a phone), so the FUEL box is never the thing hidden
                    under chrome — on desktop that clip predated the phone
                    report and dogfightplay now pins both viewports. */}
                <div data-hud="right" className="absolute right-3 flex flex-col gap-1 text-amber-50 font-mono" style={{ top: compact ? 'calc(11rem + var(--sat, 0px))' : 'calc(10rem + var(--sat, 0px))' }}>
                    {/* #13134 THE BOX LIGHT: home distance while the fence line
                        is crossed — the courtesy the autopilot gets for free.
                        Steady, not the tail's blink: a nav state, not an
                        emergency — the call at the fence is the alarm. Top of
                        the stack: the only chip that can light unannounced at
                        any hour, and the top slot is the one the toast band
                        (42% down, wrapped on phones) never reaches. */}
                    <div ref={setHud('home')} id="dog-home" className="bg-black/40 border border-amber-200/60 rounded px-2 py-1 text-center text-amber-200 transition-opacity duration-300" style={{ opacity: 0 }}>
                        <div className="text-[9px] tracking-widest opacity-70">HOME</div>
                        <div ref={setHud('homeNum')} className="text-lg font-bold leading-6">—</div>
                    </div>
                    <div className="bg-black/40 border border-amber-200/30 rounded px-2 py-1 text-center">
                        <div className="text-[9px] tracking-widest opacity-70">FUEL s</div>
                        <div ref={setHud('clock')} className="text-2xl font-bold">170</div>
                    </div>
                    <div className="bg-black/40 border border-amber-200/30 rounded px-2 py-1 text-center">
                        <div className="text-[9px] tracking-widest opacity-70">SKY LEFT</div>
                        <div id="dog-sky" ref={setHud('sky')} className="text-lg font-bold text-amber-200 leading-6">✈✈</div>
                    </div>
                    {/* #11401 THE TAIL LIGHT: red while a bandit lives inside the
                        pilot's own six-o'clock geometry — the blind side finally
                        has a light, at the STALL cadence, with the distance. */}
                    <div ref={setHud('tail')} id="dog-tail" className="bg-black/40 border border-red-400/60 rounded px-2 py-1 text-center text-red-300" style={{ opacity: 0 }}>
                        <div className="text-[9px] tracking-widest opacity-70">TAIL</div>
                        <div ref={setHud('tailNum')} className="text-lg font-bold leading-6">—</div>
                    </div>
                </div>
                <div id="dog-ret" ref={setHud('ret')} className="absolute text-yellow-300/80 font-mono text-xl transition-opacity duration-100" style={{ opacity: 0, transform: 'translate(-50%,-50%)' }}>◎</div>
                {/* #13106: the lead pip — a hollow diamond on where the round arrives */}
                <div id="dog-lead" ref={setHud('lead')} className="absolute w-1.5 h-1.5 border border-yellow-200/70 pointer-events-none transition-opacity duration-100" style={{ opacity: 0, transform: 'translate(-50%,-50%) rotate(45deg)' }} />
                <div ref={setHud('stall')} className="absolute inset-x-0 top-1/3 text-center text-red-500 font-mono font-black text-4xl tracking-widest transition-opacity duration-100" style={{ opacity: 0, textShadow: '0 0 18px #f00' }}>STALL</div>
                <div ref={setHud('toast')} className="absolute inset-x-0 top-[42%] text-center text-amber-100 font-mono font-bold text-xl transition-opacity duration-500" style={{ opacity: 0, textShadow: '0 0 12px #000' }} />
                <div ref={setHud('flash')} className="absolute inset-0 transition-opacity duration-150" style={{ boxShadow: 'inset 0 0 120px 40px rgba(200,20,20,0.5)', opacity: 0 }} />
            </div>

            {screen === 'attract' && (
                <div className="absolute inset-0 bg-black/55 flex flex-col items-center justify-center text-center px-6 pointer-events-none">
                    <h1 className="text-5xl font-black mb-6" style={{ color: '#e8d9a0', textShadow: '3px 0 0 #7a2b1e, -3px 0 0 #3b5aa0, 0 10px 26px #000' }}>WWI DOGFIGHT</h1>
                    <AttractMessage className="mb-6 text-amber-100/80" messages={MESSAGES} />
                    <p className="text-lg font-mono font-bold animate-pulse text-yellow-300">{PRESS}</p>
                    <span className="block mt-4 text-amber-200/70 font-mono font-bold tracking-wider">{WATCH_ATTRACT_HINT}</span>
                </div>
            )}

            {screen === 'over' && end && (
                <div className="absolute inset-0 bg-black/70 flex flex-col items-center justify-center text-amber-50 font-mono px-6">
                    <h2 className={`text-4xl font-black mb-1 ${end.end === 'win' ? 'text-yellow-300' : 'text-red-400'}`}>
                        {end.end === 'win' ? 'PATROL CLEARED' : end.end === 'time' ? 'OUT OF FUEL' : 'SHOT DOWN'}
                    </h2>
                    <p className="text-lg mb-1">{end.why}</p>
                    <p className="text-sm text-amber-200/80 mb-4">
                        {(end.ticks / 30).toFixed(0)} s over {end.belt[1]} rounds in the belt &middot; {(end.belt[1] - end.belt[0])} fired &middot; {4 - end.hp} wounds carried home
                    </p>
                    <p className="text-sm text-amber-100/80 mb-4">
                        {end.end === 'win' && end.mission + 1 < MISSION_COUNT ? (
                            <>
                                R flies it back &middot;{' '}
                                <button
                                    type="button"
                                    onPointerDown={(e) => e.stopPropagation()}
                                    onClick={() => advanceRef.current?.()}
                                    className="pointer-events-auto rounded border border-amber-200/40 bg-amber-200/10 px-2 py-0.5 font-bold text-amber-100"
                                >
                                    N &mdash; NEXT PATROL: {buildMission(end.mission + 1).name}
                                </button>{' '}
                                &middot; any other key returns to the marquee
                            </>
                        ) : end.end === 'win' ? (
                            <>The sky is yours &middot; R flies it back &middot; any other key returns to the marquee</>
                        ) : (
                            <>R flies it back &middot; any other key returns to the marquee</>
                        )}
                    </p>
                    <p className="animate-pulse font-bold">TAP / PRESS ANY KEY</p>
                </div>
            )}

            {/* #1637 WATCH — the proven pilot flies the patrol; any input takes the yoke. */}
            {screen === 'play' && watching && <WatchToast className="absolute z-50" />}
            {/* #1656 — the forgotten-how-to-play tap: start AND watch, one button. */}
            {screen === 'attract' && (
                <div className="absolute inset-x-0 z-[70] flex justify-center pointer-events-none" style={{ bottom: '24%' }}>
                    <AttractWatchButton />
                </div>
            )}
            {screen === 'play' && !paused && (
                <div className="absolute z-50 pointer-events-auto" style={{ top: 'calc(4.75rem + var(--sat, 0px))', right: 'calc(0.75rem + var(--sar, 0px))' }}>
                    <WatchButton on={watching} />
                </div>
            )}
            {paused && <PauseOverlay game={GAMES.find((g) => g.label === 'WWI DOGFIGHT')} onResume={handleResume} />}
            {/* #11235 gap 1: the pad declares only one throttle verb (TH =
                KeyE); throttle-DOWN lived on KeyQ, keyboard-only, so phone
                pilots were locked at ≥ 0.85 for the whole sortie. Same fix
                shape as R-Type: a third face button carries Q as a verb.
                #11230 gap 3: the FLOAT stick owns the left half and paints
                nothing at rest — DOGFIGHT's bright dawn hides the pad exactly
                as SSX's snow (#11129) and Grind City's concrete (#11144) do.
                The house opt-in stickWell (#894) floors the zone at the
                thumb's rest anchor with #894's own dark radial, so the
                steering half is findable at rest on any palette; the drag was
                already honest and stays untouched. */}
            <VirtualControls visible={play && !paused} thirdAction={{ label: 'LO', code: 'KeyQ' }} stickWell />
        </div>
    )
}

export default DogfightGame
