// BOMB DEFUSE — the simultaneous two-hand co-op defusal pair (#1800).
//
// The recorder's fifth title under PLAICRAFT S1 (#1711): every step needs
// BOTH seats inside one sync window — key turns, matched blades, and the
// vent load-share. Solo = your CPU partner covers seat 2 (honest pads inside
// the seeded sim); 2P is a desktop keyboard option (Jon's rule: no second
// touchpad). Rules engine: ./engine.js (pure). Look: a 1990s military field
// disposal unit — gunmetal, rivets, seven-segment fuse, glowing harness,
// analog gauge. All synthesized, RETRO bar (docs/ART.md).
import { useCallback, useEffect, useRef, useState } from 'react'
import PauseOverlay from '../../components/PauseOverlay.jsx'
import VirtualControls from '../../components/VirtualControls.jsx'
import { setPadVerbs, clearPadVerbs } from '../../components/padVerbs'
import Lobby from '../../components/Lobby.jsx'
import { GAMES } from '../../config/games.js'
import {
    exposeGame, unexposeGame, armLiveCapture, contractHoldsLoop, recordLiveTick,
    recordVoiceCmd, isRecording, seedFromQuery, exposeFeedbackState, unexposeFeedbackState,
} from '../../utils/gameContract.js'
import { initAutoRecord, askConsent, beginRun, endRun, startBusy, setStartBusy } from '../../utils/autoRecord.js'
import WatchButton, { WatchToast } from '../../components/WatchButton'
import { isWatchKey, isTakeoverKey, playWatchStart, playWatchStop, watchSfxLog, WATCH_ATTRACT_HINT } from '../../utils/watch'
import { startSpeechListen } from '../../utils/speechListen.js'
import { mountDbg, unmountDbg } from '../../utils/DebugKit.js'
import { makeTransport } from '../../utils/linkPeers.js'
import { createLobby, lobbyRole, relayFromQuery } from '../../utils/lobby.js'
import { createDefuseSync, snapshotNet, restoreNet, packSnap, DROP_GRACE, HASH_EVERY, RESEAT_LEAD, RESEAT_WINDOW } from './net.js'
import * as E from './engine.js'
import { createModelPolicy } from './model.js' // #13145: the WATCH seat's model brain (trained BC policy)
import { sfx, BED } from './audio.js'
import { parseCall } from './voice.js'

const FIXED_DT = 1000 / 60
const W = 640
const H = 360
// #12080 item 2: the cabinet remembers — Joust's law (the SkyhookSalvage
// #9454 precedent): the record key lives behind try/catch, because private
// mode forgets, never throws.
const TOP_KEY = 'arcade.bombdefuse.top'
const loadTop = () => { try { return Number(localStorage.getItem(TOP_KEY) || 0) || 0 } catch { return 0 } }
// #12033 scout: touch-device honesty. A coarse pointer has no arrows and no
// Space, so the crew-size screen must not teach keys it cannot press, and its
// CO-OP tile must refuse (Jon's rule: two players stay a desktop keyboard
// option) instead of silently launching the other crew on a stray tap.
const coarsePointer = () =>
    typeof window !== 'undefined' && !!window.matchMedia && window.matchMedia('(pointer: coarse)').matches

// ---- palette (the unit: gunmetal + olive PCB + hazard) ----------------------
const C = {
    plate: '#31362c', plateHi: '#3c4234', plateLo: '#22261d', edge: '#14170f',
    steel: '#4a5044', steelHi: '#5d6552', steelLo: '#33382c',
    screen: '#0d120c', green: '#7dff9a', greenDim: '#2c5e39', amber: '#ffc23e',
    red: '#ff4a3e', redDim: '#5e1d18', brass: '#d8b23e', chrome: '#c9d2cf',
    wire: ['#e04338', '#3f7de0', '#49c25f', '#e8cf3e'],
    ink: '#0c0f08', label: '#9aa68b',
}
const WIRE_GLOW = ['rgba(224,67,56,0.5)', 'rgba(63,125,224,0.5)', 'rgba(73,194,95,0.5)', 'rgba(232,207,62,0.5)']

const ATTRACT_MSGS = [
    'EVERY STEP NEEDS BOTH PLAYERS',
    'TURN TWO KEYS  ·  SNIP MATCHED BLADES',
    'ONE HOLDS THE BAR  ·  ONE SEATS THE NEEDLE',
    'STRIKES EAT TIME — THE CLOCK IS THE DANGER',
    'SOLO: A CPU PARTNER COVERS SEAT 2',
]

const humanSeed = () => {
    const pin = seedFromQuery()
    return pin != null ? (pin >>> 0 || 1) : 1 + Math.floor(Math.random() * 65535)
}

// #2363 haptics: the deck lands on a phone that can feel it. navigator.vibrate
// is permission-free where it exists (Android) and absent on iOS Safari, so
// probe the API and a touch screen — never ask, never block, never assume.
// The sound still tells the whole story; the buzz is the weight.
function buzz(pattern) {
    try {
        if (typeof navigator !== 'undefined' && 'ontouchstart' in navigator && typeof navigator.vibrate === 'function') {
            navigator.vibrate(pattern)
        }
    } catch { /* a silent deck is fine — the sound carries */ }
}

// seven-segment digit map (a, b, c, d, e, f, g)
const SEG = [[1, 1, 1, 1, 1, 1, 0], [0, 1, 1, 0, 0, 0, 0], [1, 1, 0, 1, 1, 0, 1], [1, 1, 1, 1, 0, 0, 1],
    [0, 1, 1, 0, 0, 1, 1], [1, 0, 1, 1, 0, 1, 1], [1, 0, 1, 1, 1, 1, 1], [1, 1, 1, 0, 0, 0, 0],
    [1, 1, 1, 1, 1, 1, 1], [1, 1, 1, 1, 0, 1, 1]]

function drawSeg(g, x, y, d, w, h, col, glow) {
    const s = SEG[d] ?? [0, 0, 0, 0, 0, 0, 0]
    const t = Math.max(2, Math.round(h * 0.14))
    const on = (i) => {
        g.fillStyle = col
        if (glow) { g.shadowColor = col; g.shadowBlur = 7 }
        return i
    }
    const bar = (bx, by, bw, bh) => g.fillRect(bx, by, bw, bh)
    if (on(s[0])) bar(x + t, y, w - 2 * t, t)
    if (on(s[1])) bar(x + w - t, y + t, t, (h - 3 * t) / 2)
    if (on(s[2])) bar(x + w - t, y + (h + t) / 2, t, (h - 3 * t) / 2)
    if (on(s[3])) bar(x + t, y + h - t, w - 2 * t, t)
    if (on(s[4])) bar(x, y + (h + t) / 2, t, (h - 3 * t) / 2)
    if (on(s[5])) bar(x, y + t, t, (h - 3 * t) / 2)
    if (on(s[6])) bar(x + t, y + (h - t) / 2, w - 2 * t, t)
    g.shadowBlur = 0
}

function drawSegText(g, x, y, text, dh, col, glow) {
    const w = Math.round(dh * 0.52)
    let cx = x
    for (const ch of String(text)) {
        if (ch === ':') {
            g.fillStyle = col
            g.fillRect(cx + 1, y + dh * 0.3, 3, 3)
            g.fillRect(cx + 1, y + dh * 0.62, 3, 3)
            cx += w
        } else if (ch === ' ') cx += w
        else { drawSeg(g, cx, y, Number(ch), w, dh, col, glow); cx += w + 2 }
    }
}

// #8116 art pass — socketed indicator lamp: seated shadow, steel bezel ring,
// domed glass with a specular. Lit lamps carry the halo; dark ones a rim light.
// The face's hardware vocabulary (#5084 brushed steel, #6064 knurled dials)
// applied to the banks that were flat fills. Pure view; fixed coordinates.
function drawLamp(g, x, y, r, on, col, dimCol) {
    g.fillStyle = 'rgba(0,0,0,0.45)'
    g.beginPath(); g.arc(x, y + 1, r + 2.5, 0, 7); g.fill()
    const bz = g.createRadialGradient(x - r * 0.4, y - r * 0.5, 1, x, y, r + 2)
    bz.addColorStop(0, C.steelHi); bz.addColorStop(0.7, C.steel); bz.addColorStop(1, C.steelLo)
    g.fillStyle = bz
    g.beginPath(); g.arc(x, y, r + 2, 0, 7); g.fill()
    g.strokeStyle = C.edge
    g.beginPath(); g.arc(x, y, r + 2, 0, 7); g.stroke()
    const gl = g.createRadialGradient(x - r * 0.3, y - r * 0.35, 0.5, x, y, r)
    if (on) {
        g.shadowColor = col; g.shadowBlur = 8
        gl.addColorStop(0, '#ffffff'); gl.addColorStop(0.3, col); gl.addColorStop(1, dimCol)
    } else {
        gl.addColorStop(0, 'rgba(255,255,255,0.10)'); gl.addColorStop(0.5, dimCol); gl.addColorStop(1, '#0b0d08')
    }
    g.fillStyle = gl
    g.beginPath(); g.arc(x, y, r, 0, 7); g.fill()
    g.shadowBlur = 0
    g.fillStyle = 'rgba(255,255,255,0.5)'
    g.beginPath(); g.arc(x - r * 0.35, y - r * 0.4, r * 0.22, 0, 7); g.fill()
}

// chassis + PCB — static texture built once (grain is decor, not sim)
let chassisTex = null
function chassis() {
    if (chassisTex) return chassisTex
    const cv = document.createElement('canvas')
    cv.width = W; cv.height = H
    const g = cv.getContext('2d')
    g.fillStyle = C.edge; g.fillRect(0, 0, W, H)
    g.fillStyle = C.plate; g.fillRect(6, 6, W - 12, H - 12)
    const grad = g.createLinearGradient(0, 0, 0, H)
    grad.addColorStop(0, 'rgba(255,255,255,0.05)')
    grad.addColorStop(1, 'rgba(0,0,0,0.28)')
    g.fillStyle = grad; g.fillRect(6, 6, W - 12, H - 12)
    for (let i = 0; i < 2400; i++) {
        g.fillStyle = Math.random() > 0.5 ? 'rgba(255,255,255,0.02)' : 'rgba(0,0,0,0.05)'
        g.fillRect(Math.random() * W, Math.random() * H, 1, 1)
    }
    // #6843 ART pass — the outer band stayed a flat fill after #5084 gave the
    // bomb body its brushed steel (ART.md rule 3: texture, not flat fills).
    // Hardware is fixed-coordinate (no RNG), so replay pixels stay stable:
    // conduit runs with clamp brackets down both side bands, panel seam grooves
    // above and below the body, and a stencilled data plate bottom centre.
    for (const tx of [28, 64, W - 36, W - 72]) {
        g.fillStyle = C.edge; g.fillRect(tx - 1, 92, 10, 216)
        g.fillStyle = '#20241a'; g.fillRect(tx, 92, 8, 216)
        g.fillStyle = 'rgba(255,255,255,0.10)'; g.fillRect(tx + 1, 92, 2, 216)
        g.fillStyle = 'rgba(0,0,0,0.30)'; g.fillRect(tx + 6, 92, 2, 216)
    }
    for (const tx of [28, 64, W - 36, W - 72]) {
        for (const ty of [120, 200, 280]) {
            g.fillStyle = C.steelLo; g.fillRect(tx - 3, ty - 4, 14, 9)
            g.fillStyle = C.steelHi; g.fillRect(tx - 3, ty - 4, 14, 2)
            g.fillStyle = C.edge; g.fillRect(tx - 3, ty + 3, 14, 2)
            g.fillStyle = '#181b12'
            g.beginPath(); g.arc(tx + 0.5, ty - 0.5, 1.5, 0, 7); g.fill()
            g.beginPath(); g.arc(tx + 7.5, ty - 0.5, 1.5, 0, 7); g.fill()
        }
    }
    for (const gy of [70, 326]) {
        g.fillStyle = 'rgba(0,0,0,0.35)'; g.fillRect(6, gy, W - 12, 2)
        g.fillStyle = 'rgba(255,255,255,0.08)'; g.fillRect(6, gy + 2, W - 12, 1)
    }
    // data plate, bottom centre between the score readout and the P2 tag
    g.fillStyle = C.steelLo; g.fillRect(284, 334, 72, 14)
    g.fillStyle = C.steelHi; g.fillRect(284, 334, 72, 1)
    g.fillStyle = C.edge; g.fillRect(284, 347, 72, 1)
    g.fillStyle = '#181b12'
    g.beginPath(); g.arc(288, 341, 1.5, 0, 7); g.fill()
    g.beginPath(); g.arc(352, 341, 1.5, 0, 7); g.fill()
    g.font = '7px "Press Start 2P", monospace'
    g.fillStyle = C.label; g.textAlign = 'center'
    g.fillText('LOT 7-B', 320, 344)
    g.textAlign = 'left'
    // rivets
    for (const [rx, ry] of [[16, 16], [W - 16, 16], [16, H - 16], [W - 16, H - 16], [W / 2 - 4, 12], [W / 2 + 4, 12]]) {
        g.fillStyle = '#181b12'; g.beginPath(); g.arc(rx, ry, 4, 0, 7); g.fill()
        g.fillStyle = '#575e4b'; g.beginPath(); g.arc(rx - 1, ry - 1, 2, 0, 7); g.fill()
    }
    // hazard stripe corners
    g.save()
    g.beginPath(); g.rect(6, 6, 90, 12); g.clip()
    for (let i = -20; i < 110; i += 14) { g.fillStyle = '#d7a41f'; g.save(); g.translate(i, 6); g.rotate(0.5); g.fillRect(0, -8, 7, 40); g.restore() }
    g.restore()
    g.save()
    g.beginPath(); g.rect(W - 96, H - 18, 90, 12); g.clip()
    for (let i = -20; i < 110; i += 14) { g.fillStyle = '#d7a41f'; g.save(); g.translate(W - 96 + i, H - 18); g.rotate(0.5); g.fillRect(0, -8, 7, 40); g.restore() }
    g.restore()
    chassisTex = cv
    return cv
}

// #2357 — chassis geometry, single source of truth: the steel plate drawBombView
// paints the body on. The boom's fragments spawn FROM this rect (blast centre
// derived), so the burst emanates from the object, and the gates can pin chunk
// origins inside it. Values match drawBombView's plate fill exactly.
const BOMB_BODY = { x: 100, y: 78, w: 440, h: 242 }
const BLAST_X = BOMB_BODY.x + BOMB_BODY.w / 2
const BLAST_Y = BOMB_BODY.y + BOMB_BODY.h / 2
// the deck the chunks slam onto — the unit's bench lip, clear of the HUD strip
const CHUNK_FLOOR = 322

// ART pass (#5084) — the case was one flat fillRect of C.steel (ART.md rule 3:
// texture, not flat fills). Brushed-steel plate pre-rendered once from a FIXED
// seed: the grain is decor, never sim (same contract as chassis()), but pinned
// so a replay's pixels are stable across loads — chassis() uses Math.random,
// this one carries its own LCG. Drawn under every control (fuse plate, gauge,
// arm boxes are opaque and paint over it), so seams may pass behind fittings.
let caseTexCv = null
function caseTex() {
    if (caseTexCv) return caseTexCv
    const cv = document.createElement('canvas')
    cv.width = BOMB_BODY.w; cv.height = BOMB_BODY.h
    const g = cv.getContext('2d')
    let s = 0xB0B5
    const rnd = () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296 }
    // base: vertical brushed gradient, light top -> dark bottom
    const grad = g.createLinearGradient(0, 0, 0, BOMB_BODY.h)
    grad.addColorStop(0, C.steelHi); grad.addColorStop(0.5, C.steel); grad.addColorStop(1, C.steelLo)
    g.fillStyle = grad; g.fillRect(0, 0, BOMB_BODY.w, BOMB_BODY.h)
    // brush streaks — long horizontal hairlines, mixed light/dark. #9159 pass:
    // the grain was at whisper alpha (0.03-0.09) and the face read as flat
    // olive paint at play scale; now the grain is visible but still era-appropriate.
    for (let i = 0; i < 200; i++) {
        const y = Math.floor(rnd() * BOMB_BODY.h)
        const x = Math.floor(rnd() * BOMB_BODY.w * 0.7)
        const w = 30 + rnd() * 170
        g.fillStyle = rnd() > 0.5
            ? `rgba(255,255,255,${(0.05 + rnd() * 0.07).toFixed(3)})`
            : `rgba(0,0,0,${(0.06 + rnd() * 0.09).toFixed(3)})`
        g.fillRect(x, y, w, 1)
    }
    // directional brush bands — a few wider 2px runs so the grain reads as
    // brushed metal direction, not noise (#9159)
    for (let i = 0; i < 8; i++) {
        const y = Math.floor(rnd() * (BOMB_BODY.h - 2))
        g.fillStyle = rnd() > 0.5
            ? `rgba(255,255,255,${(0.04 + rnd() * 0.03).toFixed(3)})`
            : `rgba(0,0,0,${(0.05 + rnd() * 0.04).toFixed(3)})`
        g.fillRect(0, y, BOMB_BODY.w, 2)
    }
    // grain specks — #10213: one legible step stronger at play scale (the
    // rung-7 pass found the face still reading flat olive between fixtures)
    for (let i = 0; i < 1100; i++) {
        g.fillStyle = rnd() > 0.5 ? 'rgba(255,255,255,0.055)' : 'rgba(0,0,0,0.085)'
        g.fillRect(Math.floor(rnd() * BOMB_BODY.w), Math.floor(rnd() * BOMB_BODY.h), 1, 1)
    }
    // panel seams — one horizontal above the seat row, one vertical at center;
    // both pass behind the opaque gauge/fuse plate where they cross them.
    // #9159: seams strengthened a touch so the panel division reads at 1x.
    g.fillStyle = 'rgba(0,0,0,0.3)'; g.fillRect(0, 120, BOMB_BODY.w, 1)
    g.fillStyle = 'rgba(255,255,255,0.1)'; g.fillRect(0, 121, BOMB_BODY.w, 1)
    g.fillStyle = 'rgba(0,0,0,0.3)'; g.fillRect(220, 0, 1, BOMB_BODY.h)
    g.fillStyle = 'rgba(255,255,255,0.1)'; g.fillRect(221, 0, 1, BOMB_BODY.h)
    // rivet lines along both seams (#9159) — dark socket, bright rim, the
    // corner-screw vocabulary at seam scale; rivets under instruments hide naturally
    const rivet = (rx, ry) => {
        g.fillStyle = 'rgba(0,0,0,0.45)'; g.beginPath(); g.arc(rx, ry, 2, 0, 7); g.fill()
        g.fillStyle = 'rgba(255,255,255,0.2)'; g.beginPath(); g.arc(rx - 0.5, ry - 0.5, 1, 0, 7); g.fill()
    }
    for (let rx = 16; rx < BOMB_BODY.w; rx += 32) rivet(rx, 120)
    for (let ry = 16; ry < BOMB_BODY.h; ry += 32) rivet(220, ry)
    // stencilled technical marks (#9159) — what a real field unit's face carries:
    // a serial plate, a warning stencil, a calibration tick row. Painted-on ink:
    // dark body + 1px light emboss below, alpha kept faint so instruments read over them.
    g.font = '6px "Press Start 2P", monospace'
    g.textAlign = 'left'
    const stencil = (txt, sx, sy) => {
        g.fillStyle = 'rgba(0,0,0,0.28)'; g.fillText(txt, sx, sy)
        g.fillStyle = 'rgba(255,255,255,0.06)'; g.fillText(txt, sx, sy + 1)
    }
    stencil('S/N 0048-117', 330, 78)
    g.strokeStyle = 'rgba(0,0,0,0.3)'; g.lineWidth = 1
    g.beginPath(); g.moveTo(104, 186); g.lineTo(110, 197); g.lineTo(98, 197); g.closePath(); g.stroke()
    g.fillStyle = 'rgba(0,0,0,0.3)'; g.fillRect(103.5, 190, 1, 4); g.fillRect(103.5, 195, 1, 1)
    for (let i = 0; i < 6; i++) {
        g.fillStyle = 'rgba(0,0,0,0.26)'; g.fillRect(340 + i * 12, 236, 1, 5)
        g.fillStyle = 'rgba(255,255,255,0.07)'; g.fillRect(341 + i * 12, 236, 1, 5)
    }
    g.textAlign = 'center'
    // edge wear — short bright scratches near the rim
    for (let i = 0; i < 10; i++) {
        const edge = i % 4
        const x = edge === 0 || edge === 2 ? 6 + rnd() * (BOMB_BODY.w - 40) : (edge === 1 ? BOMB_BODY.w - 14 : 4)
        const y = edge === 0 ? 5 : edge === 2 ? BOMB_BODY.h - 12 : 20 + rnd() * (BOMB_BODY.h - 60)
        g.fillStyle = `rgba(255,255,255,${(0.08 + rnd() * 0.08).toFixed(3)})`
        g.fillRect(Math.floor(x), Math.floor(y), edge === 1 || edge === 3 ? 1 : 8 + rnd() * 14, edge === 1 || edge === 3 ? 8 + rnd() * 14 : 1)
    }
    // corner screws — dark socket, bright rim, slot
    for (const [rx, ry] of [[14, 14], [BOMB_BODY.w - 14, 14], [14, BOMB_BODY.h - 14], [BOMB_BODY.w - 14, BOMB_BODY.h - 14]]) {
        g.fillStyle = 'rgba(0,0,0,0.4)'; g.beginPath(); g.arc(rx, ry, 5, 0, 7); g.fill()
        g.fillStyle = C.steelHi; g.beginPath(); g.arc(rx - 1, ry - 1, 3, 0, 7); g.fill()
        g.strokeStyle = 'rgba(0,0,0,0.55)'; g.beginPath(); g.moveTo(rx - 2, ry); g.lineTo(rx + 2, ry); g.stroke()
    }
    // inner bevel — light top/left, dark bottom/right
    g.fillStyle = 'rgba(255,255,255,0.10)'; g.fillRect(0, 0, BOMB_BODY.w, 1); g.fillRect(0, 0, 1, BOMB_BODY.h)
    g.fillStyle = 'rgba(0,0,0,0.25)'; g.fillRect(0, BOMB_BODY.h - 1, BOMB_BODY.w, 1); g.fillRect(BOMB_BODY.w - 1, 0, 1, BOMB_BODY.h)
    caseTexCv = cv
    return cv
}

// #6075 art pass 3 — OVERLAY PLATE GRAIN. The select/intro panels were flat
// translucent slabs (ART.md rule 3) floating over the case they belong to, while
// every other surface carries the machined vocabulary (#5084 brushed steel,
// bakelite bevel + rivets). One pre-rendered grain canvas per panel size —
// brush streaks + specks + inner bevel + corner rivets, the caseTex/bakelite
// language scaled to the panel — drawn OVER the caller's own fill so the
// see-through base stays. Fixed LCG seed per call site: the grain is decor,
// never sim, and replay pixels are stable (same contract as caseTex()).
const panelGrainCv = new Map()
function panelGrain(w, h, seed) {
    const key = `${w}x${h}x${seed}`
    if (panelGrainCv.has(key)) return panelGrainCv.get(key)
    const cv = document.createElement('canvas')
    cv.width = w; cv.height = h
    const g = cv.getContext('2d')
    let s = seed
    const rnd = () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296 }
    // brush streaks — long horizontal hairlines, mixed light/dark (caseTex)
    const streaks = Math.max(8, Math.floor(w * h / 220))
    for (let i = 0; i < streaks; i++) {
        const y = Math.floor(rnd() * h)
        const x = Math.floor(rnd() * w * 0.7)
        const sw = 20 + rnd() * Math.min(120, w * 0.5)
        g.fillStyle = rnd() > 0.5
            ? `rgba(255,255,255,${(0.03 + rnd() * 0.04).toFixed(3)})`
            : `rgba(0,0,0,${(0.05 + rnd() * 0.06).toFixed(3)})`
        g.fillRect(x, y, sw, 1)
    }
    // grain specks
    const specks = Math.max(24, Math.floor(w * h / 26))
    for (let i = 0; i < specks; i++) {
        g.fillStyle = rnd() > 0.5 ? 'rgba(255,255,255,0.03)' : 'rgba(0,0,0,0.055)'
        g.fillRect(Math.floor(rnd() * w), Math.floor(rnd() * h), 1, 1)
    }
    // inner bevel — light top/left, dark bottom/right (bakelite #5084)
    g.fillStyle = 'rgba(255,255,255,0.08)'; g.fillRect(0, 0, w, 1); g.fillRect(0, 0, 1, h)
    g.fillStyle = 'rgba(0,0,0,0.35)'; g.fillRect(0, h - 1, w, 1); g.fillRect(w - 1, 0, 1, h)
    // corner rivets — dark socket, bright rim (bakelite #5084)
    const inset = Math.min(6, Math.floor(Math.min(w, h) / 4))
    for (const [rx, ry] of [[inset, inset], [w - inset, inset], [inset, h - inset], [w - inset, h - inset]]) {
        g.fillStyle = 'rgba(0,0,0,0.5)'; g.beginPath(); g.arc(rx, ry, 2.5, 0, 7); g.fill()
        g.fillStyle = '#575e4b'; g.beginPath(); g.arc(rx - 0.5, ry - 0.5, 1.2, 0, 7); g.fill()
    }
    panelGrainCv.set(key, cv)
    return cv
}
// seat a panel's grain at its rect (caller paints base fill + accent stroke)
const panelPlate = (g, x, y, w, h, seed) => { g.drawImage(panelGrain(w, h, seed), x, y) }

// #2363: MATERIAL MAP — the case is not one metal. A torn chunk carries the
// MATERIAL of the region it came off: the steel chassis, the bakelite arm
// panels, the brass step-dot fittings, the fuse glass. Source rects match the
// silhouettes drawBombView paints, so a shard reads AS the part it tore off.
// View-only: these constants are paint law, never sim state.
const MAT_ZONES = {
    bakelite: [{ x: 124, y: 206, w: 52, h: 44 }, { x: 464, y: 206, w: 52, h: 44 }],
    brass: [{ x: 418, y: 96, w: 88, h: 18 }],
    glass: [{ x: 228, y: 86, w: 184, h: 44 }],
}
// weighted family roll — steel still owns the boom, but every burst reads mixed
const MAT_ROLL = () => (Math.random() < 0.5 ? 'steel' : Math.random() < 0.72 ? 'bakelite' : Math.random() < 0.5 ? 'brass' : 'glass')
// RACK BANKS — the raised silhouettes on the case face. A falling chunk that
// crosses a bank's top edge CLANKS off it instead of ghosting through the
// lamp bank / step dots / cutter columns. Cheap AABB against the y it fell
// from; the counters ride boomFx so the harness can pin the law.
const RACK_BANKS = [
    { x: 114, y: 200, w: 66, h: 104 },  // cutter/key column, seat 1
    { x: 458, y: 200, w: 66, h: 104 },  // cutter/key column, seat 2
    { x: 114, y: 96, w: 62, h: 24 },    // strike-lamp bank
    { x: 414, y: 92, w: 96, h: 28 },    // step-dot bank
]

// #2363: one chunk's paint-frame step, factored out of the draw loop so the
// drive harness can prove a rack clank deterministically (clankProbe) instead
// of gambling on where Math.random threw the body. Deck bounce keeps its
// #2357 law: 2 damped bounces (0.45), then settle and skid.
const stepChunk = (c, hud) => {
    const prevY = c.y
    c.x += c.vx; c.y += c.vy; c.vy += 0.32; c.rot += c.vr; c.life--
    if (c.vy > 0) {
        // rack clank: the chunk's flight crossed a bank's top edge this frame
        for (const b of RACK_BANKS) {
            if (prevY <= b.y && c.y >= b.y && c.x > b.x && c.x < b.x + b.w) {
                c.y = b.y - 1
                c.vy = -c.vy * 0.34; c.vx *= 0.8; c.vr = c.vr * 0.5 + (Math.random() - 0.5) * 0.12
                c.bankHit++; hud.banked++
                hud.sparks.push(...Array.from({ length: 3 }, () => ({ x: c.x + (Math.random() - 0.5) * c.w, y: b.y, vx: (Math.random() - 0.5) * 2.4, vy: -Math.random() * 1.6, life: 10 })))
                break
            }
        }
        if (c.vy > 0 && c.y >= CHUNK_FLOOR) {
            if (c.bounces > 0) {
                c.y = CHUNK_FLOOR; c.vy = -c.vy * 0.45; c.vx *= 0.72; c.vr *= 0.5; c.bounces--
            } else {
                c.y = CHUNK_FLOOR; c.vy = 0; c.vx *= 0.86; c.vr *= 0.9
            }
        }
    }
}

// ---- the bomb face -----------------------------------------------------------
function drawBombView(g, gs, now, opts = {}) {
    const dim = opts.dim || 0
    // after the win the run is past its last bomb — show the closed case only
    const st = gs.done ? null : E.curStep(gs)
    const live = !gs.done && gs.intro <= 0 && opts.paused !== true
    const cx = 320, cy = 200

    // bomb body — steel case (#2357: the plate fill is BOMB_BODY — the same rect
    // the boom spawns its chunks from, so origin gates can trust the geometry)
    g.save()
    g.fillStyle = C.steelLo; g.fillRect(96, 74, 448, 250)
    // #5084: brushed-steel plate instead of a flat fill (ART.md rule 3)
    g.drawImage(caseTex(), BOMB_BODY.x, BOMB_BODY.y)
    g.strokeStyle = C.steelHi; g.lineWidth = 2; g.strokeRect(104, 82, 432, 234)
    g.strokeStyle = C.ink; g.strokeRect(96, 74, 448, 250)

    // #1812 item 3: scorch decals — soot blotches from the last boom, drawn
    // onto the case under the controls. Pure paint; module state (below); the
    // sim has never heard of them.
    for (const d of scorchDecals) {
        g.fillStyle = `rgba(10,8,5,${d.a.toFixed(3)})`
        g.beginPath(); g.arc(d.x, d.y, d.r, 0, 7); g.fill()
        g.fillStyle = `rgba(28,20,10,${(d.a * 0.5).toFixed(3)})`
        g.beginPath(); g.arc(d.x - d.r * 0.4, d.y - d.r * 0.3, d.r * 0.55, 0, 7); g.fill()
    }

    // fuse plate — #8116 art pass: was a naked black rect on brushed steel, the
    // one flat decal on a machined face. Now a socketed instrument: steel bezel
    // frame with corner screws, recessed glass mouth, and sheen bands drawn OVER
    // the digits so the readout sits behind glass. Fixed coords, no RNG.
    g.fillStyle = C.steelLo; g.fillRect(cx - 98, 82, 196, 52)
    g.fillStyle = C.steelHi; g.fillRect(cx - 98, 82, 196, 1)
    g.fillStyle = C.edge; g.fillRect(cx - 98, 133, 196, 1)
    for (const [sx, sy] of [[cx - 94, 87], [cx + 94, 87], [cx - 94, 129], [cx + 94, 129]]) {
        g.fillStyle = 'rgba(0,0,0,0.45)'; g.beginPath(); g.arc(sx, sy, 2.5, 0, 7); g.fill()
        g.fillStyle = C.steelHi; g.beginPath(); g.arc(sx - 0.5, sy - 0.5, 1.5, 0, 7); g.fill()
    }
    g.fillStyle = C.screen; g.fillRect(cx - 92, 86, 184, 44)
    const rec = g.createLinearGradient(0, 86, 0, 97)
    rec.addColorStop(0, 'rgba(0,0,0,0.55)'); rec.addColorStop(1, 'rgba(0,0,0,0)')
    g.fillStyle = rec; g.fillRect(cx - 92, 86, 184, 11)
    const secs = Math.max(0, Math.ceil(gs.fuse / 60))
    const fuseCol = secs <= 10 ? C.red : secs <= 20 ? C.amber : C.green
    const blink = secs <= 10 && Math.floor(now / 250) % 2 === 0
    drawSegText(g, cx - 66, 92, `${String(Math.floor(secs / 60)).padStart(2, '0')}:${String(secs % 60).padStart(2, '0')}`, 32, blink ? '#200806' : fuseCol, true)
    // glass: diagonal sheen bands + corner vignette over the digits
    g.save()
    g.beginPath(); g.rect(cx - 92, 86, 184, 44); g.clip()
    g.fillStyle = 'rgba(255,255,255,0.05)'
    g.beginPath(); g.moveTo(cx - 58, 86); g.lineTo(cx - 30, 86); g.lineTo(cx - 72, 130); g.lineTo(cx - 100, 130); g.closePath(); g.fill()
    g.fillStyle = 'rgba(255,255,255,0.03)'
    g.beginPath(); g.moveTo(cx - 16, 86); g.lineTo(cx - 4, 86); g.lineTo(cx - 46, 130); g.lineTo(cx - 58, 130); g.closePath(); g.fill()
    const vg = g.createRadialGradient(cx, 108, 34, cx, 108, 112)
    vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(0,0,0,0.35)')
    g.fillStyle = vg; g.fillRect(cx - 92, 86, 184, 44)
    g.restore()
    g.font = '8px "Press Start 2P", monospace'; g.textAlign = 'center'
    g.fillStyle = C.label; g.fillText('FUSE', cx, 146)

    // step dots — #8116: socketed square LEDs in the lamp language, not flat chips
    if (st) {
    const n = gs.bombs[gs.bomb].steps.length
    for (let i = 0; i < n; i++) {
        const done = i < gs.step
        const cur = gs.step === i
        const dx = cx + 100 + i * 16, dy = 100
        g.fillStyle = 'rgba(0,0,0,0.45)'; g.fillRect(dx - 2, dy - 1, 15, 15)
        g.fillStyle = C.steelLo; g.fillRect(dx - 2, dy - 2, 15, 15)
        g.fillStyle = C.steelHi; g.fillRect(dx - 2, dy - 2, 15, 1)
        g.fillStyle = C.edge; g.fillRect(dx - 2, dy + 12, 15, 1)
        const col = done ? C.green : cur ? C.amber : '#1c1f16'
        if (done || cur) { g.shadowColor = col; g.shadowBlur = 6 }
        g.fillStyle = col; g.fillRect(dx, dy, 11, 11)
        g.shadowBlur = 0
        g.fillStyle = 'rgba(255,255,255,0.35)'; g.fillRect(dx + 1, dy + 1, 9, 2)
        g.fillStyle = 'rgba(0,0,0,0.3)'; g.fillRect(dx + 1, dy + 8, 9, 2)
    }
    g.fillStyle = C.label; g.fillText(`BOMB ${gs.bomb + 1}/${E.BOMBS}`, cx + 100 + (n * 16) / 2 - 2, 130)

    // strike lamps (left bank) — #8116: socketed dome lamps, not flat circles
    for (let i = 0; i < Math.max(3, gs.strikes); i++) {
        drawLamp(g, 124 + i * 15, 108, 5, i < gs.strikes, C.red, C.redDim)
    }
    g.fillStyle = C.label; g.fillText('STRIKES', 124 + Math.max(2, gs.strikes - 1) * 7, 130)

    // kind-specific panel
    if (st.kind === E.SYNC) {
        // #11376 rung-7 art pass — the SYNC centre band was bare brushed steel:
        // CUT answers the middle of the plate with four cables, VENT with a
        // gauge, but SYNC — the first step of every bomb and the face of the
        // attract — left the namesake bomb without visible guts. A recessed
        // charge-core window now seats in that band (same x-extent as the SYNC
        // WINDOW bezel, so the column reads as one instrument stack): olive
        // board, copper trace bus running into a bakelite det block, and a
        // socketed LED charge ladder whose comet sweeps on wall-clock time.
        // Pure view: static hardware + one `now`-driven light; the sim never
        // hears about it. Geometry clears the dial pre-flash rings (x <= 180 /
        // x >= 460), the P1/P2 chips (y >= 245 at x 150/490), the dial harness
        // runs (x 146..154 / 486..494) and the keybus well below (y >= 254).
        {
            const WX = 216, WY = 186, WW = 208, WH = 60
            // seated contact shadow, then the recess walls (keybus vocabulary)
            g.fillStyle = 'rgba(0,0,0,0.4)'; g.fillRect(WX, WY + 2, WW, WH)
            g.fillStyle = C.plateLo; g.fillRect(WX, WY, WW, WH)
            g.fillStyle = 'rgba(0,0,0,0.5)'; g.fillRect(WX, WY, WW, 2)
            g.fillStyle = 'rgba(0,0,0,0.28)'; g.fillRect(WX, WY, 2, WH)
            g.fillStyle = 'rgba(255,255,255,0.07)'; g.fillRect(WX, WY + WH - 1, WW, 1)
            // olive board inset in the well — a second material, not more steel
            g.fillStyle = '#26301f'; g.fillRect(WX + 6, WY + 6, WW - 12, WH - 12)
            g.fillStyle = 'rgba(255,255,255,0.05)'; g.fillRect(WX + 6, WY + 6, WW - 12, 1)
            g.fillStyle = 'rgba(0,0,0,0.35)'; g.fillRect(WX + 6, WY + WH - 7, WW - 12, 1)
            // copper trace bus — three runs into the det block, vias at the ends
            const detL = WX + 92, detR = WX + 116   // 308..332
            g.lineWidth = 2
            for (const ty of [WY + 24, WY + 31, WY + 38]) {   // 210 / 217 / 224
                g.strokeStyle = '#8a5a2b'
                g.beginPath(); g.moveTo(WX + 12, ty); g.lineTo(detL, ty); g.stroke()
                g.beginPath(); g.moveTo(detR, ty); g.lineTo(WX + WW - 12, ty); g.stroke()
            }
            g.lineWidth = 1
            for (const ty of [WY + 24, WY + 31, WY + 38]) {
                for (const vx of [WX + 12, detL - 2, detR + 2, WX + WW - 12]) {
                    g.fillStyle = '#c98f4e'; g.beginPath(); g.arc(vx, ty, 1.5, 0, 7); g.fill()
                    g.fillStyle = '#3a2513'; g.beginPath(); g.arc(vx, ty, 0.6, 0, 7); g.fill()
                }
            }
            // det block — bakelite well with corner rivets and a stencil
            g.fillStyle = C.edge; g.fillRect(detL, WY + 20, detR - detL, 24)
            g.fillStyle = 'rgba(255,255,255,0.08)'; g.fillRect(detL, WY + 20, detR - detL, 1)
            g.fillStyle = 'rgba(0,0,0,0.4)'; g.fillRect(detL, WY + 43, detR - detL, 1)
            for (const [rvx, rvy] of [[detL + 4, WY + 24], [detR - 4, WY + 24], [detL + 4, WY + 40], [detR - 4, WY + 40]]) {
                g.fillStyle = 'rgba(0,0,0,0.5)'; g.beginPath(); g.arc(rvx, rvy, 1.8, 0, 7); g.fill()
                g.fillStyle = '#575e4b'; g.beginPath(); g.arc(rvx - 0.5, rvy - 0.5, 0.9, 0, 7); g.fill()
            }
            g.textAlign = 'center'
            g.font = '7px "Press Start 2P", monospace'
            g.fillStyle = 'rgba(154,166,139,0.75)'
            g.fillText('DET', (detL + detR) / 2, WY + 35)
            // LED charge ladder — socketed domes; the comet sweeps one lamp per
            // 180ms so the core has a heartbeat even when nothing is pressed
            const lit = Math.floor(now / 180) % 7
            for (let i = 0; i < 7; i++) {
                drawLamp(g, 244 + i * 26, WY + 12, 3.5, i === lit, C.green, C.greenDim)
            }
            // stencil label on the board's bottom lip
            g.fillStyle = 'rgba(154,166,139,0.5)'
            g.fillText('CHARGE', cx, WY + 53)
            // well corner rivets
            for (const [rvx, rvy] of [[WX + 5, WY + 5], [WX + WW - 5, WY + 5], [WX + 5, WY + WH - 5], [WX + WW - 5, WY + WH - 5]]) {
                g.fillStyle = 'rgba(0,0,0,0.5)'; g.beginPath(); g.arc(rvx, rvy, 2, 0, 7); g.fill()
                g.fillStyle = '#575e4b'; g.beginPath(); g.arc(rvx - 0.5, rvy - 0.5, 1, 0, 7); g.fill()
            }
        }
        // #10213 rung-7 art pass — the dead olive field below the dials. A
        // recessed key-bus sub-plate (#8116 vocabulary: dark well, top inner
        // shadow, lit bottom lip, panelGrain + rivets) carrying stencil zone
        // marks under each dial column, and a two-wire harness run crimped
        // from each dial socket down into the plate. The dials stop floating
        // on emptiness and the field stops being flat (ART.md rule 3). Pure
        // view: static, drawn under every control of this branch, sim never
        // hears about it. Geometry clears the P1/P2 chips (baseline 252), the
        // pre-flash rings (bottom 240) and the window bezel (top 302).
        const SX = 112, SY = 254, SW = 416, SH = 44
        g.fillStyle = C.plateLo; g.fillRect(SX, SY, SW, SH)
        // recess walls — dark top + left, lit bottom lip
        g.fillStyle = 'rgba(0,0,0,0.5)'; g.fillRect(SX, SY, SW, 2)
        g.fillStyle = 'rgba(0,0,0,0.28)'; g.fillRect(SX, SY, 2, SH)
        g.fillStyle = 'rgba(255,255,255,0.07)'; g.fillRect(SX, SY + SH - 1, SW, 1)
        panelPlate(g, SX, SY, SW, SH, 4213)
        // stencil zone marks — open corner brackets under each dial column
        g.strokeStyle = 'rgba(154,166,139,0.38)'; g.lineWidth = 1
        for (const zx of [150, 490]) {
            for (const [tx, ty, dx, dy] of [
                [zx - 36, SY + 7, 7, 0], [zx - 36, SY + 7, 0, 6],
                [zx + 36, SY + 7, -7, 0], [zx + 36, SY + 7, 0, 6],
                [zx - 36, SY + SH - 8, 7, 0], [zx - 36, SY + SH - 8, 0, -6],
                [zx + 36, SY + SH - 8, -7, 0], [zx + 36, SY + SH - 8, 0, -6],
            ]) { g.beginPath(); g.moveTo(tx, ty); g.lineTo(tx + dx, ty + dy); g.stroke() }
        }
        // stencil seat labels + centre data strip
        g.font = '7px "Press Start 2P", monospace'
        g.fillStyle = 'rgba(154,166,139,0.5)'
        g.fillText('SEAT 1', 150, SY + SH / 2 + 3 - 14)
        g.fillText('SEAT 2', 490, SY + SH / 2 + 3 - 14)
        g.fillStyle = 'rgba(154,166,139,0.42)'
        g.fillText('KEY BUS', cx, SY + SH / 2 + 6)
        // tick ruler flanking the data strip
        g.strokeStyle = 'rgba(154,166,139,0.3)'
        for (let tx = cx - 96; tx <= cx + 96; tx += 12) {
            const tall = (tx - cx) % 48 === 0
            g.beginPath(); g.moveTo(tx, SY + SH / 2 + 12); g.lineTo(tx, SY + SH / 2 + (tall ? 6 : 9)); g.stroke()
        }
        // harness runs — two wires per dial, crimped at both ends (the #1812
        // CUT-terminal language): dark casing, one yellow tracer, one plain
        for (const hx of [150, 490]) {
            for (const [ox, tracer] of [[-4, true], [4, false]]) {
                const x0 = hx + ox
                g.strokeStyle = C.edge; g.lineWidth = 4
                g.beginPath(); g.moveTo(x0, 238); g.bezierCurveTo(x0 + ox, 244, x0 + ox, 248, x0, SY + 2); g.stroke()
                g.strokeStyle = tracer ? C.wire[3] : '#2a2e24'; g.lineWidth = 2
                g.beginPath(); g.moveTo(x0, 238); g.bezierCurveTo(x0 + ox, 244, x0 + ox, 248, x0, SY + 2); g.stroke()
                // crimp terminals — dial end + plate entry
                for (const cy2 of [238, SY + 2]) {
                    g.fillStyle = C.steelLo; g.fillRect(x0 - 4, cy2 - 2, 8, 5)
                    g.fillStyle = C.steelHi; g.fillRect(x0 - 4, cy2 - 2, 8, 2)
                    g.fillStyle = C.edge; g.fillRect(x0 - 2, cy2, 4, 1)
                }
            }
        }
        g.lineWidth = 1
        g.font = '10px "Press Start 2P", monospace'
        g.fillStyle = live ? C.amber : C.label
        g.fillText('TURN BOTH KEYS', cx, 176)
        for (let i = 0; i < 2; i++) {
            const kx = i === 0 ? 150 : 490
            const ky = cy + 10
            // #6064: machined key dial. The case plate is brushed steel (#5084)
            // but the keys were three flat circles. Now: seated shadow, dark
            // socket ring, knurled bezel, radial-shaded chrome face with an
            // inner recess and a 12-o'clock index tick — hardware you could
            // grip. Pure view; the sim never sees any of it.
            g.fillStyle = 'rgba(0,0,0,0.4)'
            g.beginPath(); g.ellipse(kx, ky + 4, 28, 24, 0, 0, 7); g.fill()
            g.fillStyle = '#0b0d08'
            g.beginPath(); g.arc(kx, ky, 27, 0, 7); g.fill()
            const bz = g.createRadialGradient(kx - 8, ky - 9, 4, kx, ky, 26)
            bz.addColorStop(0, C.steelHi); bz.addColorStop(0.65, C.steel); bz.addColorStop(1, C.plateLo)
            g.fillStyle = bz
            g.beginPath(); g.arc(kx, ky, 26, 0, 7); g.fill()
            g.strokeStyle = '#000'; g.beginPath(); g.arc(kx, ky, 26, 0, 7); g.stroke()
            // knurl: dark ticks on the rim, light ticks half a step offset —
            // two-tone reads as machined grip, not a decal
            g.lineWidth = 1.5
            for (let t = 0; t < 20; t++) {
                const a = (t / 20) * Math.PI * 2 + 0.08
                g.strokeStyle = 'rgba(0,0,0,0.55)'
                g.beginPath()
                g.moveTo(kx + Math.cos(a) * 22, ky + Math.sin(a) * 22)
                g.lineTo(kx + Math.cos(a) * 25.5, ky + Math.sin(a) * 25.5)
                g.stroke()
                const b = a + Math.PI / 20
                g.strokeStyle = 'rgba(255,255,255,0.14)'
                g.beginPath()
                g.moveTo(kx + Math.cos(b) * 22.5, ky + Math.sin(b) * 22.5)
                g.lineTo(kx + Math.cos(b) * 25, ky + Math.sin(b) * 25)
                g.stroke()
            }
            g.lineWidth = 1
            // face: radial brushed shading, light from the upper left
            const fc = g.createRadialGradient(kx - 7, ky - 8, 2, kx, ky, 20)
            fc.addColorStop(0, '#e9efec'); fc.addColorStop(0.5, C.chrome); fc.addColorStop(1, '#68716d')
            g.fillStyle = fc
            g.beginPath(); g.arc(kx, ky, 20, 0, 7); g.fill()
            g.strokeStyle = '#000'; g.beginPath(); g.arc(kx, ky, 20, 0, 7); g.stroke()
            // inner recess: darker pool with a shadow falling from the rim
            g.fillStyle = C.steelLo
            g.beginPath(); g.arc(kx, ky, 15, 0, 7); g.fill()
            const rc = g.createRadialGradient(kx + 5, ky + 6, 1, kx, ky, 15)
            rc.addColorStop(0, 'rgba(0,0,0,0.4)'); rc.addColorStop(1, 'rgba(0,0,0,0)')
            g.fillStyle = rc
            g.beginPath(); g.arc(kx, ky, 15, 0, 7); g.fill()
            // 12-o'clock index tick on the face
            g.strokeStyle = C.ink; g.lineWidth = 2
            g.beginPath(); g.moveTo(kx, ky - 19); g.lineTo(kx, ky - 14); g.stroke()
            g.lineWidth = 1
            // key blade rotates in when the seat turns its key. #1812 item 2:
            // the pose springs (gs.keys is the press-tick truth, the barrel
            // lags, overshoots once); the blade lights as it crosses the
            // ratchet detent — a turn you can SEE and HEAR mid-way.
            const on = gs.keys[i]
            const pose = opts.keyPos ? opts.keyPos[i] : (on ? 1 : 0)
            const lit = pose >= E.TURN.RATCHET
            g.save()
            g.translate(kx, ky)
            g.rotate(E.keyAngle(pose))
            g.fillStyle = lit ? C.brass : '#7a6f4a'
            if (lit) { g.shadowColor = C.brass; g.shadowBlur = 10 }
            g.fillRect(-3, -26, 6, 22)
            g.beginPath(); g.arc(0, 0, 8, 0, 7); g.fill()
            g.shadowBlur = 0
            g.restore()
            g.font = '8px "Press Start 2P", monospace'
            g.fillStyle = chipInk(opts, i)
            g.fillText(`P${i + 1}${opts.cpu2 && i === 1 ? ' CPU' : ''}${opts.youSeat === i ? ' YOU' : ''}`, kx, cy + 52)
        }
        // #1812 item 4: window pre-flash — while NO seat has turned, both key
        // rims pulse amber: the window the SYNC WINDOW bar will show after the
        // first press is learnable BEFORE anyone presses. Pure view (E.preFlash);
        // the sim never hears about it.
        if (opts.pf && opts.pf.kind === E.SYNC && opts.paused !== true) {
            const fp = 0.5 + 0.5 * Math.sin(now * 0.012)
            g.strokeStyle = `rgba(255,194,62,${(0.35 + 0.5 * fp).toFixed(3)})`
            g.lineWidth = 3; g.shadowColor = C.amber; g.shadowBlur = 8
            g.beginPath(); g.arc(150, cy + 10, 30, 0, 7); g.stroke()
            g.beginPath(); g.arc(490, cy + 10, 30, 0, 7); g.stroke()
            g.shadowBlur = 0; g.lineWidth = 1
        }
        drawWindowBar(g, gs, (gs.keys[0] || gs.keys[1]) && !(gs.keys[0] && gs.keys[1]) ? gs.keyT : 0)
    } else if (st.kind === E.CUT) {
        g.font = '10px "Press Start 2P", monospace'
        const flick = Math.floor(now / 260) % 2
        g.fillStyle = C.label; g.fillText('TARGET', cx, 170)
        g.fillStyle = C.wire[st.color]
        if (flick || gs.armed[0] || gs.armed[1]) { g.shadowColor = WIRE_GLOW[st.color]; g.shadowBlur = 12 }
        g.fillText(E.COLORS[st.color], cx, 188)
        g.shadowBlur = 0
        // the harness — four curved cables. ART.md rule 3: cables, not squiggles —
        // a dark casing gives the body weight, the insulation carries a specular
        // sheen, crimp terminals wire each end into the plate, and a charge pulse
        // crawls the insulation so the live wire moves. Pure view; the sim never
        // hears about it.
        for (let i = 0; i < 4; i++) {
            const wx = 240 + i * 54
            const crossed = gs.armed[0] && gs.armed[1]
            const live = i === st.color || crossed
            // casing — dark edge under the insulation
            g.strokeStyle = C.edge; g.lineWidth = 8
            g.beginPath(); g.moveTo(wx, 212); g.bezierCurveTo(wx - 12, 238, wx + 12, 262, wx, 292); g.stroke()
            // insulation body, glowing when this is the live wire
            g.strokeStyle = C.wire[i]; g.lineWidth = 5
            if (WIRE_GLOW[i] && live) { g.shadowColor = WIRE_GLOW[i]; g.shadowBlur = 10 }
            g.beginPath(); g.moveTo(wx, 212); g.bezierCurveTo(wx - 12, 238, wx + 12, 262, wx, 292); g.stroke()
            g.shadowBlur = 0
            // specular sheen riding the insulation, offset up-left
            g.strokeStyle = 'rgba(255,255,255,0.34)'; g.lineWidth = 1.5
            g.beginPath(); g.moveTo(wx - 1.6, 215)
            g.bezierCurveTo(wx - 13.2, 239, wx + 10.6, 262, wx - 1.6, 289)
            g.stroke()
            // charge pulse crawling the cable — the hero object is never static
            const t = (now / 1100 + i * 0.27) % 1
            const mt = 1 - t
            const px = mt * mt * mt * wx + 3 * mt * mt * t * (wx - 12) + 3 * mt * t * t * (wx + 12) + t * t * t * wx
            const py = mt * mt * mt * 212 + 3 * mt * mt * t * 238 + 3 * mt * t * t * 262 + t * t * t * 292
            g.fillStyle = live ? '#ffffff' : 'rgba(255,255,255,0.45)'
            if (live) { g.shadowColor = WIRE_GLOW[i]; g.shadowBlur = 6 }
            g.beginPath(); g.arc(px, py, live ? 2.2 : 1.4, 0, 7); g.fill()
            g.shadowBlur = 0
            // crimp terminals — wired into the plate, not floating on it
            for (const ty of [212, 292]) {
                g.fillStyle = C.steelLo; g.fillRect(wx - 5, ty - 3, 10, 6)
                g.fillStyle = C.steelHi; g.fillRect(wx - 5, ty - 3, 10, 2)
                g.fillStyle = C.edge; g.fillRect(wx - 3, ty - 1, 6, 1)
            }
        }
        g.lineWidth = 1
        // #1831: the arm's target wire — a chevron ON the cable (P1 marks the
        // top end, P2 the bottom), colored by each arm's selector. Before,
        // the blade position was a 7px letter chip inside the far arm box.
        for (let i = 0; i < 2; i++) {
            const wx = 240 + gs.sel[i] * 54
            const col = gs.armed[i] ? C.brass : C.wire[gs.sel[i]]
            g.fillStyle = col
            if (gs.armed[i]) { g.shadowColor = WIRE_GLOW[gs.sel[i]]; g.shadowBlur = 8 }
            if (i === 0) { g.beginPath(); g.moveTo(wx - 5, 202); g.lineTo(wx + 5, 202); g.lineTo(wx, 210); g.closePath(); g.fill() }
            else { g.beginPath(); g.moveTo(wx - 5, 302); g.lineTo(wx + 5, 302); g.lineTo(wx, 294); g.closePath(); g.fill() }
            g.shadowBlur = 0
        }
        // cutter arms — one per seat, colored by the selector
        for (let i = 0; i < 2; i++) {
            const ax = i === 0 ? 150 : 490
            const sel = gs.sel[i]
            g.fillStyle = '#14170f'; g.fillRect(ax - 26, 206, 52, 96)
            g.strokeStyle = C.steelHi; g.strokeRect(ax - 26, 206, 52, 96)
            // #5084: bakelite panel material — bevel + corner rivets (ART.md rule 3)
            g.fillStyle = 'rgba(255,255,255,0.07)'; g.fillRect(ax - 25, 207, 50, 1)
            g.fillStyle = 'rgba(0,0,0,0.35)'; g.fillRect(ax - 25, 300, 50, 1)
            for (const [rvx, rvy] of [[ax - 20, 212], [ax + 20, 212], [ax - 20, 296], [ax + 20, 296]]) {
                g.fillStyle = 'rgba(0,0,0,0.5)'; g.beginPath(); g.arc(rvx, rvy, 2.5, 0, 7); g.fill()
                g.fillStyle = '#575e4b'; g.beginPath(); g.arc(rvx - 0.5, rvy - 0.5, 1.2, 0, 7); g.fill()
            }
            g.fillStyle = C.wire[sel]
            if (gs.armed[i]) { g.shadowColor = WIRE_GLOW[sel]; g.shadowBlur = 12 }
            g.fillRect(ax - 16, 216, 32, 12)
            g.shadowBlur = 0
            // blade glyph
            g.strokeStyle = gs.armed[i] ? C.brass : C.chrome
            g.lineWidth = 3
            const close = gs.armed[i] ? 0.12 : 0.5
            g.beginPath(); g.moveTo(ax - 12, 296); g.lineTo(ax + 12, 296 - 14 * close)
            g.moveTo(ax - 12, 296 - 14 * close); g.lineTo(ax + 12, 296)
            g.stroke(); g.lineWidth = 1
            g.font = '8px "Press Start 2P", monospace'
            g.fillStyle = chipInk(opts, i)
            g.fillText(`P${i + 1}${opts.cpu2 && i === 1 ? ' CPU' : ''}${opts.youSeat === i ? ' YOU' : ''}`, ax, 250)
            g.fillStyle = C.wire[sel]; g.font = '7px "Press Start 2P", monospace'
            g.fillText(E.COLORS[sel][0], ax, 268)
        }
        // #1812 item 4: window pre-flash — untouched cutter arms pulse amber
        // (cycle + snip is the whole verb pair; the rim says "these move").
        if (opts.pf && opts.pf.kind === E.CUT && opts.paused !== true) {
            const fp = 0.5 + 0.5 * Math.sin(now * 0.012)
            g.strokeStyle = `rgba(255,194,62,${(0.35 + 0.5 * fp).toFixed(3)})`
            g.lineWidth = 3; g.shadowColor = C.amber; g.shadowBlur = 8
            g.strokeRect(150 - 26, 206, 52, 96)
            g.strokeRect(490 - 26, 206, 52, 96)
            g.shadowBlur = 0; g.lineWidth = 1
        }
        drawWindowBar(g, gs, (gs.armed[0] || gs.armed[1]) && !(gs.armed[0] && gs.armed[1]) ? gs.armedT : 0)
    } else {
        // VENT — gauge + stabilizer bars
        const unvented = live && !gs.held
        // #1812 item 5: the gauge REDLINES — past ~900 units the needle pegs at
        // the end stop, the bezel shakes, and the glass glints red at the hot
        // arc. Pure view: gs stays the sim truth (E.pegNeedle is pure), and the
        // shake/glint freeze with the world because gs stops swinging its needle.
        const peg = E.pegNeedle(E.needleOf(gs))
        const hot = peg.hot && live
        const jx = hot ? Math.sin(now * 0.11) * 1.6 : 0
        const jy = hot ? Math.cos(now * 0.13) * 1.6 : 0
        const gx = cx + jx, gy = cy + 18 + jy
        // gauge face
        g.fillStyle = '#0b0e07'; g.beginPath(); g.arc(gx, gy, 66, 0, 7); g.fill()
        g.strokeStyle = unvented && Math.floor(now / 200) % 2 ? C.red : C.chrome
        g.lineWidth = 3; g.beginPath(); g.arc(gx, gy, 66, 0, 7); g.stroke(); g.lineWidth = 1
        // ticks
        for (let d = -120; d <= 120; d += 20) {
            const rad = ((d - 90) * Math.PI) / 180
            g.strokeStyle = d >= 60 ? C.red : C.chrome
            g.beginPath()
            g.moveTo(gx + Math.cos(rad) * 56, gy + Math.sin(rad) * 56)
            g.lineTo(gx + Math.cos(rad) * 62, gy + Math.sin(rad) * 62)
            g.stroke()
        }
        // #1812 item 5: hot glint — the red arc lights through the glass,
        // pulsing, while the needle is pegged.
        if (hot) {
            const pulse = 0.5 + 0.5 * Math.sin(now * 0.02)
            g.strokeStyle = `rgba(255,74,62,${(0.35 + 0.45 * pulse).toFixed(3)})`
            g.lineWidth = 5; g.shadowColor = C.red; g.shadowBlur = 10
            g.beginPath(); g.arc(gx, gy, 60, (-30 * Math.PI) / 180, (30 * Math.PI) / 180); g.stroke()
            g.shadowBlur = 0; g.lineWidth = 1
        }
        // green zone arc — map needle-units (-1000..1000) to gauge degrees (-90..90)
        const a0 = ((((gs.zone - E.ZONE_HALF[gs.bomb]) / 1000) * 90) - 90) * Math.PI / 180
        const a1 = ((((gs.zone + E.ZONE_HALF[gs.bomb]) / 1000) * 90) - 90) * Math.PI / 180
        g.strokeStyle = C.green; g.lineWidth = 9
        g.shadowColor = C.green; g.shadowBlur = 8
        g.beginPath(); g.arc(gx, gy, 48, a0, a1); g.stroke()
        g.shadowBlur = 0; g.lineWidth = 1
        // needle — rides the PEGGED units, so it parks against the stop
        const nd = ((peg.drawn / 1000) * 90 - 90) * Math.PI / 180
        g.strokeStyle = hot ? '#ff4a3e' : unvented ? '#ff8a7e' : '#fff2ea'
        if (hot) { g.shadowColor = C.red; g.shadowBlur = 8 }
        g.lineWidth = 2.5
        g.beginPath(); g.moveTo(gx, gy); g.lineTo(gx + Math.cos(nd) * 54, gy + Math.sin(nd) * 54); g.stroke(); g.lineWidth = 1
        g.shadowBlur = 0
        g.fillStyle = C.brass; g.beginPath(); g.arc(gx, gy, 5, 0, 7); g.fill()
        g.fillStyle = C.label; g.font = '8px "Press Start 2P", monospace'; g.fillText('PRESSURE', cx, cy + 96)
        // #1831: the role line lived at y=172 — behind the gauge face, so a
        // newcomer couldn't read which hand holds and which seats. It rides
        // below the dial now; the P-chips under the bars carry the YOU tag.
        // #4085: it used to sit at y=298 — 2px below the PRESSURE label —
        // so the two centered lines double-printed into mush, in the live
        // VENT screen and in the attract camera's zoom. It now clears the
        // label below the dial and the case bottom edge.
        g.fillStyle = C.label; g.font = '10px "Press Start 2P", monospace'
        g.fillText(`P${st.holder + 1} HOLDS  ·  P${2 - st.holder} SEATS`, cx, 311)
        // #1932: first-vent coaching pulses — the bar that must be pinned
        // rings amber for its holder until it IS pinned (release brings the
        // ring back: the ring IS the "keep it down" lesson), and the dial
        // rings green with a TAP! the instant the worker's needle crosses
        // the zone. Pure view: the coach comes from E.ventCoach, the sim
        // never hears about it.
        if (opts.coach && live) {
            if (opts.coach.pulseBar) {
                const hbx = st.holder === 0 ? 128 : 512
                const bp = 0.5 + 0.5 * Math.sin(now * 0.012)
                g.strokeStyle = `rgba(255,194,62,${(0.35 + 0.5 * bp).toFixed(3)})`
                g.lineWidth = 3; g.shadowColor = C.amber; g.shadowBlur = 8
                g.strokeRect(hbx - 16, 176, 32, 98)
                g.shadowBlur = 0; g.lineWidth = 1
            }
            if (opts.coach.pulseGauge) {
                const gp = 0.5 + 0.5 * Math.sin(now * 0.015)
                g.strokeStyle = `rgba(125,255,154,${(0.3 + 0.5 * gp).toFixed(3)})`
                g.lineWidth = 3; g.shadowColor = C.green; g.shadowBlur = 10
                g.beginPath(); g.arc(cx, cy + 18, 72, 0, 7); g.stroke()
                g.shadowBlur = 0; g.lineWidth = 1
                g.textAlign = 'center'
                g.fillStyle = `rgba(125,255,154,${(0.7 + 0.3 * gp).toFixed(3)})`; g.font = '10px "Press Start 2P", monospace'
                g.fillText('TAP!', cx, 160)
                g.textAlign = 'left'
            }
        }
        // #1812 item 4: window pre-flash — the holder's bar pulses until it is
        // pinned, for EVERY seat incl. taught ones (the coach ring is a first
        // lesson; this rim is the per-window "tend me now" — an unvented VENT
        // burns the fuse double, so the rim is worth re-learning every step).
        if (opts.pf && opts.pf.kind === E.VENT && opts.paused !== true && !(opts.coach && opts.coach.pulseBar)) {
            const hbx = st.holder === 0 ? 128 : 512
            const fp = 0.5 + 0.5 * Math.sin(now * 0.012)
            g.strokeStyle = `rgba(255,194,62,${(0.35 + 0.5 * fp).toFixed(3)})`
            g.lineWidth = 3; g.shadowColor = C.amber; g.shadowBlur = 8
            g.strokeRect(hbx - 16, 176, 32, 98)
            g.shadowBlur = 0; g.lineWidth = 1
        }
        // #1831: a whiffed seat was sound-only — the tap read as a dead key.
        // Flash the dial red and name it for a beat.
        if (opts.dudT > 0) {
            const f = opts.dudT / 18
            g.strokeStyle = `rgba(255,74,62,${0.85 * f})`; g.lineWidth = 3
            g.beginPath(); g.arc(cx, cy + 18, 66, 0, 7); g.stroke(); g.lineWidth = 1
            g.fillStyle = `rgba(255,74,62,${0.9 * f})`; g.font = '8px "Press Start 2P", monospace'
            g.fillText('MISS', cx, 190)
        }
        // stabilizer bars — the holder's seat bar glows when pinned
        for (let i = 0; i < 2; i++) {
            const bx = i === 0 ? 128 : 512
            const isHolder = st.holder === i
            const pinned = isHolder && gs.held
            g.fillStyle = '#14170f'; g.fillRect(bx - 10, 180, 20, 90)
            g.fillStyle = pinned ? C.green : isHolder ? '#43502f' : '#20241b'
            if (pinned) { g.shadowColor = C.green; g.shadowBlur = 12 }
            g.fillRect(bx - 6, pinned ? 186 : 186, 12, pinned ? 78 : 30)
            g.shadowBlur = 0
            g.strokeStyle = isHolder ? C.amber : '#000'
            g.strokeRect(bx - 10, 180, 20, 90)
            g.font = '8px "Press Start 2P", monospace'
            // #1831: your own bar names the key — a newcomer reads the role
            // for THEIR hand, not a seat number they must map.
            // #1812 item 7: the chip color is the ask (amber=hold owed,
            // green=seat owed, quiet=label).
            g.fillStyle = chipInk(opts, i)
            g.fillText(`P${i + 1}${opts.cpu2 && i === 1 ? ' CPU' : ''}${opts.youSeat === i ? (i === st.holder ? ' YOU:HOLD B' : ' YOU:SEAT SP') : ''}`, bx, 288)
        }
    }

    } // end step-dots + kind panels (live bombs only)

    // banner text (defused / strike feedback rides the shell hud, drawn outside)
    g.textAlign = 'left'
    g.restore()
    if (dim) { g.fillStyle = `rgba(8,10,6,${dim})`; g.fillRect(0, 0, W, H) }
}

function drawWindowBar(g, gs, hold) {
    if (hold <= 0) return
    const w = E.curWindow(gs)
    const f = Math.max(0, 1 - hold / w)
    // #6069: the window was a bare rect straddling the plate's bottom bevel —
    // the only timing-critical readout on the plate, and the only flat one.
    // Now it's an instrument window: brushed-steel bezel seated inside the
    // plate with a contact shadow, recessed glass with inner rim shading, the
    // LED behind the glass with a tube highlight and glow, two sheen streaks
    // over it. Pure view — the sim never sees any of it, and the color logic
    // (f>0.5 green / f>0.25 amber / red) is byte-identical. Geometry clears
    // the CUT kind's wire-end chevrons (base y=302) by seating the bezel at
    // y 302..318, fully on the plate (which ends at 320).
    const BX = 216, BY = 302, BW = 208, BH = 16
    // seated contact shadow — peeks under the bezel onto the case edge
    g.fillStyle = 'rgba(0,0,0,0.4)'
    g.fillRect(BX, BY + 3, BW, BH)
    // bezel: vertical brushed-steel gradient, light from above (#6064 vocabulary)
    const bz = g.createLinearGradient(0, BY, 0, BY + BH)
    bz.addColorStop(0, C.steelHi); bz.addColorStop(0.55, C.steel); bz.addColorStop(1, C.plateLo)
    g.fillStyle = bz
    g.fillRect(BX, BY, BW, BH)
    g.fillStyle = 'rgba(255,255,255,0.16)'
    g.fillRect(BX + 1, BY + 1, BW - 2, 1) // top bevel catch-light
    g.strokeStyle = '#000'; g.strokeRect(BX, BY, BW, BH)
    // glass recess: the old pool color, now with rim shading
    g.fillStyle = '#12150e'; g.fillRect(220, 305, 200, 10)
    g.fillStyle = 'rgba(0,0,0,0.5)'; g.fillRect(220, 305, 200, 2)   // shadow from the top rim
    g.fillStyle = 'rgba(255,255,255,0.08)'; g.fillRect(220, 314, 200, 1) // catch-light on the bottom rim
    // LED behind the glass — clipped to the recess so the glow stays in the tube
    g.save()
    g.beginPath(); g.rect(220, 305, 200, 10); g.clip()
    if (f > 0) {
        const col = f > 0.5 ? C.green : f > 0.25 ? C.amber : C.red
        g.fillStyle = col
        g.shadowColor = col; g.shadowBlur = 5
        g.fillRect(222, 307, 196 * f, 6)
        g.shadowBlur = 0
        g.fillStyle = 'rgba(255,255,255,0.45)'; g.fillRect(222, 307, 196 * f, 1) // tube highlight
        g.fillStyle = 'rgba(0,0,0,0.35)'; g.fillRect(222, 312, 196 * f, 1)       // tube underside
    }
    // sheen: two diagonal streaks over the glass, left third (light from upper left)
    g.fillStyle = 'rgba(255,255,255,0.10)'
    g.beginPath(); g.moveTo(244, 315); g.lineTo(262, 305); g.lineTo(272, 305); g.lineTo(254, 315); g.closePath(); g.fill()
    g.fillStyle = 'rgba(255,255,255,0.06)'
    g.beginPath(); g.moveTo(282, 315); g.lineTo(300, 305); g.lineTo(305, 305); g.lineTo(287, 315); g.closePath(); g.fill()
    g.restore()
    g.fillStyle = C.label; g.font = '7px "Press Start 2P", monospace'; g.textAlign = 'center'
    g.fillText('SYNC WINDOW', 320, 336)
    g.textAlign = 'left'
}

function drawIntro(g, gs, coach) {
    if (gs.intro <= 0 || gs.done) return
    const st = E.curStep(gs)
    // #1831: the step card sat over the plate — the first second of every
    // step showed neither the CUT target nor the VENT dial. It rides the
    // top strip now, clear of the case (the event banner dropped 10px).
    g.fillStyle = 'rgba(6,8,4,0.72)'; g.fillRect(170, 8, 300, 44)
    // #6075: the card seats in the case's machined vocabulary, not a flat slab
    panelPlate(g, 170, 8, 300, 44, 0x6075)
    g.strokeStyle = C.amber; g.strokeRect(170, 8, 300, 44)
    g.textAlign = 'center'
    g.font = '12px "Press Start 2P", monospace'; g.fillStyle = C.amber
    g.fillText(E.KIND_NAME[st.kind], 320, 30)
    g.font = '7px "Press Start 2P", monospace'; g.fillStyle = C.green
    g.fillText(st.kind === E.SYNC ? 'BOTH KEYS, ONE WINDOW' : st.kind === E.CUT ? 'BOTH BLADES, ONE COLOR' : 'HOLD  +  SEAT, TOGETHER', 320, 46)
    // #1932: the first vent teaches YOUR job by name — the card grows a
    // second plate under the step card while the READ intro runs.
    if (coach && coach.intro) {
        g.fillStyle = 'rgba(6,8,4,0.78)'; g.fillRect(140, 54, 360, 42)
        panelPlate(g, 140, 54, 360, 42, 0x6076)
        g.strokeStyle = C.green; g.strokeRect(140, 54, 360, 42)
        g.font = '9px "Press Start 2P", monospace'; g.fillStyle = C.green
        g.fillText(coach.card, 320, 72)
        g.font = '7px "Press Start 2P", monospace'; g.fillStyle = C.amber
        g.fillText(coach.sub, 320, 88)
    }
    g.textAlign = 'left'
}

// #1812 item 1: THE TEACH PANEL — the phone answer to "the plate says my job,
// but which side of the bomb is that?". On the run's FIRST vent it dims the
// board and films the whole lesson: seat, side, and exact key/pad for both
// roles. Painted ONLY from E.ventPanel's verdict (the coach card stays below
// it — the panel is the superset); dismissed by any input (see onKeyDown /
// onPointer), silenced by the seal (ventTaught) or a finished run.
function drawVentPanel(g, p, youSeat, now) {
    g.fillStyle = 'rgba(4,6,3,0.88)'; g.fillRect(0, 0, W, H)
    g.strokeStyle = C.amber; g.lineWidth = 2
    g.strokeRect(64, 74, W - 128, 212)
    g.lineWidth = 1
    g.textAlign = 'center'
    g.font = '13px "Press Start 2P", monospace'; g.fillStyle = C.amber
    g.fillText('VENT · TWO HANDS, ONE JOB', W / 2, 108)
    // #12033: the seat tag is for seat-NAME rows (P1/P2). The solo panel
    // already says YOU / CPU PARTNER in the row — a suffix would read
    // "YOU SEAT THE NEEDLE · YOU".
    const tag = (seat, row) => (youSeat === seat && row[0] === 'P' ? ' · YOU' : '')
    g.font = '9px "Press Start 2P", monospace'; g.fillStyle = C.amber
    g.fillText(p.bar + tag(p.holder, p.bar), 320, 148)
    g.font = '7px "Press Start 2P", monospace'; g.fillStyle = C.chrome
    g.fillText(p.barSub, 320, 166)
    g.font = '9px "Press Start 2P", monospace'; g.fillStyle = C.green
    g.fillText(p.needle + tag(1 - p.holder, p.needle), 320, 204)
    g.font = '7px "Press Start 2P", monospace'; g.fillStyle = C.chrome
    g.fillText(p.needleSub, 320, 222)
    if (Math.floor(now / 420) % 2) {
        g.font = '8px "Press Start 2P", monospace'; g.fillStyle = C.label
        g.fillText('PRESS ANY KEY TO DEFUSE THE LESSON', 320, 262)
    }
    g.textAlign = 'left'
}

// #1812 item 2: per-seat key-turn view memory (spring pos/vel + seat-2 lag) —
// presentation state lives in the hud, never in gs, so the sim hash is untouched.
// #1932: ventTaught latches when the crew seals its FIRST vent — the coach
// (E.ventCoach, pure) then goes silent for the rest of the run.
const newHud = () => ({
    flash: 0, shake: 0, sparks: [], banner: null, bannerT: 0, boomT: 0, dudT: 0,
    lid: null, shrap: [], chunks: [], banked: 0,
    ventTaught: false, coach: null, pf: null,
    // #1812 item 1: full first-vent teach panel — dismissed by any input for
    // the whole run (panelGone), re-armed only by a new run (newHud).
    panel: null, panelGone: false,
    // #12080 gap-0 slice 2: the face's youSeat verdict (loop-stashed each
    // frame) — the relay's panel tags read it; -1 = nobody named yet.
    youSeat: -1,
    // #12033 scout: the select screen's refusal note (touch tap on the CO-OP
    // tile) — view state, counts down like the banner.
    selectNote: null, selectNoteT: 0,
    // #1812 item 10: bed cadence + a DEV-visible ping counter (the harness
    // proves the hum is alive without reading the speaker)
    bedT: 0, bedPings: 0,
    ask: null,
    turn: [{ pos: 0, vel: 0, lag: 0, want: 0 }, { pos: 0, vel: 0, lag: 0, want: 0 }],
})

// HUD chrome: score + seats + mic (outside the case)
//
// #1812 item 7: active-seat chip. The P-chip under the control each seat
// operates carries the debt's color while that seat owes an answer to the
// live step: SYNC amber (both, same phase — the pair must act together), CUT
// green (both, same phase — blades), VENT split (holder amber, worker green,
// so the roles READ apart). A seat that answers — turns the key, arms the
// blade, pins the bar — falls back to plain label ink. The law is
// engine.seatAsk (pure, hash-clean); this is paint. `opts.paused` mutes the
// chip: a frozen board must not advertise progress.
//
// #5465: the debt ink is STEADY, not pulsed. The chip used to blink between
// its color and a dim twin (#6b5210 / greenDim — measured ~1.1:1 on the
// steel: invisible for half of every blink). The law here: printed text stays
// steady and legible; LAMPS blink — the fuse plate, the strike bank, the
// pre-flash rims and the sparks keep the pulse language.
function chipInk(opts, seat) {
    const a = opts.paused === true ? null : opts.ask
    if (!a || !a.ask[seat]) return C.label
    const workerRole = a.kind === E.VENT && seat !== a.holder
    return a.kind === E.CUT || workerRole ? C.green : C.amber
}

// #1812 item 3: THE BOOM — the trope films it, this paints it. On the boom
// event the case lid blows off (tumbles up, gravity, fade), heavier shrapnel
// than the tap-sparks arcs out in long parabolas, and the chassis takes scorch
// decals that ride into the NEXT run — the bomb remembers. All of it is pure
// view: Math.random particles are banned from the sim (the hash law, ART.md 5)
// and these never touch gs or engine state. `scorchDecals` is deliberately
// module-level: a fresh createGame must NOT wash the soot away — only unmount
// does. `spawnBoom` reads only Math.random; the gate pins that it names no gs.
let scorchDecals = []

const spawnBoom = (hud, bomb = 0) => {
    hud.lid = { x: BLAST_X, y: BOMB_BODY.y + 72, vx: (Math.random() - 0.5) * 4, vy: -9 - Math.random() * 3, rot: 0, vr: (Math.random() - 0.5) * 0.35, life: 46 }
    hud.shrap = Array.from({ length: 9 }, () => ({
        x: BLAST_X + (Math.random() - 0.5) * 120, y: BLAST_Y + (Math.random() - 0.5) * 60,
        vx: (Math.random() - 0.5) * 7, vy: -1 - Math.random() * 7,
        rot: Math.random() * 6, vr: (Math.random() - 0.5) * 0.5,
        s: 2 + Math.floor(Math.random() * 4), life: 34 + Math.floor(Math.random() * 22),
    }))
    // #2357: chunk-of-bomb — the BODY breaks. Chunks torn from the chassis,
    // kicked radially OUTWARD from the blast centre with an upbias; heavier
    // than the tap-sparks family (slower spin, longer flight, they hit the
    // deck and BOUNCE). Plate-sized (>=16 px) so a chunk reads as a piece of
    // THIS bomb, not another spark. View-only: Math.random, no sim state — hash law intact.
    // #2363: the body breaks in MATERIALS — each chunk rolls a family and
    // tears from that family's source rect (steel chassis, bakelite panel,
    // brass fittings, fuse glass). And the charge scales: BOMB 1 spits 3
    // chunks, growing to the 6-chunk ceiling — later bombs feel bigger.
    hud.banked = 0
    hud.chunks = Array.from({ length: Math.min(6, 3 + bomb) }, () => {
        const mat = MAT_ROLL()
        const zone = MAT_ZONES[mat]
        let px, py
        if (zone) {
            const z = zone[Math.floor(Math.random() * zone.length)]
            px = z.x + Math.random() * z.w
            py = z.y + Math.random() * z.h
        } else {
            px = BOMB_BODY.x + Math.random() * BOMB_BODY.w
            py = BOMB_BODY.y + Math.random() * BOMB_BODY.h
        }
        const dx = px - BLAST_X, dy = py - BLAST_Y
        const d = Math.max(1, Math.hypot(dx, dy))
        const kick = 2.6 + Math.random() * 1.8
        const sw = { steel: 22, bakelite: 16, brass: 10, glass: 12 }[mat]
        const sh = { steel: 12, bakelite: 10, brass: 8, glass: 8 }[mat]
        return {
            x: px, y: py,
            vx: (dx / d) * kick + (Math.random() - 0.5) * 2,
            vy: (dy / d) * kick - 3.5 - Math.random() * 2.5,
            w: 16 + Math.floor(Math.random() * sw), h: 10 + Math.floor(Math.random() * sh),
            rot: Math.random() * 6, vr: (Math.random() - 0.5) * 0.28,
            bounces: 2, life: 70 + Math.floor(Math.random() * 26),
            mat, bankHit: 0,
        }
    })
    scorchDecals = Array.from({ length: 5 }, () => ({
        x: 130 + Math.random() * 380, y: 160 + Math.random() * 130, r: 7 + Math.random() * 10, a: 0.5 + Math.random() * 0.3,
    }))
}

function drawHudFrame(g, gs, opts) {
    g.textAlign = 'left'
    g.font = '8px "Press Start 2P", monospace'
    g.fillStyle = C.label; g.fillText('SCORE', 24, 344)
    drawSegText(g, 70, 332, String(gs ? gs.score : 0).padStart(5, '0'), 16, C.green, false)
    // #1812 item 7: the strip's P2 chip also carries the ask — when the live
    // step is waiting on seat 2 (a CPU partner's debt is otherwise invisible),
    // the chip turns: amber while it owes a key/hold, green while it owes a
    // blade/seat. Steady ink — same law as chipInk (#5465).
    let seatInk = opts.coop ? C.green : C.amber
    const a = opts.ask
    if (a && a.ask[1]) {
        const workerRole = a.kind === E.VENT && 1 !== a.holder
        seatInk = a.kind === E.CUT || workerRole ? C.green : C.amber
    }
    g.fillStyle = seatInk
    g.fillText(opts.coop ? 'P2 CO-OP' : 'P2 CPU', 520, 344)
    if (opts.mic) { g.fillStyle = C.red; g.fillText('MIC', 470, 344) }
    // #1812 online fold-in item 1: the link pill, dead-center in the strip.
    // It paints ONLY from E.netPill's verdict ({text,tone}) — the view never
    // free-writes a room code or invents a status the law didn't call.
    if (opts.pill) {
        const tone = opts.pill.tone === 'amber' ? C.amber : opts.pill.tone === 'red' ? C.red : C.green
        g.font = '8px "Press Start 2P", monospace'
        const w = g.measureText(opts.pill.text).width
        g.fillStyle = 'rgba(6,8,4,0.85)'; g.fillRect(320 - w / 2 - 7, 331, w + 14, 17)
        g.strokeStyle = tone; g.strokeRect(320 - w / 2 - 7, 331, w + 14, 17)
        g.textAlign = 'center'; g.fillStyle = tone
        g.fillText(opts.pill.text, 320, 342)
        g.textAlign = 'left'
    }
}

// #12080 item 1: THE PHONE RELAY — in portrait the 640x360 face letterboxes
// down to a ~220px band and its 7-8px plate type lands at 3-4 screen px
// (measured in the issue): unreadable. The dead black space below the face
// carries the same facts at phone-readable sizes, styled as cabinet hardware
// so it reads as part of the machine, not a UI overlay (#10213/#2363
// material bar: brushed grain, corner rivets, the case's own palette). It
// RELAYS and nothing else: pointer-events none — it never eats a tap
// (#1673 law for chrome over the stage) — and it never draws on the face,
// which stays 640x360, byte-for-byte the same machine. Content is a 150ms
// poll of the view refs (gs/hud), never sim state; the face keeps its own
// 60fps law untouched.
function RelayStrip({ gsRef, hudRef, seatsRef, netRef, canvasRef, topRef, newRecRef, overAtRef }) {
    const boxRef = useRef(null)
    const [snap, setSnap] = useState(null)
    useEffect(() => {
        let alive = true
        const facts = () => {
            const gs = gsRef.current
            const hud = hudRef.current
            if (!gs) return null
            // #12080 gap-0 slice 3: the result card rides the relay too. The face
            // paints the card's words at 8-9px — 3-4 screen px inside the phone
            // letterbox — and facts() used to return null the moment gs.done
            // flipped, so the strip vanished exactly when the run ended: the one
            // screen a phone player could not read was the one that closed the
            // run. The tally rolls on the face's own clock (overAtRef), so the
            // relay's lines land with the face's dings; the retry line rides
            // steady — the blink is the face's attention device, readability is
            // the relay's job.
            if (gs.done) {
                const net = netRef.current
                const won = !!gs.won
                const values = won ? E.winTally(gs).map((l) => l.value) : []
                const fr = won ? E.tallyFrame(values, performance.now() - overAtRef.current) : null
                return {
                    done: true,
                    won,
                    bomb: gs.bomb,
                    score: gs.score,
                    strikes: gs.strikes,
                    top: topRef.current,
                    newRec: newRecRef.current && gs.score > 0,
                    tally: fr ? { lines: fr.lines.slice(), values, total: fr.total, done: fr.done } : null,
                    retry: net.active ? (net.role === 'host' ? 'SPACE — RUN IT BACK' : 'WAITING FOR THE HOST…') : 'TRY AGAIN — ANY KEY',
                }
            }
            const st = E.curStep(gs)
            const net = netRef.current
            // the relay names THIS browser's seat — the same law as the pad
            // verbs (#12080 item 3): seat 0 solo/local, mySeat online.
            const mySeat = net.active && net.sync ? net.sync.mySeat : 0
            const a = hud.ask
            return {
                kind: st.kind,
                name: E.KIND_NAME[st.kind],
                sub: st.kind === E.SYNC ? 'BOTH KEYS, ONE WINDOW' : st.kind === E.CUT ? 'BOTH BLADES, ONE COLOR' : 'HOLD + SEAT, TOGETHER',
                target: st.kind === E.CUT ? E.COLORS[st.color] : null,
                tint: st.kind === E.CUT ? C.wire[st.color] : null,
                window: E.curWindow(gs),
                ask: a ? { kind: a.kind, holder: a.holder, owed: [!!a.ask[0], !!a.ask[1]] } : null,
                coach: hud.coach ? { card: hud.coach.card } : null,
                // #12080 gap-0 slice 2: the first-vent lesson rows — the face
                // paints these at 7-9px (3-4 screen px inside the letterbox),
                // so the relay carries the same law's words at phone sizes.
                panel: hud.panel ? { holder: hud.panel.holder, bar: hud.panel.bar, barSub: hud.panel.barSub, needle: hud.panel.needle, needleSub: hud.panel.needleSub } : null,
                youSeat: hud.youSeat,
                coop: seatsRef.current > 1,
                mySeat,
            }
        }
        const tick = () => {
            if (!alive) return
            const next = facts()
            setSnap((prev) => (prev && next && JSON.stringify(prev) === JSON.stringify(next)) ? prev : next)
            // hug the face's bottom edge — measured, so any viewport letterboxes right.
            // #12080 item 5: the face object-contains into its element box, and the
            // element is the whole band now — hug the CONTAINED bitmap's bottom edge
            // (and width), not the element's, or the strip lands below the fold.
            const cv = canvasRef.current
            const box = boxRef.current
            if (cv && box && box.parentElement) {
                const s = Math.min(cv.offsetWidth / W, cv.offsetHeight / H)
                const faceBottom = cv.offsetTop + (cv.offsetHeight - H * s) / 2 + H * s
                box.style.top = `${faceBottom + 10}px`
                box.style.width = `${Math.min(W * s, box.parentElement.clientWidth - 12)}px`
            }
        }
        tick()
        const id = setInterval(tick, 150)
        return () => { alive = false; clearInterval(id) }
    }, [gsRef, hudRef, seatsRef, netRef, canvasRef, topRef, newRecRef, overAtRef])
    if (!snap) return null
    // the seat chips mirror chipInk's law (#1812 item 7 / #5465): steady ink —
    // SYNC amber (both owe keys), CUT green (both owe blades), VENT split
    // (holder amber, worker green); an answered seat falls back to label ink.
    const chip = (seat) => {
        const a = snap.ask
        const owed = a ? a.owed[seat] : false
        const ink = !owed ? C.label
            : a.kind === E.CUT || (a.kind === E.VENT && seat !== a.holder) ? C.green : C.amber
        const tag = seat === 1 && !snap.coop ? ' CPU' : ''
        const you = seat === snap.mySeat ? ' YOU' : ''
        return (
            <span style={{ color: ink, border: `1px solid ${ink}`, borderRadius: 3, padding: '2px 5px', background: 'rgba(12,15,8,0.55)', whiteSpace: 'nowrap' }}>
                {`P${seat + 1}${tag}${you}${owed ? ' ●' : ''}`}
            </span>
        )
    }
    const rivet = (pos) => (
        <span style={{ position: 'absolute', width: 5, height: 5, borderRadius: '50%', background: `radial-gradient(circle at 35% 35%, ${C.steelHi}, ${C.steelLo})`, boxShadow: '0 1px 1px rgba(0,0,0,0.6)', ...pos }} />
    )
    // #12080 gap-0 slice 2: the panel's `· YOU` tag, the FACE's law verbatim —
    // drawVentPanel tags seat-name rows (P1/P2) only, and only for the seat
    // this verdict names (hud.youSeat, loop-stashed; -1 tags nobody). Solo rows
    // already say YOU/CPU PARTNER, so they never carry the suffix.
    const ptag = (seat, row) => (snap.youSeat === seat && row[0] === 'P' ? ' · YOU' : '')
    return (
        <div ref={boxRef} className="pointer-events-none absolute z-40" style={{ left: '50%', transform: 'translateX(-50%)' }}>
            <div style={{ position: 'relative', borderRadius: 6, border: `2px solid ${C.edge}`, background: `linear-gradient(180deg, ${C.plateHi} 0%, ${C.plate} 45%, ${C.plateLo} 100%)`, boxShadow: '0 3px 10px rgba(0,0,0,0.55), inset 0 1px 0 rgba(255,255,255,0.10)', padding: '7px 10px 8px', fontFamily: '"Press Start 2P", monospace' }}>
                {/* the #10213/#2363 hardware bar: brushed grain over the plate, four corner rivets */}
                <div style={{ position: 'absolute', inset: 0, borderRadius: 4, background: 'repeating-linear-gradient(90deg, rgba(255,255,255,0.045) 0 2px, rgba(0,0,0,0.05) 2px 4px)', pointerEvents: 'none' }} />
                {rivet({ top: 3, left: 3 })}
                {rivet({ top: 3, right: 3 })}
                {rivet({ bottom: 3, left: 3 })}
                {rivet({ bottom: 3, right: 3 })}
                {snap.done ? (
                    /* #12080 gap-0 slice 3: the result card, relayed — the face's
                       own words at phone sizes, the tally rolling on the face's
                       clock, the record the face's refs carry. */
                    <div style={{ position: 'relative' }}>
                        <div style={{ color: snap.won ? C.green : C.red, fontSize: 13, textShadow: snap.won ? '0 0 6px rgba(125,255,154,0.3)' : '0 0 6px rgba(255,92,74,0.35)' }}>{snap.won ? 'ALL BOMBS DEFUSED' : 'KABOOM'}</div>
                        <div style={{ color: C.label, fontSize: 9, marginTop: 4 }}>
                            {snap.won ? (snap.strikes === 0 ? 'CLEAN RUN  ·  NO STRIKES' : `RUN CLEARED  ·  STRIKES ${snap.strikes}`) : `THE CLOCK WON ON BOMB ${snap.bomb + 1}`}
                        </div>
                        {snap.tally ? (
                            <div style={{ marginTop: 6 }}>
                                {snap.tally.lines.map((v, i) => (
                                    <div key={i} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', marginTop: 3 }}>
                                        <span style={{ color: v === snap.tally.values[i] ? C.green : C.label, fontSize: 9 }}>{`BOMB ${i + 1}`}</span>
                                        <span style={{ color: C.amber, fontSize: 11 }}>{String(v).padStart(5, '0')}</span>
                                    </div>
                                ))}
                                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', marginTop: 5 }}>
                                    <span style={{ color: snap.tally.done ? '#fff' : C.label, fontSize: 9 }}>TOTAL</span>
                                    {(snap.tally.total > 0 || snap.tally.done) && <span style={{ color: C.amber, fontSize: 13 }}>{String(snap.tally.total).padStart(5, '0')}</span>}
                                </div>
                            </div>
                        ) : (
                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', marginTop: 6 }}>
                                <span style={{ color: C.label, fontSize: 9 }}>SCORE</span>
                                <span style={{ color: C.amber, fontSize: 13 }}>{String(snap.score).padStart(5, '0')}</span>
                            </div>
                        )}
                        {snap.top > 0 && (
                            <div style={{ marginTop: 5, fontSize: 9, color: snap.newRec ? C.green : C.amber, textAlign: 'center' }}>
                                {snap.newRec ? 'NEW CABINET RECORD' : `TOP ${String(snap.top).padStart(5, '0')}`}
                            </div>
                        )}
                        <div style={{ marginTop: 6, fontSize: 9, color: '#fff', textAlign: 'center' }}>{snap.retry}</div>
                    </div>
                ) : (
                    <>
                <div style={{ position: 'relative', display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: 8 }}>
                    <span style={{ color: C.amber, fontSize: 13, textShadow: '0 0 6px rgba(255,194,62,0.35)' }}>{snap.name}</span>
                    <span style={{ color: C.label, fontSize: 9, whiteSpace: 'nowrap' }}>{`SYNC WINDOW ${snap.window}`}</span>
                </div>
                <div style={{ position: 'relative', color: C.label, fontSize: 9, marginTop: 3 }}>{snap.sub}</div>
                <div style={{ position: 'relative', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, marginTop: 6 }}>
                    <span style={{ display: 'flex', gap: 6, fontSize: 10 }}>{chip(0)}{chip(1)}</span>
                    {snap.target && (
                        <span style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
                            <span style={{ color: C.label, fontSize: 9 }}>TARGET</span>
                            <span style={{ width: 10, height: 10, background: snap.tint, borderRadius: 2, boxShadow: `0 0 6px ${snap.tint}` }} />
                            <span style={{ color: snap.tint, fontSize: 11 }}>{snap.target}</span>
                        </span>
                    )}
                </div>
                {snap.panel ? (
                    /* #12080 gap-0 slice 2: the first-vent lesson, relayed —
                       the face paints these rows at 7-9px (3-4 screen px inside
                       the letterbox), so the relay carries E.ventPanel's own
                       words at phone sizes. The panel REPLACES the coach card
                       while it is up: it is the superset lesson (#1812 item 1).
                       Holder row amber, worker row green — the VENT chip law —
                       subs at 8px wrap on the narrow strip. Same `· YOU` tag
                       law as the face (ptag above). */
                    <div style={{ position: 'relative', marginTop: 6 }}>
                        <div style={{ color: C.amber, fontSize: 10, textShadow: '0 0 6px rgba(255,194,62,0.35)' }}>{snap.panel.bar}{ptag(snap.panel.holder, snap.panel.bar)}</div>
                        <div style={{ color: C.chrome, fontSize: 8, marginTop: 3, lineHeight: 1.5 }}>{snap.panel.barSub}</div>
                        <div style={{ color: C.green, fontSize: 10, textShadow: '0 0 6px rgba(125,255,154,0.3)', marginTop: 5 }}>{snap.panel.needle}{ptag(1 - snap.panel.holder, snap.panel.needle)}</div>
                        <div style={{ color: C.chrome, fontSize: 8, marginTop: 3, lineHeight: 1.5 }}>{snap.panel.needleSub}</div>
                        <div style={{ color: C.label, fontSize: 8, marginTop: 5 }}>{'PRESS ANY KEY TO DEFUSE THE LESSON'}</div>
                    </div>
                ) : snap.coach && (
                    <div style={{ position: 'relative', marginTop: 6 }}>
                        {/* the coach CARD only — its key-hint sub rides the pad
                            face itself (the PIN/HOLD verb, #12080 item 3), and
                            a second line here would reach up into the pad's
                            type chip on short viewports */}
                        <div style={{ color: C.green, fontSize: 11, textShadow: '0 0 6px rgba(125,255,154,0.3)' }}>{snap.coach.card}</div>
                    </div>
                )}
                    </>
                )}
            </div>
        </div>
    )
}

export default function BombDefuseGame() {
    const canvasRef = useRef(null)
    const [paused, setPaused] = useState(false)
    const [uiScreen, setUiScreen] = useState('attract')
    const [micOn, setMicOn] = useState(false)
    // #12080 item 1: the relay lives only where the face letterboxes — a
    // phone in portrait. Landscape and desktop keep the bare face.
    const [relayOn, setRelayOn] = useState(false)
    const pausedRef = useRef(false)
    const screenRef = useRef('attract')
    const gsRef = useRef(null)
    const attractRef = useRef(null)
    // #1812 item 8: attract marquee camera — eases toward E.attractCam's cut
    // each paint frame so shots MOVE (paint physics, never the sim).
    const camRef = useRef({ x: 320, y: 200, z: 1 })
    const seedRef = useRef(0)
    const seatsRef = useRef(1)
    const selectRef = useRef(1)
    const coopRef = useRef(false)
    const keys1Ref = useRef({})
    const keys2Ref = useRef({})
    const hudRef = useRef(newHud())
    const hintRef = useRef(null)
    const msgRef = useRef({ idx: 0, at: 0 })
    const overAtRef = useRef(0)
    // #12080 item 2: the record — loaded at mount, live-updated the moment a
    // score passes it, re-armed per run so the over-card can wear NEW RECORD.
    const topRef = useRef(loadTop())
    const newRecRef = useRef(false)
    // #1812 item 6: how many tally lines have already sounded their ding
    const tallyDingsRef = useRef(0)
    const voiceRef = useRef({ on: false, listen: null })
    // #1819 online — lobby + lockstep sync live here; the loop reads netRef.current
    const netRef = useRef({
        active: false, role: null, lobby: null, room: null, sync: null,
        miss: 0, desyncs: 0, desyncFrozen: false,
        // #1838 in-flight reseat: host — seat handed back + stall patience
        // spent waiting on it + shared flip tick; guest — armed by the host's
        // 'back', backTick echoed.
        reseatSeat: null, reseatWait: 0, reseatBackTick: null, reseatArm: false,
    })
    const [netUi, setNetUi] = useState(null)
    // #1637 WATCH batch 12 — solvePads (engine.js) drives BOTH seats; the same
    // crew defusecheck wins 40/40 seeds with. Reactive from any live position.
    const [watching, setWatching] = useState(false)
    const watchingRef = useRef(false)
    // #13145: the WATCH seat's brain — 'solver' (the proven crew, the default)
    // or 'model' (?brain=model seats the trained BC policy from model.js). The
    // seat laws — take-back, the #1656 online no-op, the run-end release — are
    // the shared upstream gates; the brain only swaps which pads are chosen
    // while the seat is seated. The sim never learns a model exists.
    const watchBrainRef = useRef(
        typeof window !== 'undefined' && new URLSearchParams(window.location.search).get('brain') === 'model' ? 'model' : 'solver')
    const modelSeatRef = useRef(null)

    useEffect(() => { pausedRef.current = paused }, [paused])
    // #12080 item 1: the relay mounts only on a phone in portrait — the one
    // place the face letterboxes into an unreadable band.
    useEffect(() => {
        const mq = window.matchMedia('(orientation: portrait) and (pointer: coarse)')
        const on = () => setRelayOn(mq.matches)
        on()
        mq.addEventListener('change', on)
        return () => mq.removeEventListener('change', on)
    }, [])

    const setScreen = useCallback((s) => {
        // #1812 item 6: entering the over screen starts the score-salad clock
        if (s === 'over') tallyDingsRef.current = 0
        screenRef.current = s; setUiScreen(s)
    }, [])

    const startPlay = useCallback((seed, players) => {
        gsRef.current = E.createGame(seed, players)
        seedRef.current = seed
        seatsRef.current = players
        coopRef.current = players > 1
        watchingRef.current = false; setWatching(false) // #1637: the old route ends with the old run
        newRecRef.current = false // #12080: every run gets its own chance at the record
        hudRef.current = newHud()
        hintRef.current = null
        setScreen('play')
    }, [setScreen])

    const startAttract = useCallback(() => {
        attractRef.current = E.createGame(1000 + Math.floor(Math.random() * 8999), 2)
        camRef.current = { x: 320, y: 200, z: 1 } // #1812 item 8: new marquee loop → wide first
        setScreen('attract')
    }, [setScreen])

    const humanStart = useCallback((seed, players) => {
        if (startBusy()) return
        setStartBusy(true)
        askConsent()
            .then(() => { startPlay(seed, players); beginRun() })
            .finally(() => setStartBusy(false))
    }, [startPlay])

    // ---- voice: coaching words only, never act (#1247) ----------------------
    const voiceCall = useCallback((text) => {
        const gs = gsRef.current
        const st = gs && !gs.done ? E.curStep(gs) : null
        const intent = st ? parseCall(text, st.holder) : null
        const ok = !!intent && st !== null
        // #1812 item 9: a shouted WAIT/NO lands heard — a descending double
        // blip, the warning the partner needed a voice for.
        if (ok && intent.kind === 'warn') sfx.warn()
        hintRef.current = ok ? { kind: intent.kind, color: intent.color, seat: intent.seat, t: 45 } : hintRef.current
        recordVoiceCmd({ said: String(text || '').slice(0, 80), intent: ok ? intent : null, ok, ...(!ok ? { why: 'NO MATCH' } : {}) })
    }, [])

    const toggleVoice = useCallback(() => {
        const v = voiceRef.current
        v.on = !v.on
        setMicOn(v.on)
        if (v.on) v.listen = startSpeechListen({ onPhrase: (p) => voiceCall(p), onError: () => { /* badge tells the truth */ } })
        else if (v.listen) { v.listen.stop(); v.listen = null }
    }, [voiceCall])

    // ---- fx pump ------------------------------------------------------------
    const pumpFx = useCallback((f) => {
        const hud = hudRef.current
        if (f.k === 'key') { sfx.key(); hud.sparks.push(...Array.from({ length: 4 }, () => ({ x: (f.seat === 0 ? 150 : 490) + (Math.random() - 0.5) * 14, y: 210 + (Math.random() - 0.5) * 14, vx: (Math.random() - 0.5) * 3, vy: -Math.random() * 2, life: 12 }))) }
        else if (f.k === 'click') { sfx.click(); hud.banner = { text: 'KEYS TURNED', ok: true }; hud.bannerT = 50 }
        else if (f.k === 'snip') { sfx.snip(); hud.sparks.push(...Array.from({ length: 5 }, () => ({ x: (f.seat === 0 ? 150 : 490) + (Math.random() - 0.5) * 18, y: 220 + (Math.random() - 0.5) * 10, vx: (Math.random() - 0.5) * 3, vy: -Math.random() * 3, life: 12 }))) }
        else if (f.k === 'cut') { sfx.cut(); hud.banner = { text: 'WIRE OUT', ok: true }; hud.bannerT = 50 }
        else if (f.k === 'vent') sfx.creak()
        else if (f.k === 'sealed') { sfx.sealed(); hud.banner = { text: 'SEALED', ok: true }; hud.bannerT = 50; hud.ventTaught = true }
        else if (f.k === 'dud') { sfx.dud(); hud.dudT = 18 }
        else if (f.k === 'nick') {
            sfx.nick(); hud.flash = 10; hud.shake = 6
            hud.sparks.push(...Array.from({ length: 8 }, () => ({ x: (f.seat === 0 ? 150 : 490) + (Math.random() - 0.5) * 24, y: 240 + (Math.random() - 0.5) * 30, vx: (Math.random() - 0.5) * 4, vy: -Math.random() * 3, life: 12 })))
            hud.banner = { text: 'WIRES NICKED −2S', ok: false }; hud.bannerT = 40
        }
        else if (f.k === 'strike') { sfx.strike(); buzz([40, 60, 40]); hud.flash = 26; hud.shake = 12; hud.banner = { text: `STRIKE! ${f.why}`, ok: false }; hud.bannerT = 60 }
        else if (f.k === 'surge') { sfx.surge(); buzz([100]); hud.flash = 34; hud.shake = 16; hud.banner = { text: 'PRESSURE SURGE', ok: false }; hud.bannerT = 60 }
        else if (f.k === 'defused') { sfx.defused(); buzz([30, 40, 30]); hud.banner = { text: `BOMB ${f.bomb} DOWN`, ok: true }; hud.bannerT = 80 }
        else if (f.k === 'boom') { sfx.boom(); buzz([120, 60, 200]); hud.boomT = 70; hud.shake = 24; spawnBoom(hud, gsRef.current ? gsRef.current.bomb : 0) }
        else if (f.k === 'win') sfx.win()
    }, [])

    // #1812 item 2: drive the barrel springs once per SIM tick (world seconds —
    // pause, reseat-wait and desync-freeze all skip it, so the wobble stops
    // with the world). gs.keys is the press-tick truth; the pose lags it, and
    // seat 2 waits TURN.STAGGER ticks before following so the pair reads staggered.
    const pumpTurnPoses = (g) => {
        const tr = hudRef.current.turn
        for (let i = 0; i < 2; i++) {
            const t = tr[i]
            const want = g && g.keys[i] ? 1 : 0
            if (want !== t.want) { t.want = want; t.lag = i === 1 && want === 1 ? E.TURN.STAGGER : 0 }
            if (t.lag > 0) { t.lag--; continue }
            const [p, v, c] = E.turnStep(t.pos, t.vel, t.want)
            t.pos = p; t.vel = v
            if (c > 0) sfx.ratchet()
            else if (c < 0) sfx.ratchetBack()
        }
    }

    // #1812 item 10: the powered-device bed hums while a bomb is armed, and
    // ONLY while armed — attract, menus, pause and the desync freeze all stop
    // this (it rides the tick paths), the pitch climbs as the fuse drains
    // (bedHz, pure), and while a boom rings out (boomT) it ducks: no ping
    // steps on the crack. Presentation clock only — gs is never touched here.
    const pumpBed = (g) => {
        const hud = hudRef.current
        if (!g || g.done || screenRef.current !== 'play' || hud.boomT > 0) return
        if (++hud.bedT % BED.EVERY === 0) { hud.bedPings++; sfx.bed(Math.ceil(g.fuse / 60)) }
    }

    // ---- game contract spec ---------------------------------------------------
    const makeSpec = () => {
        let prevPad = {}
        return {
            id: 'bomb-defuse',
            method: 'dpad',
            get players() { return seatsRef.current },
            buttons: ['a', 'b'],
            reads: ['up', 'down', 'left', 'right', 'a', 'b'],
            sources: () => {
                const solo = netRef.current.sync && netRef.current.sync.solo()
                return [{ kind: 'human' }, seatsRef.current > 1 && !solo ? { kind: 'human' } : { kind: 'cpu' }]
            },
            reset: (seed, players) => { startPlay(seed >>> 0 || 1, Math.max(1, Math.min(2, players | 0 || 1))) },
            tick: (pad, pads) => {
                const g = gsRef.current
                if (!g || g.done) return
                const merged = [pads && pads[0] ? pads[0] : pad]
                // #1637: the seated solver crew supplies seat 2 even in solo runs
                // (the engine partner only covers an empty pad — solver pads win).
                if (g.players > 1 || watchingRef.current) merged.push((pads && pads[1]) || {})
                const cm = E.curStep(g)
                const moved = !!cm && cm.kind === E.CUT && ((merged[0].left && !prevPad.left) || (merged[0].right && !prevPad.right) || (merged[0].up && !prevPad.up) || (merged[0].down && !prevPad.down))
                prevPad = { ...merged[0] }
                E.step(g, merged)
                while (g.events.length) {
                    const f = g.events.shift()
                    if (moved && f.k === 'key') sfx.move()
                    pumpFx(f)
                }
                if (g.done && screenRef.current === 'play') { overAtRef.current = performance.now(); setScreen('over') }
            },
            state: () => {
                const g = gsRef.current || E.createGame(1, 1)
                return { ...E.simState(g), players: seatsRef.current }
            },
            canvas: () => canvasRef.current,
        }
    }

    useEffect(() => {
        const cvs = canvasRef.current
        if (!cvs) return undefined
        const voice = voiceRef.current
        cvs.width = W; cvs.height = H
        const spec = makeSpec()
        startAttract()
        if (import.meta.env.DEV) exposeGame(spec)
        initAutoRecord()
        armLiveCapture(spec)
        exposeFeedbackState(() => ({
            game: 'bomb-defuse',
            seed: seedRef.current || (gsRef.current && gsRef.current.seed) || 0,
            score: gsRef.current ? gsRef.current.score : 0,
            done: !!(gsRef.current && gsRef.current.done),
        }))

        // ---- online (#1819): one lobby, one seed, two hands on two boxes ----
        const nq = new URLSearchParams(location.search)
        const urlRole = lobbyRole(location.search)
        const net = netRef.current
        net.active = urlRole !== null
        net.role = urlRole
        const pushNetUi = () => setNetUi(net.lobby ? net.lobby.state() : null)
        net.sync = createDefuseSync({
            mySeat: urlRole === 'host' ? 0 : 1,
            watchSeats: [],
            send: (t, p) => { if (net.room) net.room.send(t, p) },
        })
        const hostSnap = () => {
            const g = gsRef.current
            if (!g || !net.room) return
            for (const c of packSnap(JSON.stringify(snapshotNet(g)), g.tick)) net.room.send('res', c)
        }
        const netDesync = () => {
            net.desyncs++
            hudRef.current.banner = { text: 'LINK DESYNC — RESYNCING', ok: false }
            hudRef.current.bannerT = 80
            if (net.role === 'host') hostSnap()
            else {
                net.desyncFrozen = true
                if (net.room) net.room.send('res', { e: 'req' })
            }
        }
        const startNetMatch = (m) => {
            const seed = ((m && m.seed) >>> 0) || 1
            gsRef.current = E.createGame(seed, 2)
            seedRef.current = seed
            seatsRef.current = 2
            coopRef.current = true
            hudRef.current = { ...newHud(), banner: { text: 'CREW LINKED — BOTH HANDS', ok: true }, bannerT: 70 }
            sfx.crew() // #1812 fold-in item 2: the kick lands heard, not silent
            hintRef.current = null
            net.miss = 0
            net.desyncFrozen = false
            net.reseatSeat = null; net.reseatWait = 0; net.reseatBackTick = null; net.reseatArm = false
            const room = net.room
            const mySeat = room && room.yourSlot >= 0 ? room.yourSlot : (net.role === 'host' ? 0 : 1)
            net.sync.mySeat = mySeat
            const humans = room && room.slots ? room.slots.slice() : [mySeat]
            net.sync.watchSeats = humans.filter((s) => s !== mySeat).sort((a, b) => a - b)
            net.sync.reset(0)
            // consent rides the kick gesture (host press) / prior grant (guest);
            // a rejected consent just plays unrecorded — honest.
            askConsent().then(() => beginRun()).catch(() => {})
            setScreen('play')
        }
        const onlineStart = () => {
            if (!net.lobby || net.role !== 'host' || !net.room || startBusy()) return
            if (net.room.phase !== 'waiting') net.room.setPhase('waiting')
            net.lobby.start({ seed: humanSeed() })
        }
        if (net.active) {
            net.lobby = createLobby({
                slug: 'bomb-defuse',
                cap: 2,
                relay: relayFromQuery(location.search),
                makeTransport,
                shareRelay: !!nq.get('relay'),
                onState: (st) => {
                    if (st.role) net.role = st.role
                    // a bare ?net=join with no code gets the shared entry card
                    if (urlRole === 'guest' && !nq.get('room') && st.phase === 'idle' && !st.code) st.phase = 'entry'
                    pushNetUi()
                },
                onStart: (m) => startNetMatch(m),
                onJoin: (e) => {
                    pushNetUi()
                    // #1838: a guest page reopened mid-run asks for the LIVE
                    // state. Only the host can answer (and only mid-run) — if
                    // it doesn't, we simply keep waiting for the next go.
                    if (net.role === 'guest' && e && e.slot === 0 && screenRef.current !== 'play' && !net.reseatArm) {
                        net.room.send('res', { e: 'rejoin' })
                    }
                },
                onLeave: () => {
                    pushNetUi()
                    // a pending resync could wait forever — drive on; the
                    // missing seat demotes through the stall law below
                    net.desyncFrozen = false
                    net.reseatArm = false
                },
                on: {
                    pad: (m) => net.sync.gotPad(m),
                    hs: (m) => { const d = net.sync.gotHash(m.k | 0, m.h >>> 0); if (d) netDesync() },
                    res: (m) => {
                        if (m.e === 'req') { if (net.role === 'host') hostSnap() }
                        else if (m.e === 'rejoin') {
                            // a returner is back in the room — hand it its seat
                            // mid-run: flip tick stamped, pads from the seat
                            // stored again, live snapshot on the wire.
                            const g = gsRef.current
                            if (net.role === 'host' && screenRef.current === 'play' && g && !g.done) {
                                const seat = Number.isFinite(m.s) && m.s !== net.sync.mySeat ? (m.s | 0) : 1
                                net.reseatSeat = seat
                                net.reseatWait = 0
                                net.reseatBackTick = g.tick + RESEAT_LEAD
                                net.sync.reseatTick = net.reseatBackTick
                                if (net.sync.droppedSeats().indexOf(seat) >= 0) net.sync.promote(seat)
                                net.room.send('res', { e: 'back', k: net.reseatBackTick })
                                hostSnap()
                                // the returner missed our masks while its socket
                                // was gone — send the buffered ones (late is
                                // legal; absent is fatal, see net.js #1838 note)
                                const bf = net.sync.backfillPads(g.tick + 1, net.sync.delay)
                                if (bf) net.room.send('pad', bf)
                            }
                        }
                        else if (m.e === 'back') {
                            if (net.role === 'guest' && screenRef.current !== 'play') {
                                net.reseatArm = true
                                net.reseatBackTick = m.k | 0
                            }
                        }
                        else if (m.e === 'snp') {
                            const got = net.sync.snapInbox.push(m)
                            if (got && net.role === 'guest' && net.desyncFrozen) {
                                // restore at the host's tick; pad streams are
                                // PRESERVED (the sampling law) — no sync.reset
                                gsRef.current = restoreNet(got.snap)
                                net.desyncFrozen = false
                            } else if (got && net.role === 'guest' && net.reseatArm) {
                                // #1838 hand-back: rebuild the live run at the
                                // host's tick and climb back into lockstep. The
                                // partner keeps the seat until the shared flip.
                                const back = net.reseatBackTick != null ? net.reseatBackTick : got.tick + RESEAT_LEAD
                                gsRef.current = restoreNet(got.snap)
                                seedRef.current = (got.snap.seed >>> 0) || 1
                                seatsRef.current = 2
                                coopRef.current = true
                                net.sync.mySeat = net.room && net.room.yourSlot >= 0 ? net.room.yourSlot : 1
                                net.sync.watchSeats = [0]
                                net.sync.reseatTick = back
                                net.sync.reseatBase(got.tick)
                                net.reseatArm = false
                                net.miss = 0
                                net.desyncFrozen = false
                                if (net.room) net.room.setPhase('racing')
                                hudRef.current = {
                                    ...newHud(), // #1932: was a hand-listed literal that had lost `turn` (crash on the next draw) — spread instead
                                    banner: { text: 'WELCOME BACK — SEAT RE-SEATED', ok: true }, bannerT: 90,
                                }
                                hintRef.current = null
                                askConsent().then(() => beginRun()).catch(() => {})
                                setScreen('play')
                            }
                        }
                    },
                },
            })
            net.room = net.lobby.room
            if (net.role === 'host') net.lobby.open()
            else if (nq.get('room')) net.lobby.join(nq.get('room'))
            pushNetUi()
        }

        const pressMin = (keys, field) => { keys[field] = true; keys[field + '_rel'] = false }
        const releaseMin = (keys, field) => { keys[field + '_rel'] = true }
        const settleReleases = (keys) => {
            for (const k of Object.keys(keys)) {
                if (k.endsWith('_rel') && keys[k]) keys[k.slice(0, -4)] = false
            }
        }
        const clearKeys = () => {
            for (const k of Object.keys(keys1Ref.current)) keys1Ref.current[k] = false
            for (const k of Object.keys(keys2Ref.current)) keys2Ref.current[k] = false
        }

        const S1 = { ArrowLeft: 'left', ArrowRight: 'right', ArrowUp: 'up', ArrowDown: 'down', Space: 'a', KeyB: 'b' }
        const S2 = { KeyA: 'left', KeyD: 'right', KeyW: 'up', KeyS: 'down', KeyF: 'a', KeyG: 'b' }

        const beginSelect = () => { clearKeys(); selectRef.current = seatsRef.current > 1 ? 2 : 1; setScreen('select'); sfx.blip() }

        // #1812 item 1: a press dismisses the teach panel — and ONLY a press
        // while the lesson is actually due. panelUp reads the LIVE law (gs +
        // the seal latch), not last frame's paint, so a key that lands in the
        // tick vent was loaded but not yet drawn still dismisses honestly, and
        // keys turns before the run's first vent never preempt the lesson.
        const panelUp = () => {
            const h = hudRef.current
            return screenRef.current === 'play' && !h.panelGone && !pausedRef.current && !!E.ventPanel(gsRef.current, h.ventTaught)
        }
        const dismissPanel = () => { if (panelUp()) hudRef.current.panelGone = true }

        const onKeyDown = (e) => {
            // any key/input while the panel is up dismisses it — the press
            // still lands on its control (B pins, F seats…): a caption over
            // the live board, never a modal that eats the input.
            dismissPanel()
            if (e.code === 'Escape' || e.code === 'Backquote' || (e.shiftKey && e.code === 'Digit1')) {
                if (screenRef.current === 'play') { e.preventDefault(); setPaused(p => !p) }
                return
            }
            if (e.code === 'KeyV') { e.preventDefault(); toggleVoice(); return }
            if (screenRef.current === 'attract') {
                if (net.active) {
                    // the lobby owns the attract: the host kicks (Space/Enter),
                    // the guest waits for the go — crew size is fixed at 2 online
                    if (net.role === 'host' && (e.code === 'Space' || e.code === 'Enter')) { e.preventDefault(); onlineStart() }
                    return
                }
                beginSelect(); return
            }
            if (screenRef.current === 'over') {
                if (performance.now() - overAtRef.current > 700) {
                    if (net.active) { if (net.role === 'host') onlineStart() }
                    else { clearKeys(); humanStart(humanSeed(), seatsRef.current) }
                }
                return
            }
            if (screenRef.current === 'select') {
                if (e.code === 'ArrowLeft' || e.code === 'ArrowRight' || e.code === 'Digit2') {
                    selectRef.current = selectRef.current === 1 ? 2 : 1; sfx.move()
                }
                if (e.code === 'Space' || e.code === 'Enter') { e.preventDefault(); humanStart(humanSeed(), selectRef.current) }
                return
            }
            if (pausedRef.current) return
            // #1637 WATCH: Y seats the solver crew at any live position (the
            // pads verified against live state every tick — never a fake route);
            // Y again hands back; any ordinary key takes over first.
            // Online the wire is the guide — Y no-ops there (#1656 law).
            if (isWatchKey(e)) {
                e.preventDefault()
                const g = gsRef.current
                if (watchingRef.current) { watchingRef.current = false; setWatching(false); playWatchStop() }
                else if (screenRef.current === 'play' && !net.active && g && !g.done) {
                    watchingRef.current = true; setWatching(true); playWatchStart()
                    if (modelSeatRef.current) modelSeatRef.current.reset() // #13145: fresh intent for a fresh seat
                }
                return
            }
            if (watchingRef.current && isTakeoverKey(e)) { watchingRef.current = false; setWatching(false); playWatchStop() }
            const f1 = S1[e.code]
            if (f1) { e.preventDefault(); pressMin(keys1Ref.current, f1); return }
            if (seatsRef.current > 1) {
                const f2 = S2[e.code]
                if (f2) { e.preventDefault(); pressMin(keys2Ref.current, f2) }
            }
        }
        const onKeyUp = (e) => {
            const f1 = S1[e.code]
            if (f1) releaseMin(keys1Ref.current, f1)
            const f2 = S2[e.code]
            if (f2 && seatsRef.current > 1) releaseMin(keys2Ref.current, f2)
        }
        // #12033 scout: canvas-internal hit test over the CO-OP crew tile —
        // drawSelect seats it at x 360..472, y 140..206 on the 640x360 face.
        const inCoopTile = (ev) => {
            const c = canvasRef.current
            if (!c) return false
            const r = c.getBoundingClientRect()
            if (!r.width || !r.height) return false
            // #12080 item 5: the face object-contains into the element box, so
            // the element rect is not the bitmap's box — map through the
            // contained bitmap's own origin and scale (same math the draw
            // transform inverts).
            const s = Math.min(r.width / W, r.height / H)
            const ox = r.left + (r.width - W * s) / 2
            const oy = r.top + (r.height - H * s) / 2
            const x = (ev.clientX - ox) / s
            const y = (ev.clientY - oy) / s
            return x >= 360 && x <= 472 && y >= 140 && y <= 206
        }
        // #12033 scout: the touch refusal for the CO-OP crew tile — an honest
        // note + dud instead of silently launching SOLO under a player who
        // asked for two keyboards (Jon's rule: 2P stays a desktop option).
        const refuseCoopTap = (ev) => {
            if (!inCoopTile(ev)) return false
            const hud = hudRef.current
            hud.selectNote = 'CO-OP IS A DESKTOP CREW — THIS RUNS SOLO +CPU'
            hud.selectNoteT = 150
            sfx.dud()
            return true
        }
        const onPointer = (ev) => {
            if (ev.target && ev.target.closest && (ev.target.closest('[data-vc]') || ev.target.closest('[role="dialog"]') || ev.target.closest('input,button'))) return
            if (screenRef.current === 'attract') {
                if (net.active) { if (net.role === 'host') onlineStart() }
                else beginSelect()
            }
            else if (screenRef.current === 'over' && performance.now() - overAtRef.current > 700) {
                if (net.active) { if (net.role === 'host') onlineStart() }
                else humanStart(humanSeed(), seatsRef.current)
            }
            else if (screenRef.current === 'select') {
                // #12033 scout: on touch the CO-OP tile refuses honestly
                // (note + dud) instead of launching the other crew.
                if (coarsePointer() && refuseCoopTap(ev)) return
                humanStart(humanSeed(), selectRef.current)
            }
            // #1812 item 1: a tap dismisses the teach panel too (pad taps
            // reach the game as synthetic keydowns and dismiss there).
            else dismissPanel()
        }
        window.addEventListener('keydown', onKeyDown)
        window.addEventListener('keyup', onKeyUp)
        window.addEventListener('pointerdown', onPointer)

        const padFrom = (keys) => ({
            left: !!keys.left, right: !!keys.right, up: !!keys.up, down: !!keys.down,
            a: !!keys.a, b: !!keys.b,
        })

        let raf = 0
        let last = performance.now()
        let acc = 0
        const loop = (now) => {
            raf = requestAnimationFrame(loop)
            acc += Math.min(now - last, FIXED_DT * 5)
            last = now
            const g = canvasRef.current ? canvasRef.current.getContext('2d') : null
            if (!g) return
            while (acc >= FIXED_DT) { acc -= FIXED_DT; simTick() }
            drawScene(g, now)
        }

        const simTick = () => {
            if (screenRef.current === 'attract' && attractRef.current) {
                const a = attractRef.current
                if (!contractHoldsLoop()) {
                    E.step(a, E.solvePads(a))
                    while (a.events.length) pumpFx(a.events.shift())
                    pumpTurnPoses(a)
                }
                if (a.done) { attractRef.current = E.createGame(1000 + Math.floor(Math.random() * 8999), 2); return }
                return
            }
            if (screenRef.current === 'select') return
            if (screenRef.current !== 'play' || pausedRef.current) return
            if (contractHoldsLoop()) return
            if (net.active) {
                const gs = gsRef.current
                if (!gs) return
                if (!net.desyncFrozen) {
                    let pads
                    if (net.sync.solo()) {
                        // survivor: no peer to sync with — held keys drive seat
                        // 0 and the engine partner covers seat 1 (players=1).
                        if (gs.players > 1) gs.players = 1
                        // #1838: keep SAMPLING while solo — a returner rebuilds
                        // from our snapshots and needs our pad stream to climb
                        // back into lockstep; without this the hand-back stalls.
                        net.sync.pumpTo(gs.tick + 1 + net.sync.delay, () => padFrom(keys1Ref.current))
                        pads = [padFrom(keys1Ref.current), {}]
                    } else {
                        const k = gs.tick + 1
                        net.sync.pumpTo(k + net.sync.delay, () => padFrom(keys1Ref.current))
                        if (!net.sync.ready(k)) {
                            // #1838 hand-back grace, counted in STALL ticks —
                            // the sim tick freezes while we wait, so a tick-based
                            // window could never expire (the frozen-clock trap).
                            if (net.reseatSeat != null && net.reseatWait < RESEAT_WINDOW) {
                                net.reseatWait++
                                settleReleases(keys1Ref.current)
                                return
                            }
                            if (net.reseatSeat != null) {
                                // patience over: abandon the hand-back, let the
                                // stall law below take its normal course
                                net.reseatSeat = null
                                net.sync.reseatTick = null
                            }
                            net.miss++
                            if (net.miss >= DROP_GRACE) {
                                const seat = net.sync.watchSeats[0]
                                if (seat !== undefined && net.sync.demote(seat)) {
                                    gs.players = 1
                                    net.reseatSeat = null
                                    hudRef.current.banner = { text: 'PARTNER LINK LOST — CPU PARTNER IN', ok: false }
                                    hudRef.current.bannerT = 90
                                    sfx.strike()
                                }
                                net.miss = 0
                            }
                            settleReleases(keys1Ref.current)
                            return
                        }
                        net.miss = 0
                        if (net.sync.reseatTick != null && k >= net.sync.reseatTick) {
                            // the shared flip (#1838): both boxes hand seat 1
                            // from the CPU partner back to the human on the
                            // SAME sim tick — hash equality survives the flip.
                            net.sync.reseatTick = null
                            net.reseatSeat = null
                            if (gs.players === 1) gs.players = 2
                            hudRef.current.banner = { text: 'PARTNER RE-SEATED — CREW WHOLE', ok: true }
                            hudRef.current.bannerT = 80
                            sfx.crew() // #1812 fold-in item 2: the crew whole again rings the same bell the kick does
                        }
                        pads = net.sync.assemble(k)
                    }
                    spec.tick(pads[0], pads)
                    pumpTurnPoses(gs)
                    pumpBed(gs)
                    if (isRecording() && !contractHoldsLoop()) recordLiveTick(pads)
                    if (isRecording() && screenRef.current === 'over') endRun()
                    if (!gs.done && !net.sync.solo() && gs.tick % HASH_EVERY === 0) {
                        const d = net.sync.hash(gs.tick, E.hash(gs))
                        if (d) netDesync()
                    }
                    settleReleases(keys1Ref.current)
                    if (!gs.done && screenRef.current === 'play' && Math.ceil(gs.fuse / 60) <= 10 && gs.tick % 30 === 0) sfx.tick()
                }
                return
            }
            const gsw = gsRef.current
            let p1 = padFrom(keys1Ref.current)
            let pads = seatsRef.current > 1 ? [p1, padFrom(keys2Ref.current)] : [p1]
            // #1637 WATCH: the proven crew takes BOTH seats — solvePads is the
            // same driver defusecheck wins 40/40 seeds with; it verifies every
            // action against live integer state, so it is honest from any
            // mid-run position. Takeover keys release the seat first.
            // #13145: the brain swap sits INSIDE the watching gate — take-back,
            // the online no-op and the run-end release are upstream, shared.
            if (watchingRef.current && gsw && !gsw.done) {
                if (watchBrainRef.current === 'model') {
                    if (!modelSeatRef.current) modelSeatRef.current = createModelPolicy()
                    pads = [modelSeatRef.current.decide(gsw, 0), modelSeatRef.current.decide(gsw, 1)]
                    p1 = pads[0]
                } else { pads = E.solvePads(gsw); p1 = pads[0] }
            }
            spec.tick(p1, pads)
            pumpTurnPoses(gsRef.current)
            pumpBed(gsRef.current)
            // watch never lingers past the run — the solver's win is the release
            if (watchingRef.current && gsw && gsw.done) { watchingRef.current = false; setWatching(false) }
            // the Gauntlet funnel (#1249): this loop bypasses contract step() —
            // feed the live capture here, never both.
            if (isRecording() && !contractHoldsLoop()) recordLiveTick(pads)
            // bank the last tick, THEN close the take (#1711)
            if (isRecording() && screenRef.current === 'over') endRun()
            settleReleases(keys1Ref.current)
            settleReleases(keys2Ref.current)
            // fuse ticks in the last ten seconds (shell clock, never sim state)
            const gs = gsRef.current
            if (gs && !gs.done && screenRef.current === 'play' && Math.ceil(gs.fuse / 60) <= 10 && gs.tick % 30 === 0) sfx.tick()
        }

        const drawScene = (g, now) => {
            g.save()
            g.drawImage(chassis(), 0, 0)
            const hud = hudRef.current
            if (hud.shake > 0) g.translate((Math.random() - 0.5) * hud.shake, (Math.random() - 0.5) * hud.shake)

            if (screenRef.current === 'play' || screenRef.current === 'over') {
                const gs = gsRef.current
                if (gs) {
                    // #1932: the coach is recomputed from live state each frame
                    // (pure) and stashed on the hud so __bdTest.coach() answers
                    // the drive harness without a pixel read.
                    // #1812 online fold-in item 4: a demoted crew re-tags its
                    // survivor — solo play drives seat 0 (loop line: pads =
                    // [own keys, {}]), so the YOU tag belongs there instead of
                    // vanishing mid-run. The hand-back window still reads -1:
                    // seat 1 is the partner's again only at the flip.
                    const youSeat = net.active
                        ? (net.sync ? (net.sync.solo() ? 0 : (net.sync.reseatTick == null ? net.sync.mySeat : -1)) : -1)
                        : (seatsRef.current === 1 ? 0 : -1)
                    // #12080 gap-0 slice 2: the panel's `· YOU` tag law rides
                    // the FACE's own youSeat — stashed on the hud so the phone
                    // relay reads the same verdict drawVentPanel tags with,
                    // never a second seat law of its own.
                    hud.youSeat = youSeat
                    // #1812 online fold-in item 1: the link pill, law-first —
                    // netPill calls the verdict, the strip only paints it.
                    hud.pill = net.active ? E.netPill({
                        code: net.room ? net.room.code : '',
                        solo: net.sync ? net.sync.solo() : false,
                        stallRun: net.sync ? net.sync.stats().stallRun : 0,
                        reseat: net.sync ? net.sync.reseatTick != null : false,
                    }) : null
                    hud.coach = E.ventCoach(gs, youSeat, hud.ventTaught)
                    // #1812 item 1: the full teach panel law — the same first-vent
                    // window, gated further by the view's own dismissal (any input
                    // closes it for the run; a new run re-arms via newHud).
                    hud.panel = hud.panelGone || pausedRef.current ? null : E.ventPanel(gs, hud.ventTaught)
                    // #1812 item 4: the pre-flash law, recomputed pure each frame.
                    hud.pf = E.preFlash(gs)
                    // #1812 item 7: the active-seat ask law, recomputed pure
                    // each frame — which seats still owe the step an answer.
                    hud.ask = E.seatAsk(gs)
                    // #12080 item 3: the pad face says the situation's verb
                    // (#8296): the canvas lesson already teaches "YOU PIN THE
                    // BAR — B KEY / HOLD PAD", so at the holder's moment the B
                    // face wears PIN; everywhere else the registry at-rest word
                    // shows. The store dedupes, so a per-frame call is a
                    // no-op until the situation changes. The pad is THIS
                    // browser's hand: seat 0 solo/local (S1 drives seat 0),
                    // online the seat this box drives (host 0, guest 1 —
                    // net.js mySeat, the seat assemble() feeds our stream to).
                    // A finished run has no current step (a win leaves
                    // gs.bomb === BOMBS) — the over screen must not throw.
                    const vstep = gs.done ? null : E.curStep(gs)
                    const padSeat = net.active && net.sync ? net.sync.mySeat : 0
                    setPadVerbs(vstep && vstep.kind === E.VENT && vstep.holder === padSeat ? { b: 'PIN' } : null)
                    drawBombView(g, gs, now, {
                        paused: pausedRef.current,
                        // the seat is still the partner's during an in-flight
                        // hand-back (#1838) — the chip must not lie until the flip
                        cpu2: seatsRef.current === 1 || (net.active && net.sync && (net.sync.solo() || net.sync.reseatTick != null)),
                        youSeat,
                        dudT: hud.dudT,
                        keyPos: hud.turn.map((t) => t.pos),
                        coach: hud.coach,
                        pf: hud.pf,
                        ask: hud.ask,
                    })
                    drawIntro(g, gs, hud.coach)
                    // #1812 item 1: the teach panel rides on top of the plate —
                    // it is the superset lesson of the first vent.
                    if (hud.panel) drawVentPanel(g, hud.panel, youSeat, now)
                    for (const s of hud.sparks) {
                        s.x += s.vx; s.y += s.vy; s.vy += 0.18
                        g.fillStyle = `rgba(255,${180 + Math.floor(Math.random() * 60)},80,${s.life / 14})`
                        g.fillRect(s.x, s.y, 2, 2)
                    }
                    hud.sparks = hud.sparks.filter(s => --s.life > 0)
                    if (hud.dudT > 0) hud.dudT--
                    if (hud.banner && hud.bannerT > 0) {
                        g.textAlign = 'center'
                        g.font = '12px "Press Start 2P", monospace'
                        g.fillStyle = hud.banner.ok ? C.green : C.red
                        g.shadowColor = hud.banner.ok ? C.green : C.red; g.shadowBlur = 10
                        g.fillText(hud.banner.text, 320, 66)
                        g.shadowBlur = 0; g.textAlign = 'left'
                        hud.bannerT--
                        if (hud.bannerT <= 0) hud.banner = null
                    }
                    if (hintRef.current) {
                        const hn = hintRef.current
                        g.lineWidth = 2
                        if (hn.kind === 'warn') {
                            // #1812 item 9: the warning pulse — red frame around
                            // the whole board + the word, distinct from coaching.
                            g.strokeStyle = 'rgba(255,70,50,0.8)'
                            g.strokeRect(110, 140, 420, 152)
                            g.fillStyle = 'rgba(255,110,90,0.95)'
                            g.font = 'bold 20px monospace'; g.textAlign = 'center'
                            g.fillText('WAIT', 320, 96)
                            g.textAlign = 'left'
                        } else {
                            g.strokeStyle = 'rgba(125,255,154,0.7)'
                            if (hn.kind === 'sync') g.strokeRect(118, 158, 404, 120)
                            else if (hn.kind === 'color') { g.strokeRect(230 + hn.color * 54 - 6, 206, 24, 92) }
                            else if (hn.kind === 'hold') g.strokeRect((hn.seat === 0 ? 128 : 512) - 14, 176, 28, 98)
                            else g.strokeRect(252, 150, 136, 136)
                        }
                        g.lineWidth = 1
                        if (--hn.t <= 0) hintRef.current = null
                    }
                    drawHudFrame(g, gs, { coop: seatsRef.current > 1 && !(net.active && net.sync && net.sync.solo()), mic: voiceRef.current.on, ask: hud.ask, pill: hud.pill })
                    if (hud.flash > 0) {
                        g.fillStyle = `rgba(255,60,40,${Math.min(0.35, hud.flash / 60)})`
                        g.fillRect(0, 0, W, H); hud.flash--
                    }
                    if (hud.boomT > 0) {
                        const t = hud.boomT / 70
                        g.fillStyle = `rgba(255,${140 + Math.floor(80 * t)},40,${0.75 * t})`
                        g.beginPath(); g.arc(320, 200, (1 - t) * 420 + 40, 0, 7); g.fill()
                        if (t > 0.6) { g.fillStyle = 'rgba(255,250,230,0.9)'; g.fillRect(0, 0, W, H) }
                        hud.boomT--
                    }
                }
                if (hud.shake > 0) hud.shake -= 0.5
                // #1812 item 3: the lid and shrapnel ride across the screen
                // change — the case is already "over" while its lid is still
                // tumbling, exactly like the movies. Physics here (gravity
                // 0.35/0.3 per frame) is paint-frame, never sim-tick.
                // #2357: the body's chunks fly under the same paint-frame law —
                // gravity 0.32/frame (between shrapnel's 0.3 and the lid's 0.35:
                // this is heavier metal), spin, and a DAMPED ground bounce off the
                // deck (2 bounces, 0.45 restitution, friction on the slide), then
                // they settle and fade where they land. A bounce sign-flips vy;
                // spark-dot shrapnel never bounces — the mass reads different.
                if (hud.chunks.length) {
                    for (const c of hud.chunks) {
                        stepChunk(c, hud)
                        const cf = c.life > 14 ? 1 : c.life / 14
                        g.save(); g.translate(c.x, c.y); g.rotate(c.rot); g.globalAlpha = cf
                        if (c.mat === 'glass') {
                            // fuse-glass shard: a pale translucent wedge — the only
                            // family that glints; its sparkle tail trails screen-space
                            g.beginPath()
                            g.moveTo(-c.w / 2, -c.h * 0.2); g.lineTo(-c.w * 0.1, -c.h / 2)
                            g.lineTo(c.w / 2, c.h * 0.1); g.lineTo(c.w * 0.15, c.h / 2)
                            g.closePath()
                            g.fillStyle = 'rgba(196,232,224,0.72)'; g.fill()
                            g.strokeStyle = 'rgba(255,255,255,0.85)'; g.stroke()
                        } else if (c.mat === 'bakelite') {
                            // dull bakelite flake: matte brown, panel seam, no gloss
                            g.fillStyle = '#241a13'; g.fillRect(-c.w / 2, -c.h / 2, c.w, c.h)
                            g.strokeStyle = '#120c08'; g.strokeRect(-c.w / 2, -c.h / 2, c.w, c.h)
                            g.fillStyle = 'rgba(122,86,52,0.5)'; g.fillRect(-c.w / 2 + 3, -1, c.w - 6, 2)
                        } else if (c.mat === 'brass') {
                            // brass fitting: bright gold with a hard specular line
                            g.fillStyle = C.brass; g.fillRect(-c.w / 2, -c.h / 2, c.w, c.h)
                            g.strokeStyle = '#6b5310'; g.strokeRect(-c.w / 2, -c.h / 2, c.w, c.h)
                            g.fillStyle = 'rgba(255,240,180,0.9)'; g.fillRect(-c.w / 2 + 2, -c.h / 2 + 2, c.w - 4, 2)
                        } else {
                            g.fillStyle = C.steel; g.fillRect(-c.w / 2, -c.h / 2, c.w, c.h)
                            g.strokeStyle = C.ink; g.strokeRect(-c.w / 2, -c.h / 2, c.w, c.h)
                            g.fillStyle = C.steelHi; g.fillRect(-c.w / 2 + 2, -c.h / 2 + 2, c.w - 4, 2)
                            // the chassis rivet motif — torn plates carry their rivets out
                            g.fillStyle = '#181b12'
                            g.beginPath(); g.arc(-c.w / 2 + 5, -c.h / 2 + 5, 2.4, 0, 7); g.fill()
                            g.beginPath(); g.arc(c.w / 2 - 5, c.h / 2 - 5, 2.4, 0, 7); g.fill()
                            g.fillStyle = '#575e4b'
                            g.beginPath(); g.arc(-c.w / 2 + 4, -c.h / 2 + 4, 1.2, 0, 7); g.fill()
                            g.beginPath(); g.arc(c.w / 2 - 6, c.h / 2 - 6, 1.2, 0, 7); g.fill()
                        }
                        g.restore(); g.globalAlpha = 1
                        if (c.mat === 'glass') {
                            const tl = Math.hypot(c.vx, c.vy) || 1
                            for (let i = 1; i <= 3; i++) {
                                if (Math.random() < 0.7) {
                                    g.fillStyle = `rgba(255,255,240,${(0.55 / i).toFixed(2)})`
                                    g.fillRect(c.x - (c.vx / tl) * i * 5 + (Math.random() - 0.5) * 3, c.y - (c.vy / tl) * i * 5 + (Math.random() - 0.5) * 3, 2, 2)
                                }
                            }
                        }
                    }
                    hud.chunks = hud.chunks.filter(c => c.life > 0)
                }
                if (hud.lid) {
                    const L = hud.lid
                    L.x += L.vx; L.y += L.vy; L.vy += 0.35; L.rot += L.vr
                    if (--L.life <= 0) hud.lid = null
                    g.save(); g.translate(L.x, L.y); g.rotate(L.rot)
                    g.fillStyle = C.steel; g.fillRect(-70, -10, 140, 14)
                    g.strokeStyle = C.ink; g.strokeRect(-70, -10, 140, 14)
                    g.fillStyle = C.brass; g.fillRect(-16, -6, 32, 6)
                    g.restore()
                }
                if (hud.shrap.length) {
                    for (const s of hud.shrap) {
                        s.x += s.vx; s.y += s.vy; s.vy += 0.3; s.rot += s.vr; s.life--
                        g.save(); g.translate(s.x, s.y); g.rotate(s.rot)
                        g.fillStyle = s.life > 12 ? C.brass : `rgba(216,178,62,${(s.life / 12).toFixed(3)})`
                        g.fillRect(-s.s / 2, -s.s / 2, s.s, s.s)
                        g.restore()
                    }
                    hud.shrap = hud.shrap.filter(s => s.life > 0 && s.y < H + 20)
                }
                // #12080 item 2: the record lives the moment it is passed
                // (Joust's law) — a tab closed mid-run still keeps the best
                // run flown; private mode forgets, never throws.
                if (gsRef.current && gsRef.current.score > topRef.current) {
                    topRef.current = gsRef.current.score
                    newRecRef.current = true
                    try { localStorage.setItem(TOP_KEY, String(gsRef.current.score)) } catch { /* private mode */ }
                }
                if (screenRef.current === 'over') drawOver(g, now)
            } else if (screenRef.current === 'select') {
                drawHudFrame(g, null, { coop: false, mic: voiceRef.current.on })
                drawSelect(g)
            } else {
                const a = attractRef.current
                // #1812 item 8: the marquee films the demo. Ease toward the cut
                // E.attractCam names for the live attract step, draw the case
                // through that camera, and lift the dim while zoomed so the
                // hero shot actually reads. Title band and messages unchanged:
                // still one message at a time.
                const cam = camRef.current
                const shot = E.attractCam(a)
                cam.x += (shot.x - cam.x) * 0.07
                cam.y += (shot.y - cam.y) * 0.07
                cam.z += (shot.z - cam.z) * 0.07
                if (a) {
                    g.save()
                    g.translate(W / 2, H / 2)
                    g.scale(cam.z, cam.z)
                    g.translate(-cam.x, -cam.y)
                    drawBombView(g, a, now, { cpu2: false, dim: 0, keyPos: hudRef.current.turn.map((t) => t.pos) })
                    g.restore()
                }
                const lift = Math.min(1, Math.max(0, (cam.z - 1) / 1.1))
                g.fillStyle = `rgba(8,10,6,${(0.34 - 0.14 * lift).toFixed(3)})`; g.fillRect(0, 0, W, H)
                // #5686: the title band rode over the fuse readout — the
                // one instrument this game is about. The card sits in the
                // top strip, above the case, only in the establishing wide;
                // the marquee zooms the hero shot the instant the beat
                // starts, and a fixed screen-space card can never sit clear
                // of the zoomed case — so it fades out (fast) with the cam.
                const bandA = Math.max(0, 1 - lift * 12)
                if (bandA > 0) {
                    g.globalAlpha = bandA
                    g.fillStyle = 'rgba(6,8,4,0.66)'; g.fillRect(120, 5, 400, 56)
                    g.strokeStyle = C.amber; g.strokeRect(120, 5, 400, 56)
                    g.textAlign = 'center'
                    g.font = '20px "Press Start 2P", monospace'
                    g.fillStyle = Math.floor(now / 500) % 2 ? C.red : '#8a2019'
                    g.shadowColor = C.red; g.shadowBlur = 14
                    g.fillText('BOMB DEFUSE', 320, 30)
                    g.shadowBlur = 0
                    g.font = '8px "Press Start 2P", monospace'; g.fillStyle = C.amber
                    g.fillText('BOTH HANDS ON THE WIRE — ALWAYS', 320, 50)
                    // #12080 item 2: the cabinet's record rides the title band
                    // once one exists — right edge, clear of the tagline.
                    if (topRef.current > 0) {
                        g.font = '7px "Press Start 2P", monospace'; g.fillStyle = C.amber
                        g.textAlign = 'right'
                        g.fillText(`TOP ${String(topRef.current).padStart(5, '0')}`, 512, 50)
                        g.textAlign = 'center'
                    }
                    g.globalAlpha = 1
                }
                const m = msgRef.current
                if (now - m.at > 2600) { m.at = now; m.idx = (m.idx + 1) % ATTRACT_MSGS.length }
                g.font = '9px "Press Start 2P", monospace'; g.fillStyle = C.green
                g.fillText(net.active ? (net.role === 'host' ? 'ROOM LIVE — SHARE THE CODE' : "WAITING FOR THE HOST'S KICK…") : ATTRACT_MSGS[m.idx], 320, 214)
                if ((!net.active || net.role === 'host') && Math.floor(now / 500) % 2) { g.fillStyle = '#fff'; g.fillText(net.active ? 'SPACE STARTS THE CREW' : 'PRESS ANY KEY / TAP', 320, 250) }
                // #1654 discoverability: the attract already self-plays the solver
                // demo — say so, and name the key that seats it inside a run.
                if (!net.active) { g.font = '7px "Press Start 2P", monospace'; g.fillStyle = '#7dd39a'; g.fillText(WATCH_ATTRACT_HINT, 320, 352) }
                g.textAlign = 'left'
            }
            g.restore()
        }

        // #12080 item 2: the TOP line — once a record exists the cabinet says
        // so on the over-card; a run that passed it wears the green record
        // word instead (the score on the card IS the record).
        const drawTopLine = (g, gs, y) => {
            if (topRef.current <= 0) return
            g.textAlign = 'center'
            g.font = '8px "Press Start 2P", monospace'
            if (newRecRef.current && gs.score > 0) { g.fillStyle = C.green; g.fillText('NEW CABINET RECORD', 320, y) }
            else { g.fillStyle = C.amber; g.fillText(`TOP ${String(topRef.current).padStart(5, '0')}`, 320, y) }
            g.textAlign = 'left'
        }
        const drawOver = (g, now) => {
            const gs = gsRef.current
            if (!gs) return
            if (!gs.won) {
                g.fillStyle = 'rgba(6,8,4,0.74)'; g.fillRect(120, 108, 400, 144)
                g.strokeStyle = C.red; g.lineWidth = 2; g.strokeRect(120, 108, 400, 144); g.lineWidth = 1
                g.textAlign = 'center'
                g.font = '18px "Press Start 2P", monospace'
                g.fillStyle = C.red
                g.shadowColor = g.fillStyle; g.shadowBlur = 12
                g.fillText('KABOOM', 320, 148)
                g.shadowBlur = 0
                g.font = '8px "Press Start 2P", monospace'; g.fillStyle = C.label
                g.fillText(`THE CLOCK WON ON BOMB ${gs.bomb + 1}`, 320, 176)
                drawSegText(g, 264, 192, String(gs.score).padStart(5, '0'), 22, C.amber, true)
                drawTopLine(g, gs, 228)
                if (performance.now() - overAtRef.current > 700 && Math.floor(now / 460) % 2) {
                    g.font = '9px "Press Start 2P", monospace'; g.fillStyle = '#fff'
                    g.fillText(net.active
                        ? (net.role === 'host' ? 'SPACE — RUN IT BACK' : 'WAITING FOR THE HOST…')
                        : 'TRY AGAIN — ANY KEY', 320, 238)
                }
                g.textAlign = 'left'
                return
            }
            // #1812 item 6: score-salad. The win RECAPS — each bomb's line rolls
            // up to what it paid (the honest ledger, E.winTally), dings as it
            // lands, and the TOTAL rolls last. Any key still retries after the
            // 700 ms lockout, so an impatient crew skips the salad.
            const values = E.winTally(gs).map((l) => l.value)
            const fr = E.tallyFrame(values, performance.now() - overAtRef.current)
            while (tallyDingsRef.current < fr.landed) {
                tallyDingsRef.current++
                sfx.tally(tallyDingsRef.current - 1)
            }
            g.fillStyle = 'rgba(6,8,4,0.74)'; g.fillRect(120, 84, 400, 192)
            g.strokeStyle = C.green; g.lineWidth = 2; g.strokeRect(120, 84, 400, 192); g.lineWidth = 1
            g.textAlign = 'center'
            g.font = '18px "Press Start 2P", monospace'; g.fillStyle = C.green
            g.shadowColor = g.fillStyle; g.shadowBlur = 12
            g.fillText('ALL BOMBS DEFUSED', 320, 114)
            g.shadowBlur = 0
            g.font = '8px "Press Start 2P", monospace'; g.fillStyle = C.label
            // #12033 scout: the card must not praise a strike-eaten run as
            // CLEAN — the strike lamps and banners the player just watched
            // contradict it. Clean earns the word; strikes get the ledger.
            g.fillText(gs.strikes === 0 ? 'CLEAN RUN  ·  NO STRIKES' : `RUN CLEARED  ·  STRIKES ${gs.strikes}`, 320, 136)
            g.textAlign = 'left'
            for (let i = 0; i < values.length && i < fr.lines.length; i++) {
                const y = 164 + i * 20
                g.font = '8px "Press Start 2P", monospace'
                g.fillStyle = fr.lines[i] === values[i] ? C.green : C.label
                g.fillText(`BOMB ${i + 1}`, 150, y)
                drawSegText(g, 440, y - 12, String(fr.lines[i]).padStart(5, '0'), 12, C.amber, true)
            }
            g.font = '8px "Press Start 2P", monospace'
            g.fillStyle = fr.done ? '#fff' : C.label
            g.fillText('TOTAL', 150, 240)
            if (fr.total > 0 || fr.done) drawSegText(g, 405, 218, String(fr.total).padStart(5, '0'), 22, C.amber, true)
            drawTopLine(g, gs, 224)
            if (performance.now() - overAtRef.current > 700 && Math.floor(now / 460) % 2) {
                g.font = '9px "Press Start 2P", monospace'; g.fillStyle = '#fff'
                g.textAlign = 'center'
                g.fillText(net.active
                    ? (net.role === 'host' ? 'SPACE — RUN IT BACK' : 'WAITING FOR THE HOST…')
                    : 'TRY AGAIN — ANY KEY', 320, 264)
                g.textAlign = 'left'
            }
            g.textAlign = 'left'
        }

        const drawSelect = (g) => {
            const coarse = coarsePointer()
            g.fillStyle = 'rgba(6,8,4,0.82)'; g.fillRect(140, 96, 360, 150)
            // #6075: panel + chips seat in the case's machined vocabulary
            panelPlate(g, 140, 96, 360, 150, 0x6077)
            g.strokeStyle = C.amber; g.strokeRect(140, 96, 360, 150)
            g.textAlign = 'center'
            g.font = '12px "Press Start 2P", monospace'; g.fillStyle = C.amber
            g.fillText('CREW SIZE', 320, 124)
            const pick = selectRef.current
            for (const n of [1, 2]) {
                const x = n === 1 ? 224 : 416
                const on = pick === n
                g.fillStyle = on ? '#1c2416' : '#12150e'; g.fillRect(x - 56, 140, 112, 66)
                panelPlate(g, x - 56, 140, 112, 66, 0x6078)
                g.strokeStyle = on ? C.green : '#333'
                g.strokeRect(x - 56, 140, 112, 66)
                g.font = '10px "Press Start 2P", monospace'; g.fillStyle = on ? C.green : C.label
                g.fillText(n === 1 ? 'SOLO' : 'CO-OP', x, 164)
                g.font = '7px "Press Start 2P", monospace'; g.fillStyle = C.label
                g.fillText(n === 1 ? '+ CPU PARTNER' : (coarse ? 'DESKTOP KEYBOARDS' : '2 KEYBOARD CREWS'), x, 182)
            }
            // #12033 scout: the instruction rows match the device in the
            // player's hand — a coarse pointer has no arrows and no Space,
            // and a refusal note (touch tap on the CO-OP tile) stands in for
            // row one until it counts down.
            const hud = hudRef.current
            if (hud.selectNoteT > 0) {
                hud.selectNoteT--
                if (hud.selectNoteT === 0) hud.selectNote = null
            }
            g.font = '8px "Press Start 2P", monospace'; g.fillStyle = C.label
            g.fillText(hud.selectNote || (coarse ? 'TAP SOLO TO START  ·  +CPU PARTNER' : 'ARROWS PICK — SPACE STARTS'), 320, 224)
            g.fillStyle = '#9aa68b'; g.font = '7px "Press Start 2P", monospace'
            g.fillText(coarse ? 'CO-OP NEEDS TWO KEYBOARDS — DESKTOP ONLY' : 'P1 ARROWS+SPACE+B   ·   P2 WASD+F+G', 320, 238)
            g.textAlign = 'left'
        }

        raf = requestAnimationFrame(loop)

        if (import.meta.env.DEV) {
            window.__bdTest = {
                state: () => (gsRef.current ? { ...E.simState(gsRef.current), players: seatsRef.current, gplayers: gsRef.current.players } : null),
                screen: () => screenRef.current,
                start: (seed = 42, players = 1) => { humanStart(seed, players); return true },
                solve: (n = 1) => {
                    const g = gsRef.current
                    if (!g) return null
                    for (let i = 0; i < n && !g.done; i++) {
                        const pads = E.solvePads(g)
                        E.step(g, pads)
                        while (g.events.length) pumpFx(g.events.shift())
                    }
                    if (g.done && screenRef.current === 'play') { overAtRef.current = performance.now(); setScreen('over') }
                    return E.simState(g)
                },
                step: (n = 1) => { for (let i = 0; i < n; i++) simTick(); return gsRef.current ? E.simState(gsRef.current) : null },
                // #1812 item 8: live marquee verdict + eased camera for the drive
                marquee: () => ({ shot: E.attractCam(attractRef.current), cam: { ...camRef.current } }),
                // #1637 WATCH probes (harness-visible state of the seat)
                watching: () => watchingRef.current,
                brain: () => watchBrainRef.current, // #13145: 'solver' | 'model' — which brain the seat runs
                watchSfx: watchSfxLog,
                probe: () => (gsRef.current ? E.simState(gsRef.current) : null),
                // #1932: live step facts for the coach drive (DEV-only, like the
                // DebugKit strings) — lets the harness walk a CUT seat without guessing.
                probeStep: () => {
                    const g = gsRef.current
                    if (!g || g.done) return null
                    const st = E.curStep(g)
                    return { kind: st.kind, color: st.color, holder: st.holder, sel: g.sel.slice(), keys: g.keys.slice(), armed: g.armed.slice(), step: g.step, bomb: g.bomb }
                },
                // #1812 item 2: the barrel poses the view is showing (0..~1.15)
                keyPoses: () => hudRef.current.turn.map((t) => t.pos),
                // the press-tick truth, atomically sampleable beside keyPoses
                keyOn: () => (gsRef.current ? gsRef.current.keys.map(Boolean) : []),
                press: (code) => { const f1 = S1[code]; if (f1) pressMin(keys1Ref.current, f1); const f2 = S2[code]; if (f2) pressMin(keys2Ref.current, f2) },
                release: (code) => { const f1 = S1[code]; if (f1) releaseMin(keys1Ref.current, f1); const f2 = S2[code]; if (f2) releaseMin(keys2Ref.current, f2) },
                // #1932: the first-VENT lesson, live-probeable (pure function
                // of sim state + view facts — the harness reads what the plate teaches)
                coach: () => hudRef.current.coach || null,
                preFlash: () => hudRef.current.pf || null,
                // #1812 item 7: the active-seat ask, live-probeable (which
                // seats still owe the step — the same object the chips pulse on)
                seatAsk: () => hudRef.current.ask || null,
                // #1812 item 6: the honest ledger + the live salad frame, so the
                // drive harness can prove the recap sums and lands.
                winTally: () => (gsRef.current ? E.winTally(gsRef.current) : []),
                tally: () => (gsRef.current && gsRef.current.won
                    ? E.tallyFrame(E.winTally(gsRef.current).map((l) => l.value), performance.now() - overAtRef.current)
                    : null),
                // #1812 item 3: the boom FX, live-probeable — lid/shrapnel in
                // flight + the scorch decals the chassis carries between runs.
                boomFx: () => ({ lid: !!hudRef.current.lid, shrap: hudRef.current.shrap.length, chunks: hudRef.current.chunks.length, bounced: hudRef.current.chunks.reduce((n, c) => n + (2 - c.bounces), 0), banked: hudRef.current.banked, mats: [...new Set(hudRef.current.chunks.map(c => c.mat))].sort().join(','), scorch: scorchDecals.length, boomT: hudRef.current.boomT }),
                // #2363: the rack-clank law proven deterministically — a chunk
                // aimed over the seat-1 column MUST clank (vy flips, counters
                // tick), no Math.random gambling. Restores the counters it uses.
                clankProbe: () => {
                    const hud = hudRef.current
                    const c = { x: 150, y: 197, vx: -1.5, vy: 3.2, vr: 0.1, rot: 0, w: 20, h: 12, bounces: 2, life: 40, mat: 'steel', bankHit: 0 }
                    const b = hud.banked
                    stepChunk(c, hud)
                    const out = { hit: c.bankHit, banked: hud.banked - b, vyUp: c.vy < 0, settled: c.y < 200 }
                    hud.banked = b; if (c.bankHit) hud.sparks.splice(-3)
                    return out
                },
                // #2363: deterministic multi-bomb chunk probe — spawns the
                // body for each bomb index (0–5) and collects the material
                // union + count, then clears. No screen restarts, no page
                // disturbance — the STAGGER/press-tick gates stay on their
                // own untouched timeline.
                matProbe: () => {
                    const hud = hudRef.current
                    const mats = new Set()
                    const counts = []
                    for (let bomb = 0; bomb < 6; bomb++) {
                        spawnBoom(hud, bomb)
                        counts.push(hud.chunks.length)
                        for (const c of hud.chunks) mats.add(c.mat)
                    }
                    hud.chunks = []; hud.shrap = []; hud.lid = null; hud.banked = 0
                    return { mats: [...mats].sort().join(','), counts }
                },
                boomNow: () => { const gb = gsRef.current; if (gb && !gb.done) gb.fuse = 1 },
                ventTaught: () => hudRef.current.ventTaught,
                // #1812 item 1: the live teach panel + its dismissal latch.
                panel: () => hudRef.current.panel || null,
                panelGone: () => hudRef.current.panelGone,
                // #1812 item 10: bed pings accrued since the run began — the
                // drive proves the hum is alive (and frozen on pause/over)
                bedPings: () => hudRef.current.bedPings,
                // #1812 fold-in item 1: the live link verdict the strip paints
                // (null offline) — the drive proves the pill tracks the wire.
                netPill: () => hudRef.current.pill || null,
                net: () => ({
                    active: net.active, role: net.role,
                    code: net.room ? net.room.code : '', phase: net.room ? net.room.phase : '',
                    seat: net.sync ? net.sync.mySeat : -1,
                    watch: net.sync ? net.sync.watchSeats.slice() : [],
                    solo: net.sync ? net.sync.solo() : false,
                    stalls: net.sync ? net.sync.stats().stalls : 0,
                    miss: net.miss, desyncs: net.desyncs, frozen: net.desyncFrozen,
                    reseatSeat: net.reseatSeat, reseatBack: net.sync ? net.sync.reseatTick : null,
                    reseatArm: net.reseatArm,
                }),
                kick: () => { onlineStart(); return true },
            }
            mountDbg({
                title: 'BOMB DEFUSE',
                getState: () => {
                    const g = gsRef.current
                    if (!g) return ['no game']
                    // a finished run has no current step (gs.bomb === BOMBS on a
                    // win) — curStep would read steps of undefined every frame
                    if (g.done) return [`run over — ${g.won ? 'WON' : 'LOST'} · bomb ${Math.min(g.bomb + 1, E.BOMBS)}/${E.BOMBS} · score ${g.score} · strikes ${g.strikes}`]
                    const st = E.curStep(g)
                    return [
                        `bomb ${g.bomb + 1}/${E.BOMBS} step ${g.step + 1}/${g.bombs[g.bomb].steps.length} ${E.KIND_NAME[st.kind]}`,
                        `fuse ${Math.ceil(g.fuse / 60)}s window ${E.curWindow(g)} strikes ${g.strikes} score ${g.score}`,
                        st.kind === E.SYNC ? `keys ${g.keys[0] ? 'P1' : '--'} ${g.keys[1] ? 'P2' : '--'}` : '',
                        st.kind === E.CUT ? `target ${E.COLORS[st.color]} sel ${E.COLORS[g.sel[0]]}/${E.COLORS[g.sel[1]]} armed ${g.armed.map(a => (a ? 'Y' : 'n')).join('')}` : '',
                        st.kind === E.VENT ? `holder P${st.holder + 1} needle ${E.needleOf(g)} zone ${g.zone}±${E.ZONE_HALF[g.bomb]} held ${g.held}` : '',
                        `done ${g.done} won ${g.won} seats ${seatsRef.current}`,
                        net.active ? `net ${net.role || '?'} ${net.room ? net.room.phase : ''} code ${net.room ? net.room.code : '----'} seat ${net.sync ? net.sync.mySeat : -1} solo ${net.sync ? net.sync.solo() : false} desyncs ${net.desyncs}` : '',
                    ].filter(Boolean)
                },
                actions: [
                    { label: 'SOLVE 200 TICKS', run: () => { if (import.meta.env.DEV && window.__bdTest) window.__bdTest.solve(200) } },
                    { label: 'SELF BOOM', run: () => { const g = gsRef.current; if (g && !g.done) { g.fuse = 1 } } },
                ],
            })
        }

        return () => {
            cancelAnimationFrame(raf)
            window.removeEventListener('keydown', onKeyDown)
            window.removeEventListener('keyup', onKeyUp)
            window.removeEventListener('pointerdown', onPointer)
            clearPadVerbs() // #12080 item 3: the pad faces fall back to the registry
            if (voice.listen) voice.listen.stop()
            if (isRecording()) endRun()
            if (net.lobby) net.lobby.close() // #1819: don't leave the relay socket open
            if (import.meta.env.DEV) { unexposeGame(); unmountDbg(); delete window.__bdTest }
            // #1812 item 3: leaving the game wipes the soot (module memory is
            // per-mount — a remount is a fresh chassis, a restart is not).
            scorchDecals = []
            unexposeFeedbackState()
        }
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [])

    const entry = GAMES.find(g => g.label === 'BOMB DEFUSE')

    return (
        <div className="relative flex h-full w-full items-center justify-center bg-black">
            {/* #12080 item 5: the face object-contains into the whole band the
                shell leaves, the house fit (#12007 family) — at 1280x720 that
                is an exact 2x integer step, crisp under `pixelated`, where the
                old max-h/max-w left the 640x360 plate a postage stamp in a
                black void. Backing store stays 640x360: same machine, bigger
                room. */}
            <canvas
                ref={canvasRef}
                className="block h-full w-full object-contain"
                style={{ imageRendering: 'pixelated' }}
            />
            {/* #12080 item 1: the phone relay — dead-space hardware that reads
                the face's facts at phone sizes. Play AND result; never paused.
                #12080 gap-0 slice 3: the over screen joins, because the card
                that closes a run was the one screen a phone player could not
                read — the strip used to unmount exactly when gs.done flipped. */}
            {relayOn && (uiScreen === 'play' || uiScreen === 'over') && !paused && (
                <RelayStrip gsRef={gsRef} hudRef={hudRef} seatsRef={seatsRef} netRef={netRef} canvasRef={canvasRef} topRef={topRef} newRecRef={newRecRef} overAtRef={overAtRef} />
            )}
            {netUi && uiScreen === 'attract' && (
                <Lobby
                    state={netUi}
                    title="DEFUSE CREW"
                    accent={{ text: 'text-amber-300', dim: 'text-amber-100/70', live: 'border-amber-300/50 text-amber-100' }}
                    startHint="SPACE — START THE RUN"
                    onEntry={(code) => netRef.current.lobby && netRef.current.lobby.join(code)}
                />
            )}
            {uiScreen === 'play' && watching && <WatchToast className="absolute z-50" />}
            {/* #1637 WATCH — the solver crew takes both seats; any input takes over. */}
            {uiScreen === 'play' && !paused && (
                <div className="absolute z-50 pointer-events-auto" style={{ top: 'calc(4.75rem + var(--sat, 0px))', right: 'calc(0.75rem + var(--sar, 0px))' }}>
                    <WatchButton on={watching} />
                </div>
            )}
            {paused && <PauseOverlay game={entry} onResume={() => setPaused(false)} />}
            {micOn && (
                <div className="pointer-events-none absolute top-2 right-2 rounded bg-red-700/80 px-2 py-1 font-mono text-xs text-white">
                    MIC ON — words coach, pads commit
                </div>
            )}
            <VirtualControls visible={!paused && uiScreen === 'play'} secondAction={{ label: 'HOLD', code: 'KeyB' }} />
        </div>
    )
}
