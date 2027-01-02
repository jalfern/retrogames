// TEN-DEEP — the arcade shell. Everything is runtime art: the corridor is the
// SHARED WebGL2 dungeon renderer (#1129 → #1127 stage 4: torch-lit brick,
// fog, animated steps), and every other surface (RIM, interiors, bench,
// combat plates, automap, HUD) is painted on a 2D layer stacked above it
// (256x224). No WebGL2 → the original shaded wireframe painter stands in.
// The attract demo is the Node-proven solver driving THIS state machine
// live — tendeepcheck's witness and the demo are the same code.
//
// Layout: 1. projection + sprites 2. fixed-timestep shell (commands are
// discrete; the clock only drives fades/bob) 3. input 4. DEV hook + DebugKit
// 5. React HUD. The pixel contract the harness samples: the GL view paints
// the corridor at cell centres (pose x+0.5, yaw = (dir−1)·π/2); a wall one
// pace ahead puts LIT BRICK in the centre column (the torch lights what is
// near), a clear hall leaves the centre DARK (light falls off into fog) —
// the mirror image of the wireframe's blue-wall signal, on purpose.

import React, { useEffect, useRef, useState, useCallback } from 'react'
import PauseOverlay from '../../components/PauseOverlay'
import VirtualControls from '../../components/VirtualControls'
import { setPadVerbs, clearPadVerbs } from '../../components/padVerbs'
import { GAMES } from '../../config/games'
import { audioController } from '../../utils/AudioController'
import { mountDbg, unmountDbg } from '../../utils/DebugKit'
import { exposeFeedbackState, unexposeFeedbackState, seedFromQuery } from '../../utils/gameContract'
import { loadDungeonRenderer } from '../../utils/dungeonRenderer'
import { makeRun, step, stateHash, cloneState, SIZE, W, H, DX, DY, purse, canBuy, servicePrice, createPriceFor, isVacant, padB, padA, BUILDINGS, SERVICES, TOWN, SPELLS, CLASSES, canCast, automapRing, automapShade, RIM_STREET, rimDoorAt, freshTown, makeRimFolk, rimFolkAt, rimFolkShares, RIM_FLAMES, RIM_WELL_FLAME, rimFlame, rimWind, rimWellNear, RIM_CUT, rimCut, rimTrail } from './sim.js'
import { RACES, ALIGNMENTS, ALIGN_ORDER, compose } from './people.js'
import { mulberry32 } from './dungeon.js'
import { nextAction, playOut } from './solver.js'
import { sightedMobs, MOB_TINT } from './view.js'
import { isWatchKey, isTakeoverKey, playWatchStart, playWatchStop, watchSfxLog, WATCH_ATTRACT_HINT } from '../../utils/watch'
import WatchButton, { WatchToast, AttractWatchButton } from '../../components/WatchButton'
import AttractMessage from '../../components/AttractMessage'
import { MESSAGES, PRESS } from './attract.js'
import { paintPix, pixWidth, fitPix, paintMark } from './pixfont.js'

const SIM_MS = 1000 / 60
const DEMO_MS = 170
const CX = 128
const DEPTH = 6

// ring(d) = the projected far edge of the cell d steps ahead.
const ring = (d) => {
    const k = 1 / d
    return { l: CX - 118 * k, r: CX + 118 * k, t: 100 - 86 * k, b: 100 + 86 * k }
}

const lerpShade = (c1, c2, t) => {
    const p = (c) => [parseInt(c.slice(1, 3), 16), parseInt(c.slice(3, 5), 16), parseInt(c.slice(5, 7), 16)]
    const a = p(c1), b = p(c2)
    const m = a.map((v, i) => Math.round(v + (b[i] - v) * t))
    return `rgb(${m[0]},${m[1]},${m[2]})`
}
const dim = (t) => lerpShade('#04050c', '#4a54a0', t)
const dimSide = (t) => lerpShade('#03040a', '#343d78', t)

// runtime monster plates: 10x10 bitmaps, palette letters
const ART = {
    rat: { s: 5, pal: { b: '#a8763e', d: '#6b4519', e: '#ff5252', w: '#e8d8b8' }, rows: [
        '..bb......', '.bbbb.....', 'bbdbe.bb..', 'bbbbb.bbb.', '.bbbbb.bbb', '.bdbbb.bd.', '..bbbbbb..', '..bd..db..', '...b..b...', '..........'] },
    snake: { s: 5, pal: { g: '#5fae4e', d: '#2f6b2a', e: '#ffe082' }, rows: [
        '..........', '....gg....', '...gege...', '..ggdggg..', '.gg...dg..', 'gd....gg..', 'g......dg.', '.......gg.', '......gd..', '..........'] },
    goblin: { s: 5, pal: { g: '#79b85c', d: '#3f6b2e', e: '#ffd54f', r: '#b3402e', m: '#8a6b46' }, rows: [
        '...gg.....', '..gggg....', '.gegge....', '.ggggg..m.', '..gdg...m.', '.grrrrg.m.', '.grddrg.m.', '..grrg.mm.', '..g..g....', '.gg..gg...'] },
    skelet: { s: 6, pal: { w: '#dfe3e8', d: '#8f98a6', e: '#222', r: '#c8503c' }, rows: [
        '..wwww....', '.wwwwww...', '.wewwew...', '.wwddww...', '..wddw....', '...ww..r..', '..wwww.wr.', '.w.ww.w.r.', '...ww...r.', '..ww.ww...'] },
    wraith: { s: 6, pal: { p: '#8f9bff', d: '#3a3f8f', e: '#c6ff00' }, rows: [
        '..pppp....', '.pppppp...', 'peppppep..', 'pppppppp..', '.ppddpp...', '..pddp....', '..pddp.pp.', '...pp.pp..', '...pp.p...', '..p..p....'] },
    ghoul: { s: 6, pal: { g: '#9db87a', d: '#4f6b34', e: '#ff5252', c: '#e8e0c8' }, rows: [
        '..gg......', '.gggg.....', '.gegge....', '.ggggg.cc.', '..gddg.cc.', '.gggggg.c.', 'gg.gggg...', '.g.gg.g...', 'gg.gg.gg..', '.d...d....'] },
    troll: { s: 7, pal: { t: '#6f9a52', b: '#3c5a2a', e: '#ffd54f', w: '#e8e0c8', c: '#8a6b46' }, rows: [
        '.tttttt...', 'tttttttt..', '.tebbet...', 'ttttttttc.', 'ttwttwttc.', 'tbbbbbbbc.', '.ttttttc..', '.tttttt...', '.tt..tt...', '.ttt..ttt.'] },
    minotaur: { s: 8, pal: { m: '#8a5a3a', b: '#5c3a22', e: '#ff5252', h: '#e8e0c8', a: '#8a6b46', x: '#b8bec9' }, rows: [
        'hh.mm.mmhh', '.hmmmmmmh.', '.memmmmem.', '.mmmbbmmm.', 'mmmmbbmmmx', '.mmmmmmmax', '.mbmmmmmax', '..mm.mm.ax', '.mmm..mmm.', '.mmm...mm.'] },
    wyrm: { s: 7, pal: { s: '#4f8a7a', d: '#2f5a4a', e: '#ffe082', f: '#e8e0c8' }, rows: [
        '....ss....', '..ssssss..', '.sseesssd.', 'ssssssfdd.', 'ssssssfd..', '.ssssss...', '..ssssss..', '...ssssss.', '....ssssd.', '.....ss...'] },
    king: { s: 9, pal: { k: '#4b4f6b', d: '#23263a', g: '#7dffce', y: '#ffd54f', w: '#e8ecf5' }, rows: [
        '...yyyy...', '..ywwwwy..', '.ywkddkwy.', '.wkddddkw.', '.wgddddgw.', '..kddddk..', '.kkddddkk.', 'kkkddddkkk', 'k.kddddk.k', '...kkkk...'] },
}

// #2321 MODERN combat pass: plates wear the bestiary's own coat — the same
// MOB_TINT the GL billboards and the wireframe glyph ride (view.js), pulled
// in at a third so the bitmap's internal shading survives — under a torch
// falloff toward the dark floor, the corridor's own lighting vocabulary.
// Eyes ('e') stay raw. Pure arithmetic, no state, deterministic per pixel.
const shadePixel = (base, tint, r) => {
    if (!tint) return base
    const p = (c) => [parseInt(c.slice(1, 3), 16), parseInt(c.slice(3, 5), 16), parseInt(c.slice(5, 7), 16)]
    const a = p(base), t = p(tint)
    const drop = 1 - 0.30 * (r / 9)
    const m = a.map((v, i) => Math.round((v + (t[i] - v) * 0.32) * drop))
    return `rgb(${m[0]},${m[1]},${m[2]})`
}
const drawMob = (ctx, art, x, y, size, flash, tint) => {
    const A = ART[art]
    if (!A) return
    const u = size / 10
    for (let r = 0; r < A.rows.length; r++) {
        for (let c = 0; c < 10; c++) {
            const ch = A.rows[r][c]
            if (ch === '.' || !ch) continue
            ctx.fillStyle = flash ? '#ffffff' : (ch === 'e' ? (A.pal[ch] || '#fff') : shadePixel(A.pal[ch] || '#fff', tint, r))
            ctx.fillRect(x + c * u, y + r * u, u + 0.6, u + 0.6)
        }
    }
}

// --------------------------------------------------------------- THE RIM ----
// dusk over the hamlet on the lip of the well: seeded stars, the Hollow Keep
// brooding on the skyline, four lit facades and the well-mouth glowing amber.
const RIM = (() => {
    const rnd = mulberry32(0xC0FFEE)
    return {
        stars: Array.from({ length: 42 }, () => ({ x: Math.floor(rnd() * W), y: Math.floor(rnd() * 92), tw: rnd() })),
        flecks: Array.from({ length: 90 }, () => ({ x: Math.floor(rnd() * W), y: 124 + Math.floor(rnd() * 74), w: 1 + Math.floor(rnd() * 3) })),
        // #3893 art pass: stone grain on the four facades — seeded ONCE after
        // the flecks (stars/flecks keep their exact values) and stored as
        // per-facade offsets, so the street reads as laid stone, not flat
        // panels. Presentation only: zero rng mid-frame, zero sim state.
        grain: Array.from({ length: 4 }, () => Array.from({ length: 22 }, () => ({
            dx: 2 + Math.floor(rnd() * 36), dy: 2 + Math.floor(rnd() * 40), dk: rnd() < 0.55,
        }))),
        // #5670 art pass: street masonry — cobbles for the baked texture, worn
        // lane sweeps and standing puddles. Seeded after the grain so every
        // earlier value keeps its place in the stream; presentation only, zero
        // rng mid-frame, zero sim state.
        cobble: Array.from({ length: 320 }, () => ({
            x: Math.floor(rnd() * W), y: 4 + Math.floor(rnd() * 46),
            w: 3 + Math.floor(rnd() * 4), lit: rnd(),
        })),
        wear: Array.from({ length: 22 }, () => ({
            x: Math.floor(rnd() * W), lane: rnd() < 0.5 ? 0 : 1, w: 6 + Math.floor(rnd() * 14),
        })),
        puddles: Array.from({ length: 4 }, () => ({
            x: 16 + Math.floor(rnd() * (W - 32)), y: 26 + Math.floor(rnd() * 20), w: 8 + Math.floor(rnd() * 10),
        })),
        joint: Array.from({ length: 4 }, () => Array.from({ length: 5 }, () => Math.floor(rnd() * 9))),
        keep: [[0, 118], [18, 118], [26, 92], [34, 92], [34, 74], [44, 74], [44, 96], [70, 96], [78, 66], [86, 66], [86, 48], [97, 60], [108, 48], [108, 88], [140, 88], [148, 70], [156, 70], [156, 96], [196, 96], [204, 82], [212, 82], [212, 104], [256, 104], [256, 130], [0, 130]],
    }
})()

// #5670: the street is baked once into an offscreen canvas — cobbles, worn
// paths, puddle sheen — because painting ~400 stones a frame on a software
// renderer is the waste ART.md forbids, and the seed is fixed, so the baked
// stones ARE the seeded stones. The living street (lamp pools, flames, folk,
// the file) paints over the top every frame.
let rimStreetTex = null
const rimStreet = () => {
    if (rimStreetTex) return rimStreetTex
    const c = document.createElement('canvas')
    c.width = W; c.height = H - 124
    const t = c.getContext('2d')
    const gr = t.createLinearGradient(0, 0, 0, c.height)
    gr.addColorStop(0, '#2a2240'); gr.addColorStop(1, '#150f22')
    t.fillStyle = gr; t.fillRect(0, 0, W, c.height)
    // worn paths: two lanes of polished soles — soft lighter sweeps with a
    // thinner core where the crowd has walked the most
    for (const p of RIM.wear) {
        const wy = p.lane ? 40 : 16
        t.fillStyle = 'rgba(84,74,108,0.14)'; t.fillRect(p.x, wy, p.w, 6)
        t.fillStyle = 'rgba(84,74,108,0.08)'; t.fillRect(p.x + 2, wy - 2, Math.max(2, p.w - 4), 2)
    }
    // cobbles: staggered stones — a dark joint shadow under each and a crown
    // on EVERY stone (the moon-bright crown only where it catches), so the
    // band reads as set stone underfoot and not a plum void (#6720: the old
    // dark-on-dark joint + sparse .28 crown were invisible at play scale)
    for (const s of RIM.cobble) {
        t.fillStyle = 'rgba(10,8,18,0.65)'; t.fillRect(s.x, s.y + 2, s.w, 1)
        t.fillStyle = 'rgba(88,78,118,0.22)'; t.fillRect(s.x, s.y, s.w, 1)
        if (s.lit > 0.62) {
            t.fillStyle = 'rgba(122,110,160,0.34)'; t.fillRect(s.x, s.y, s.w, 1)
        }
    }
    // grain: the street's second scale — seeded 1px specks, dark cuts and
    // moon-flecks, so close ground carries texture and not only the stone
    // rows (ART.md bar 3: ground has grain). Fixed seed: the bake is stable.
    const grain = mulberry32(0x5eed57)
    for (let i = 0; i < 150; i++) {
        const gx = Math.floor(grain() * W), gy = Math.floor(grain() * c.height)
        t.fillStyle = grain() > 0.45 ? 'rgba(8,6,14,0.5)' : 'rgba(105,95,140,0.18)'
        t.fillRect(gx, gy, 1, 1)
    }
    // puddles: standing rain — dark glass with one moon-line on it
    for (const p of RIM.puddles) {
        t.fillStyle = 'rgba(7,10,36,0.55)'; t.fillRect(p.x, p.y, p.w, 3)
        t.fillRect(p.x + 1, p.y + 3, p.w - 2, 1)
        t.fillStyle = 'rgba(159,180,255,0.22)'; t.fillRect(p.x + 1, p.y, Math.max(2, p.w - 4), 1)
    }
    // gutter: the street ends in a shadow line where the strip begins
    t.fillStyle = 'rgba(5,6,15,0.6)'; t.fillRect(0, 50, W, 2)
    rimStreetTex = c
    return c
}

const FACADE_X = [12, 76, 140, 204]

// #1756 — the coats of the three wanderers (kept dim against the dusk street).
const FOLK_TINTS = ['#3a2c52', '#523626', '#26423a']
// #1756: the tiles the point has walked, newest first — presentation only,
// it exists to place the trailing silhouettes of the file. A jump of more
// than a tile (a wipe hauling the bodies home, a dev setup) is a teleport:
// the file falls in rather than marching across the map.
const walkHist = []

const drawFacade = (ctx, b, x, sel, bob, idx) => {
    const y = sel ? 66 : 70
    const w = 40, wall = 44
    const wobble = sel ? Math.sin(bob / 9) * 1.2 : 0
    // #5670: foundation — the wall lands on a dark plinth at the street line,
    // so the building stands on ground instead of floating over the dusk.
    ctx.fillStyle = '#141022'; ctx.fillRect(x - 2, 112, w + 4, 12)
    ctx.fillStyle = '#0d0a16'; ctx.fillRect(x - 2, 112, w + 4, 1)
    ctx.fillStyle = '#171426'; ctx.fillRect(x - 2, y - 8 + wobble, w + 4, wall + 10)
    ctx.fillStyle = '#241d33'; ctx.fillRect(x, y + wobble, w, wall)
    // #5670: laid stone — a dark mortar joint per course with a lit top edge
    // and staggered vertical joints, over the seeded grain: masonry, not a
    // panel with lines on it.
    ctx.fillStyle = '#191327'
    for (let r = 0; r < 5; r++) ctx.fillRect(x, y + r * 9 + wobble, w, 1)
    ctx.fillStyle = '#2e2440'
    for (let r = 0; r < 5; r++) ctx.fillRect(x, y + r * 9 + 1 + wobble, w, 1)
    ctx.fillStyle = '#191327'
    for (let r = 0; r < 5; r++) {
        for (let jx = RIM.joint[idx][r]; jx < w; jx += 9) ctx.fillRect(x + jx, y + r * 9 + 2 + wobble, 1, 7)
    }
    // #3893 art pass: seeded grain — dark pits and lit specks over the two-tone
    // stone, sparse enough to read as mortar-worn rock under the same palette.
    for (const g of RIM.grain[idx]) {
        ctx.fillStyle = g.dk ? '#1e1730' : '#2a2138'
        ctx.fillRect(x + g.dx, y + g.dy + wobble, 1, 1)
    }
    // #5670: cornice — an overhanging crown with corbel tabs and a shadow line
    // under it: the one horizontal that reads "building", not "slab".
    ctx.fillStyle = '#332a4a'; ctx.fillRect(x - 3, y - 8 + wobble, w + 6, 2)
    ctx.fillStyle = '#171426'; ctx.fillRect(x - 3, y - 6 + wobble, w + 6, 1)
    ctx.fillStyle = '#241d33'
    for (let i = 0; i < 5; i++) ctx.fillRect(x + 3 + i * 8, y - 5 + wobble, 3, 2)
    // #5670: door surround — lintel, jambs and a keystone cut the doorway into
    // the stone, and a stoop step meets the foundation.
    ctx.fillStyle = '#332a4a'; ctx.fillRect(x + 14, y + 24 + wobble, 12, 2)
    ctx.fillRect(x + 14, y + 26 + wobble, 1, 18); ctx.fillRect(x + 25, y + 26 + wobble, 1, 18)
    ctx.fillStyle = '#4a4160'; ctx.fillRect(x + 19, y + 24 + wobble, 2, 2)
    ctx.fillStyle = '#0d0a16'; ctx.fillRect(x + 15, y + 26 + wobble, 10, 18)
    ctx.fillStyle = '#2e2440'; ctx.fillRect(x + 13, y + 44 + wobble, 14, 2)
    const mullion = (wx, wy, ww, wh) => {   // dark cross — the glass panes, not a flat decal
        ctx.fillRect(wx + (ww >> 1), wy, 1, wh)
        ctx.fillRect(wx, wy + (wh >> 1), ww, 1)
    }
    const win = (wx, wy, ww, wh, glass) => {   // #5670: framed window — lintel, jambs, sill
        ctx.fillStyle = '#332a4a'; ctx.fillRect(wx - 1, wy - 2, ww + 2, 1)
        ctx.fillStyle = '#171426'
        ctx.fillRect(wx - 1, wy, 1, wh); ctx.fillRect(wx + ww, wy, 1, wh)
        ctx.fillStyle = '#3a2f52'; ctx.fillRect(wx - 1, wy + wh + 1, ww + 2, 1)
        ctx.fillStyle = glass; ctx.fillRect(wx, wy, ww, wh)
    }
    if (b.key === 'T') {
        win(x + 4, y + 8 + wobble, 8, 7, '#ffb84d')
        win(x + 28, y + 8 + wobble, 8, 7, '#ffb84d')
        ctx.fillStyle = '#1d1630'; mullion(x + 4, y + 8 + wobble, 8, 7); mullion(x + 28, y + 8 + wobble, 8, 7)
        ctx.fillStyle = '#b3402e'; ctx.fillRect(x + 14, y - 6 + wobble, 12, 8)
        ctx.fillStyle = '#ffd54f'; ctx.fillRect(x + 17, y - 3 + wobble, 6, 2)
    } else if (b.key === 'V') {
        ctx.fillStyle = '#cdd6f0'; ctx.fillRect(x + 6, y + 6 + wobble, 28, 3)
        // #5670: the rose sits in a recessed stone ring, not on the bare wall
        ctx.fillStyle = '#171426'; ctx.fillRect(x + 12, y + 8 + wobble, 16, 16)
        ctx.fillStyle = '#3a2f52'
        ctx.fillRect(x + 12, y + 8 + wobble, 16, 1); ctx.fillRect(x + 12, y + 8 + wobble, 1, 16)
        ctx.fillRect(x + 27, y + 8 + wobble, 1, 16); ctx.fillRect(x + 12, y + 23 + wobble, 16, 1)
        ctx.fillStyle = '#9fb4ff'
        for (let i = 0; i < 9; i++) {
            const a = (i / 9) * Math.PI * 2
            ctx.fillRect(x + 20 + Math.cos(a) * 7, y + 16 + wobble + Math.sin(a) * 7, 2, 2)
        }
    } else if (b.key === 'G') {
        ctx.fillStyle = '#4c5b43'
        for (let i = 0; i < 5; i++) ctx.fillRect(x + 2 + i * 8, y + 24 + wobble, 3, 20)
        win(x + 16, y + 8 + wobble, 8, 10, '#8a94a6')
        ctx.fillStyle = '#c8503c'; ctx.fillRect(x + 18, y + 10 + wobble, 4, 6)
    } else {
        win(x + 5, y + 7 + wobble, 9, 8, '#7d4fd8')
        win(x + 27, y + 7 + wobble, 9, 8, '#b98cff')
        ctx.fillStyle = '#1d1630'; mullion(x + 5, y + 7 + wobble, 9, 8); mullion(x + 27, y + 7 + wobble, 9, 8)
        ctx.fillStyle = '#57e389'; ctx.fillRect(x + 18, y + 22 + wobble + ((Math.sin(bob / 6) * 1.5) | 0), 4, 5)
    }
    if (sel) {
        ctx.strokeStyle = '#ffffff'
        ctx.strokeRect(x - 3.5, y - 11.5 + wobble, w + 7, wall + 15)
        ctx.fillStyle = '#ffd54f'; ctx.font = 'bold 8px monospace'; ctx.textAlign = 'center'
        ctx.fillText(b.name, x + w / 2, y - 15 + wobble)
        ctx.fillStyle = '#9fb4ff'; ctx.font = '6px monospace'
        ctx.fillText(b.sign, x + w / 2, y + wall + 16 + wobble)
    }
}

// #1751: which facade is lit is where you STAND — selection follows the walk,
// so the painted state and the sim state are the same fact (rimDoorAt).
const doorIdxOf = (t) => {
    const k = rimDoorAt(t.tx, t.ty)
    return k ? BUILDINGS.findIndex((b) => b.key === k) : -1
}

const paintRim = (ctx, gs, bob, doorIdx, dim = 0) => {
    // #1756: keep the file's map of the walk — the point's tile is newest;
    // a >1-tile jump is a teleport (wipe, setup) and the file falls in.
    const h0 = walkHist[0]
    if (!h0 || h0.x !== gs.town.tx || h0.y !== gs.town.ty) {
        if (!h0 || Math.abs(h0.x - gs.town.tx) + Math.abs(h0.y - gs.town.ty) > 1) walkHist.length = 0
        walkHist.unshift({ x: gs.town.tx, y: gs.town.ty })
        if (walkHist.length > 40) walkHist.length = 40
    }
    const lit = 1 - dim   // the door-cut beat dims every fire on the street
    const g = ctx.createLinearGradient(0, 0, 0, 130)
    g.addColorStop(0, '#070a24'); g.addColorStop(0.7, '#1c1638'); g.addColorStop(1, '#43263f')
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, 130)
    RIM.stars.forEach((s) => {
        const tw = 0.5 + 0.5 * Math.sin(bob / 20 + s.tw * 9)
        ctx.fillStyle = `rgba(220,228,255,${(0.25 + 0.55 * tw * s.tw).toFixed(2)})`
        ctx.fillRect(s.x, s.y, 1, 1)
    })
    ctx.fillStyle = '#e8ecf5'; ctx.beginPath(); ctx.arc(212, 26, 9, 0, Math.PI * 2); ctx.fill()
    ctx.fillStyle = '#1c1638'; ctx.beginPath(); ctx.arc(216, 23, 8, 0, Math.PI * 2); ctx.fill()
    // #8856 art pass: the Hollow Keep gets depth. Same silhouette, same pixels
    // in state — only three presentation layers: dusk haze rising in the stone
    // (the fill stops at the horizon maroon instead of one flat black), a
    // moon-side sheen clipped to the silhouette from the crescent at (212,26),
    // and mist pooling at its foot behind the hamlet, so the skyline anchor
    // reads as stone at distance instead of a cut-out slab.
    const keepPath = () => {
        ctx.beginPath(); ctx.moveTo(RIM.keep[0][0], RIM.keep[0][1])
        for (const p of RIM.keep) ctx.lineTo(p[0], p[1])
        ctx.closePath()
    }
    keepPath()
    const kg = ctx.createLinearGradient(0, 48, 0, 130)
    kg.addColorStop(0, '#05060f'); kg.addColorStop(1, '#1b142c')
    ctx.fillStyle = kg; ctx.fill()
    ctx.save(); keepPath(); ctx.clip()
    const mg = ctx.createRadialGradient(212, 26, 8, 212, 26, 190)
    mg.addColorStop(0, 'rgba(200,210,255,0.22)'); mg.addColorStop(1, 'rgba(200,210,255,0)')
    ctx.fillStyle = mg; ctx.fillRect(0, 40, W, 92)
    // skylight on the crown: the top of the silhouette catches the open sky,
    // fading out by the crenellations so the towers have mass, not just edge
    const sg = ctx.createLinearGradient(0, 46, 0, 78)
    sg.addColorStop(0, 'rgba(190,200,255,0.14)'); sg.addColorStop(1, 'rgba(190,200,255,0)')
    ctx.fillStyle = sg; ctx.fillRect(0, 46, W, 32)
    ctx.restore()
    const mist = ctx.createLinearGradient(0, 102, 0, 126)
    mist.addColorStop(0, 'rgba(67,38,63,0)'); mist.addColorStop(1, 'rgba(67,38,63,0.5)')
    ctx.fillStyle = mist; ctx.fillRect(0, 102, W, 24)
    const glow = 0.4 + 0.25 * Math.sin(bob / 14)
    ctx.fillStyle = `rgba(125,255,206,${glow.toFixed(2)})`
    ctx.fillRect(89, 54, 3, 4); ctx.fillRect(93, 54, 3, 4)
    // #5670: lit windows in the Hollow Keep — the skyline is inhabited, not a
    // silhouette card. Fixed pixels, placed in the skyline the facades leave
    // open (the gaps between buildings and the towers above their roofs).
    ctx.fillStyle = 'rgba(255,213,79,0.30)'
    ctx.fillRect(58, 104, 1, 2); ctx.fillRect(64, 110, 1, 2)
    ctx.fillRect(120, 96, 1, 2); ctx.fillRect(130, 104, 1, 2)
    ctx.fillRect(186, 104, 1, 2); ctx.fillRect(248, 110, 1, 2)
    // #13541 art pass: the well breathes light upward. THE RIM's sky was the
    // shelf-default night (navy + stars + crescent — the same recipe as every
    // other night cell on the sameness sheet); the column ties the skyline to
    // the one premise the hamlet exists for: a well ten floors deep, ember
    // light rising out of its mouth. Draw-only — bob-driven like the stars,
    // zero sim state, stateHash untouched. Breath-synced to the well's own
    // flame (rimFlame, #1756) so column and mouth read as one system.
    const wfb = rimFlame(RIM_WELL_FLAME, bob)
    const wa = 0.62 + 0.38 * (0.5 + 0.5 * wfb.flare)   // 0.62..1 ember breath
    const cg = ctx.createLinearGradient(0, 40, 0, 126)
    cg.addColorStop(0, 'rgba(255,176,59,0)')
    cg.addColorStop(0.55, `rgba(255,176,59,${(0.10 * wa).toFixed(3)})`)
    cg.addColorStop(1, `rgba(255,176,59,${(0.18 * wa).toFixed(3)})`)
    ctx.fillStyle = cg
    ctx.beginPath()
    ctx.moveTo(124, 126); ctx.lineTo(126, 40); ctx.lineTo(130, 40); ctx.lineTo(132, 126)
    ctx.closePath(); ctx.fill()
    const pg = ctx.createRadialGradient(128, 84, 2, 128, 84, 42)
    pg.addColorStop(0, `rgba(255,176,59,${(0.16 * wa).toFixed(3)})`)
    pg.addColorStop(1, 'rgba(255,176,59,0)')
    ctx.fillStyle = pg; ctx.fillRect(86, 42, 84, 84)
    // three embers climbing out of the mouth, phase-staggered like RIM_FLAMES
    for (let i = 0; i < 3; i++) {
        const rise = (bob / 2 + i * 27) % 78
        const ea = (1 - rise / 78) * 0.5 * wa
        ctx.fillStyle = `rgba(255,196,110,${ea.toFixed(3)})`
        ctx.fillRect(Math.round(128 + Math.sin(bob / 13 + i * 2.1) * 3), 120 - rise, 1, 1)
    }
    // #5670: the cobbled street, baked once — stones, worn paths, puddles
    ctx.drawImage(rimStreet(), 0, 124)
    ctx.fillStyle = '#2e2440'
    RIM.flecks.forEach((f) => ctx.fillRect(f.x, f.y, f.w, 1))
    BUILDINGS.forEach((b, i) => drawFacade(ctx, b, FACADE_X[i], i === doorIdx && !gs.town.b, bob, i))
    // #1751/#1756: lamp pools on the cobbles — two lit patches the walker
    // passes through, and each lamp's flame breathes on its own beat (rimFlame,
    // town.js). Before this the two lamps pulsed off one shared sine in
    // lockstep and the pool under them was a constant decal; now the core
    // flares, the cobbles brighten with it, and a strong flare tips the flame
    // a pixel. Pure in bob: the sim never sees any of it.
    for (const src of RIM_FLAMES) {
        const fl = rimFlame(src, bob)
        ctx.fillStyle = `rgba(255,180,80,${(fl.pool * lit).toFixed(3)})`
        ctx.beginPath(); ctx.ellipse(src.x, 166, 16, 5, 0, 0, Math.PI * 2); ctx.fill()
        ctx.fillStyle = '#3a3f5c'; ctx.fillRect(src.x - 1, 140, 2, 22)
        // #10762 gap 3: the lamp's flame now speaks the dungeon sconces' fire
        // language (dungeon.core.js mat 17) — #e8641e outer, #f5a028 middle,
        // #ffd23e core, opaque like the atlas flame, dimmed only by the
        // door-cut beat. The sconce flickers by stepping two poses on a 300ms
        // clock; the town has no ms clock (bob is frames), so the pose steps
        // on the flare braid's zero-crossings — the same discrete-flicker
        // law, in town time. Pose B leans the tip a pixel, as the sconce's
        // second pose leans its teardrop; the core sits at the base, hottest.
        const pose = fl.flare > 0 ? 0 : 1
        ctx.globalAlpha = Math.min(1, Math.max(0, lit))
        ctx.fillStyle = '#e8641e'
        ctx.fillRect(src.x - 1 + pose, 135 + fl.lift, 2, 2)   // tip, leans on pose B
        ctx.fillRect(src.x - 2, 137 + fl.lift, 4, 3)          // body
        ctx.fillStyle = '#f5a028'
        ctx.fillRect(src.x - 1, 137 + fl.lift, 2, 2)          // middle
        ctx.fillStyle = '#ffd23e'
        ctx.fillRect(src.x - 1, 139 + fl.lift, 2, 1)          // core, at the base
        ctx.globalAlpha = 1
    }
    // hedges (the far-lane blockers) and door steps: the map IS the art — the
    // same tiles sim.js refuses to let you walk through are what you can see.
    ctx.fillStyle = '#1d2c1e'
    for (const t of RIM_STREET.blockedFar) {
        const hx = t * 10 + 1
        ctx.fillRect(hx, 136, 8, 8)
        ctx.fillStyle = '#2c4228'
        ctx.fillRect(hx + 1, 137, 2, 2); ctx.fillRect(hx + 4, 139, 2, 2); ctx.fillRect(hx + 2, 142, 3, 1)
        // #5670: a lit crown tuft and a shadow under the base — the hedge has
        // a top and a ground, not a floating green block
        ctx.fillStyle = '#35502f'; ctx.fillRect(hx + 1, 136, 3, 1)
        ctx.fillStyle = 'rgba(0,0,0,0.28)'; ctx.fillRect(hx, 144, 8, 1)
        ctx.fillStyle = '#1d2c1e'
    }
    ctx.fillStyle = '#3b3350'
    for (const k of Object.keys(RIM_STREET.doors)) {
        const dx = RIM_STREET.doors[k] * 10
        ctx.fillRect(dx + 1, 148, 8, 3)
        ctx.fillStyle = '#4a4160'; ctx.fillRect(dx + 1, 148, 8, 1)
        ctx.fillStyle = 'rgba(0,0,0,0.25)'; ctx.fillRect(dx + 1, 151, 8, 1)
        ctx.fillStyle = '#3b3350'
    }
    // the well-mouth: curb, glow and roof — it blocks the near lane at tiles
    // 12-13 (RIM_STREET.blockedNear), so the art and the walk law agree.
    const wx = 128, wy = 158
    ctx.fillStyle = '#3a3f5c'; ctx.fillRect(wx - 14, wy - 10, 28, 18)
    ctx.fillStyle = '#8a94a6'
    for (let i = 0; i < 7; i++) ctx.fillRect(wx - 14 + i * 4, wy - 10 + (i % 2), 4, 3)
    ctx.fillStyle = '#050408'; ctx.fillRect(wx - 9, wy - 6, 18, 10)
    // #1756: the well's ember breathes too — its own phase, the dimmer of the
    // street's fires, so the mouth never matches either lamp.
    const wf = rimFlame(RIM_WELL_FLAME, bob)
    ctx.fillStyle = `rgba(255,180,60,${((0.32 + 0.16 * wf.flare) * lit).toFixed(2)})`
    ctx.fillRect(wx - 6, wy - 3 + wf.lift, 12, 4)
    ctx.fillStyle = '#6b4519'; ctx.fillRect(wx - 14, wy - 24, 2, 14); ctx.fillRect(wx + 12, wy - 24, 2, 14)
    ctx.fillStyle = '#4a3320'; ctx.fillRect(wx - 16, wy - 26, 32, 3)
    // #5670: rope and bucket — the well is worked, not decorative. The bucket
    // hangs in the mouth backlit by the ember and sways on the night-breath
    // (pure in bob; the sim never sees it). Curb mortar joints and a lit inner
    // rim give the mouth depth.
    const sway = Math.round(Math.sin(bob / 19 + 0.7))
    ctx.fillStyle = '#6b4519'; ctx.fillRect(wx + sway, wy - 23, 1, 19)
    ctx.fillStyle = '#171426'; ctx.fillRect(wx - 2 + sway, wy - 4, 5, 4)
    ctx.fillStyle = '#6b4519'; ctx.fillRect(wx - 2 + sway, wy - 4, 5, 1)
    ctx.fillStyle = '#171426'
    for (let i = 0; i < 6; i++) ctx.fillRect(wx - 11 + i * 4, wy - 9 + (i % 2), 1, 2)
    ctx.fillStyle = '#2e2440'; ctx.fillRect(wx - 9, wy - 6, 18, 1)
    ctx.fillStyle = 'rgba(0,0,0,0.30)'; ctx.fillRect(120, 160, 22, 5)
    // #1756: the townsfolk of New Sorpigal, ours — three seeded wanderers
    // patrol the lanes. Routes, lanes, speed and phase are fixed at town-seed
    // time on mulberry32 (zero rng as you walk); the shell's animation tick
    // drives the stride and the sim never sees any of it, so stateHash is
    // untouched and every campaign pin still stands.
    const folkTick = bob / 14
    for (const f of makeRimFolk(gs.townSeed)) {
        const fp = rimFolkAt(f, folkTick)
        const fxp = fp.x * 10 + 5
        const fyb = fp.lane ? 146 : 168
        const fstride = (Math.floor(folkTick / f.speed) + f.phase) % 2
        // #5670: idle lean — a breath's sway on the body while the feet hold
        // the stride; pure in the animation tick, zero sim state
        const lean = Math.sin(folkTick / 6 + f.id * 2.1) > 0.6 ? 1 : 0
        ctx.fillStyle = 'rgba(0,0,0,0.30)'; ctx.fillRect(fxp - 3, fyb, 7, 2)
        const coat = FOLK_TINTS[f.id % FOLK_TINTS.length]
        ctx.fillStyle = coat
        ctx.fillRect(fxp - 2, fyb - 5 + (fstride ? 0 : -1), 2, 5)
        ctx.fillRect(fxp + 1, fyb - 5 + (fstride ? -1 : 0), 2, 5)
        ctx.fillRect(fxp - 2 + lean, fyb - 12, 5, 8)
        // #5670: coat shading — moon edge on one side, dark seam and hem on
        // the other, so the coat has a body and not a flat block
        ctx.fillStyle = 'rgba(232,201,160,0.14)'; ctx.fillRect(fxp - 2 + lean, fyb - 12, 1, 8)
        ctx.fillStyle = 'rgba(0,0,0,0.30)'
        ctx.fillRect(fxp + 2 + lean, fyb - 12, 1, 8)
        ctx.fillRect(fxp - 2 + lean, fyb - 5, 5, 1)
        ctx.fillStyle = '#e8c9a0'; ctx.fillRect(fxp - 1 + lean, fyb - 15, 3, 3)
        ctx.fillStyle = coat; ctx.fillRect(fxp - 1 + lean, fyb - 16, 3, 1)   // hood / brim
        if (f.id === 0) { ctx.fillStyle = '#8a94a6'; ctx.fillRect(fxp + 4, fyb - 16, 1, 16) }        // the guard's spear
        if (f.id === 2) { ctx.fillStyle = 'rgba(255,180,80,0.45)'; ctx.fillRect(fxp - 4, fyb - 9, 1, 2) }  // the acolyte's censer
    }
    // #1756: the company walks as a file — five 4-px silhouettes on the tiles
    // the point actually stepped (rimTrail over walkHist), tile-parity stride
    // like the walker's own, lane-true rows. Darker than the folk: these are
    // your people at night, not strangers. Presentation only, hash-untouched.
    const lift = Math.round(dim * 3)   // the point strides into the door pixel as the street dims
    for (const [ti, s] of rimTrail(walkHist).entries()) {
        const txp = s.x * 10 + 5
        const tyb = (s.y ? 146 : 168) - lift
        const crowd = s.stacked ? (ti % 2 ? -1 : 1) * (1 + Math.floor(ti / 2)) : 0   // falls in behind the cloak
        ctx.fillStyle = 'rgba(0,0,0,0.28)'; ctx.fillRect(txp - 2 + crowd, tyb, 5, 2)
        ctx.fillStyle = '#171225'
        ctx.fillRect(txp - 2 + crowd, tyb - 4 + (s.stride ? 0 : -1), 2, 4)
        ctx.fillRect(txp + 1 + crowd, tyb - 4 + (s.stride ? -1 : 0), 2, 4)
        ctx.fillRect(txp - 2 + crowd, tyb - 10, 5, 7)
        ctx.fillStyle = '#5e5470'; ctx.fillRect(txp - 1 + crowd, tyb - 12, 3, 2)
    }
    // ---- the walker (#1751): the company's point, tile by tile, facing the
    // way they last walked. Stride is keyed to the tile parity: the legs swap
    // per step, not per frame, so standing still is standing still.
    const px = gs.town.tx * 10 + 5
    const yb = (gs.town.ty ? 146 : 168) - lift
    const stride = (gs.town.tx + gs.town.ty) % 2
    ctx.fillStyle = 'rgba(0,0,0,0.35)'; ctx.fillRect(px - 4, yb, 9, 2)
    ctx.fillStyle = '#2a2136'
    ctx.fillRect(px - 2, yb - 6 + (stride ? 0 : -1), 2, 6)
    ctx.fillRect(px + 1, yb - 6 + (stride ? -1 : 0), 2, 6)
    ctx.fillStyle = '#8f3b2c'; ctx.fillRect(px - 3, yb - 14, 7, 9)
    ctx.fillStyle = '#6e2a1e'; ctx.fillRect(px - 3, yb - 7, 7, 2)
    ctx.fillStyle = '#e8c9a0'; ctx.fillRect(px - 2, yb - 18, 5, 4)
    ctx.fillStyle = '#5a2a20'; ctx.fillRect(px - 2, yb - 19, 5, 2)
    ctx.fillStyle = '#141416'; ctx.fillRect(gs.town.face > 0 ? px + 1 : px - 1, yb - 17, 1, 1)
    ctx.fillStyle = '#0c1024'; ctx.fillRect(0, 176, W, 24)
    // #5368: the strip carries a single line — one surface, never two
    // overlapping. The place name lives in the HUD chip (h.floor); the walk
    // cue lives on the street, the door prompt replaces the cue at a door,
    // and the temple-opening beat keeps its own line after a wipe.
    ctx.font = '7px monospace'; ctx.textAlign = 'center'
    if (gs.wipe) {
        ctx.fillStyle = '#9fb4ff'
        ctx.fillText('THE TEMPLE OPENS ALL NIGHT', 128, 188)
    } else if (doorIdx >= 0 && !gs.town.b) {
        ctx.fillStyle = '#7dffb0'
        ctx.fillText(`AT THE ${BUILDINGS[doorIdx].name} · SPACE ENTERS · F DESCENDS`, 128, 188)
    } else {
        ctx.fillStyle = '#ffd54f'
        ctx.fillText('←→↑↓ WALK · SPACE AT A DOOR · F DESCEND', 128, 188)
    }
    void gs
}

const ROOM_TINT = { T: ['#241608', '#3a2410'], V: ['#0e1a30', '#1c3050'], G: ['#141f14', '#223322'], A: ['#1c0e30', '#301a4c'] }
const CLERK = { T: 'OLD BRANNOCK POLISHES GLASS', V: 'SISTER YANNE COUNTS COINS', G: 'SERGEANT OWL EYES THE SIX', A: 'MAD SIXVIAL WEIGHS POWDER' }

// six candidate papers at the tavern bench: paper, race/class tag, the stat
// line as the chosen alignment composes it, and the honest gate verdict
const paintBench = (ctx, gs) => {
    ctx.textAlign = 'left'
    ctx.fillStyle = '#ffd54f'; ctx.font = 'bold 7px monospace'
    ctx.fillText('THE CREATION BENCH', 8, 26)
    ctx.fillStyle = '#9fb4ff'; ctx.font = '6px monospace'; ctx.textAlign = 'right'
    const way = ALIGNMENTS[ALIGN_ORDER[gs.town.ali]]
    ctx.fillText(`WAY: ${way.name} — ${way.desc}`, 248, 26)
    const slot = gs.party[gs.town.hero]
    ctx.fillStyle = slot.alive ? '#9fb4ff' : '#e05555'
    ctx.textAlign = 'left'; ctx.font = '6px monospace'
    ctx.fillText(slot.alive ? 'THE OPEN SLOT: A FRESH POST, AWAITING ITS PAPER' : 'THE OPEN SLOT: A GRAVE, AWAITING A NAME', 8, 34)
    gs.town.cand.forEach((cbody, i) => {
        const y = 44 + i * 17
        const sel = i === gs.town.ci
        const c = compose(cbody, ALIGN_ORDER[gs.town.ali])
        ctx.fillStyle = sel ? '#ffffff' : cbody.pass ? '#9fb4ff' : '#6b5f7e'
        ctx.font = 'bold 6px monospace'
        ctx.fillText((sel ? '▸' : ' ') + c.name.slice(0, 7), 8, y)
        ctx.fillStyle = sel ? '#ffd54f' : '#5f6aa0'
        ctx.fillText(`${RACES[c.race].abbr}-${CLASSES[c.cls].abbr}`, 50, y)
        ctx.fillStyle = sel ? '#cdd6f0' : '#4a5488'
        ctx.fillText(`hp${c.hp} mp${c.mp} a${c.atk} d${c.def} s${c.spd} af${c.aff}`, 74, y)
        ctx.fillStyle = cbody.pass ? '#57e389' : '#e05555'
        ctx.textAlign = 'right'
        ctx.fillText(cbody.pass ? 'OK' : 'FAIL', 248, y)
        ctx.textAlign = 'left'
        if (sel) {
            ctx.fillStyle = '#6b7699'; ctx.font = '5px monospace'
            const ban = RACES[cbody.race].bans ? ' · race bans ' + RACES[cbody.race].bans.map(b => CLASSES[b].abbr).join('/') : ''
            ctx.fillText(CLASSES[cbody.cls].reqText + ban, 8, y + 6)
            ctx.font = 'bold 6px monospace'
        }
    })
}

const paintInterior = (ctx, gs, bob, bKey) => {
    const b = bKey ?? gs.town.b   // #1756: the leave-beat names the room it came from after b cleared
    const tint = ROOM_TINT[b]
    const g = ctx.createLinearGradient(0, 0, 0, H)
    g.addColorStop(0, tint[0]); g.addColorStop(1, tint[1])
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H)
    ctx.fillStyle = '#00000030'
    for (let y = 0; y < H; y += 6) ctx.fillRect(0, y, W, 1)
    ctx.fillStyle = '#0c1024'; ctx.fillRect(0, 0, W, 16)
    const B = BUILDINGS.find((q) => q.key === b)
    ctx.fillStyle = '#ffd54f'; ctx.font = 'bold 9px monospace'; ctx.textAlign = 'left'
    ctx.fillText(B.name, 8, 11)
    ctx.fillStyle = '#9fb4ff'; ctx.font = '6px monospace'; ctx.textAlign = 'right'
    ctx.fillText(B.sign, 248, 11)
    ctx.fillStyle = '#4a3320'; ctx.fillRect(0, 150, W, 8)
    ctx.fillStyle = '#6b4519'; ctx.fillRect(0, 150, W, 2)
    ctx.fillStyle = '#cdd6f0'; ctx.font = '6px monospace'; ctx.textAlign = 'center'
    ctx.fillText(CLERK[b], 128, 146 + Math.sin(bob / 12) * 0.8)
    ctx.textAlign = 'left'
    ctx.fillStyle = '#cdd6f0'; ctx.font = 'bold 7px monospace'
    ctx.fillText('THE COMPANY', 8, 26)
    gs.party.forEach((h, i) => {
        const y = 32 + i * 19
        const sel = i === gs.town.hero
        ctx.fillStyle = sel ? '#ffffff' : h.alive ? '#9fb4ff' : '#e05555'
        ctx.fillText((sel ? '▸ ' : '  ') + h.name.slice(0, 7), 8, y)
        ctx.fillStyle = h.alive ? '#ffd54f' : '#6b4050'
        ctx.font = '5px monospace'
        ctx.fillText(`${RACES[h.race].abbr}-${CLASSES[h.cls].abbr}·${ALIGNMENTS[h.ali].abbr}${Object.keys(CLASSES[h.cls].spells).length ? '*' : ''}`, 8, y + 6)
        ctx.font = 'bold 7px monospace'
        ctx.fillStyle = '#333'; ctx.fillRect(52, y - 5, 34, 3)
        ctx.fillStyle = h.alive ? '#e5484d' : '#4a2020'
        ctx.fillRect(52, y - 5, 34 * Math.max(0, h.hp / h.maxHp), 3)
        ctx.fillStyle = '#224'; ctx.fillRect(52, y - 1, 34, 3)
        ctx.fillStyle = '#4f9dff'; ctx.fillRect(52, y - 1, 34 * (h.mp / h.maxMp), 3)
        ctx.fillStyle = h.alive ? '#ffd54f' : '#e05555'
        ctx.fillText(h.alive ? `L${h.lvl} ${h.gold}g` : 'FALLEN', 90, y)
        ctx.fillStyle = h.fresh ? '#57e389' : '#4a5488'; ctx.font = '5px monospace'
        ctx.fillText(h.alive ? (h.fresh ? 'POSTED — bench open' : '') : '', 90, y + 6)
        ctx.font = 'bold 7px monospace'
    })
    if (gs.town.b === 'T' && gs.town.cand) {
        paintBench(ctx, gs)
        // #1351: the footer sits at 176..200 (the rim's convention) — the old
        // H-24 band is the party strip's, which overpainted these lines
        ctx.fillStyle = '#0c1024'; ctx.fillRect(0, 176, W, 24)
        ctx.fillStyle = '#ffd54f'; ctx.font = '7px monospace'; ctx.textAlign = 'center'
        ctx.fillText(`PURSE ${purse(gs)}g · ACCEPT ${createPriceFor()}g`, 128, 184)
        ctx.fillStyle = '#9fb4ff'
        ctx.fillText('↑↓ PAPER · ←→ WAY · R REROLL · SPACE ACCEPT · L LEAVE', 128, 194)
        return
    }
    ctx.textAlign = 'right'
    ctx.fillStyle = '#cdd6f0'; ctx.font = 'bold 7px monospace'
    ctx.fillText('SERVICES', 248, 26)
    SERVICES[b].forEach((svc, i) => {
        const y = 32 + i * 14
        const sel = i === gs.town.svc
        const price = servicePrice(gs, svc)
        const ok = canBuy(gs) && gs.town.svc === i
        ctx.fillStyle = sel ? '#ffffff' : '#9fb4ff'
        ctx.textAlign = 'right'
        ctx.fillText((sel ? '◂ ' : '') + svc.label, 214, y)
        ctx.fillStyle = sel ? (ok ? '#57e389' : '#e05555') : '#ffd54f'
        ctx.fillText(svc.id === 'create' && ok ? 'OPEN' : `${price}g`, 248, y)
        if (sel) {
            ctx.fillStyle = '#9fb4ff'; ctx.font = '6px monospace'; ctx.textAlign = 'right'
            ctx.fillText(svc.desc, 248, y + 8)
            ctx.font = 'bold 7px monospace'
        }
    })
    ctx.fillStyle = '#0c1024'; ctx.fillRect(0, 176, W, 24)
    ctx.fillStyle = '#ffd54f'; ctx.font = '7px monospace'; ctx.textAlign = 'center'
    ctx.fillText(`PURSE ${purse(gs)}g · POTIONS ${gs.potions}`, 128, 184)
    ctx.fillStyle = '#9fb4ff'
    ctx.fillText('↑↓ HERO · ←→ SERVICE · SPACE BUY · L LEAVE', 128, 194)
    void b
}

const TenDeepGame = () => {
    const rootRef = useRef(null)
    const stageRef = useRef(null)
    const mapRef = useRef(null)
    const [screen, setScreen] = useState('attract')
    const [paused, setPaused] = useState(false)
    const [end, setEnd] = useState(null)
    // #1275 — the mode-aware B button (padB in sim.js is the law; this is
    // its live echo). A ref guards the comparison so the 100ms HUD sync only
    // re-renders React when the verb actually changes.
    const [bAct, setBAct] = useState(null)
    const bActRef = useRef(null)
    // #11092 — the A face's live verb (padA in sim.js is the law). The store
    // dedupes shallow-equal writes, so only a real mode change fires an event.
    const aVerbRef = useRef(null)
    // Leaving the game hands the A chip back to the registry label (GrindCity
    // precedent): a stale verb must not follow the player to the next title.
    useEffect(() => () => clearPadVerbs(), [])
    const screenRef = useRef('attract')
    const [watching, setWatching] = useState(false) // #1637 WATCH: the solver runs the ten deeps
    const watchingRef = useRef(false)
    const pausedRef = useRef(false)
    const overAtRef = useRef(0)
    const setMode = useCallback((m) => { screenRef.current = m; setScreen(m) }, [])
    const hudRef = useRef({})
    const setHud = (k) => (el) => { hudRef.current[k] = el }

    useEffect(() => {
        const wrap = stageRef.current
        if (!wrap) return undefined
        // holder div: in-flow, letterboxed exactly like the old bare canvas;
        // the GL view sits absolute underneath, the 2D HUD layer relative on
        // top (paint order: positioned-with-z-index beats static).
        const holder = document.createElement('div')
        holder.style.position = 'relative'
        holder.className = 'block'
        wrap.appendChild(holder)
        const glCanvas = document.createElement('canvas')
        glCanvas.dataset.deepGl = '1'
        glCanvas.className = 'absolute inset-0 w-full h-full'
        glCanvas.style.touchAction = 'none'
        glCanvas.style.display = 'none'
        glCanvas.width = W * 2; glCanvas.height = H * 2   // sane readback size until R.resize() lands
        holder.appendChild(glCanvas)
        const canvas = document.createElement('canvas')
        canvas.dataset.deepView = '1'
        canvas.width = W; canvas.height = H
        canvas.className = 'block relative w-full h-full'
        canvas.style.imageRendering = 'pixelated'
        canvas.style.touchAction = 'none'
        canvas.style.zIndex = '1'
        holder.appendChild(canvas)
        const ctx = canvas.getContext('2d')
        ctx.imageSmoothingEnabled = false

        // --- the shared dungeon renderer (#1129), loaded on demand ----------
        // The sim never learns rendering exists: R only ever receives poses
        // the sim already took. No WebGL2 (or loader failure) leaves R null
        // and the wireframe paintMap below paints exactly as before.
        let R = null
        let glSync = null          // last pose pushed to R { x, y, dir, floor }
        let glDoors = ''           // #11050 — last lock-set signature pushed to R
        let glPlates = ''          // #11051 — last sprung-plate signature pushed to R
        let disposed = false
        loadDungeonRenderer().then((DR) => {
            if (disposed || !DR) return
            R = DR.create(glCanvas, { dpr: Math.min(window.devicePixelRatio || 1, 2) })
            // sizing happens in syncGl the first time the view is actually
            // visible — a hidden canvas measures zero
        })

        const YAW = (dir) => (dir - 1) * Math.PI / 2
        const glMaze = (map) => {
            const cells = map.grid.slice()
            if (map.stairs) cells[map.stairs.y * SIZE + map.stairs.x] = 5    // real steps down
            for (const sp of map.springs) {                                    // a spring reads as water
                const t = sp.y * SIZE + sp.x
                if (cells[t] === 0) cells[t] = 3
            }
            // #11050 — locked doors ride as renderer cell 6 with a live
            // doorOpen array (0 = bolted, 1 = turned): dungeon.core.js draws
            // the frame and the sliding oak panels, and its blocked() reads
            // the same array. The sim's grid is never mutated — the wrap in
            // sim.js (bindDoors) is the single source of door truth.
            const doorOpen = new Float32Array(SIZE * SIZE)
            for (const d of map.doorCells) {
                const t = d.y * SIZE + d.x
                cells[t] = 6
                doorOpen[t] = gs.doorsLocked.has(t) ? 0 : 1
            }
            // #11051 — the corridor's memory: tiles the column has SPRUNG ride
            // as a scarred flag (dungeon.core.js MAT.SCAR). View-only: the sim's
            // armed set is untouched, a sprung plate is quiet floor. The keys
            // are "floor,x,y" (sprungPlates, declared below in this effect —
            // glMaze only runs from the frame loop), so only this floor's
            // plates ink and a descend starts clean.
            const scarred = new Uint8Array(SIZE * SIZE)
            for (const k of sprungPlates) {
                const [f, x, y] = k.split(',').map(Number)
                if (f === gs.floor) scarred[y * SIZE + x] = 1
            }
            return { w: SIZE, h: SIZE, cells, doorOpen, scarred }
        }
        // #2321 MODERN combat: GL keeps drawing THROUGH the fight — the ambush
        // happens in the corridor you were already walking, not on a separate screen.
        const glOn = () => !!R && (screenRef.current === 'play' || screenRef.current === 'attract') && (gs.mode === 'map' || gs.mode === 'combat') && !!gs.map
        let glWasOn = false
        let lastBeacons = 0
        const syncGl = () => {
            if (!R) return
            const on = glOn()
            // become visible BEFORE measuring: a hidden canvas has no clientWidth
            glCanvas.style.display = on ? 'block' : 'none'
            if (on && !glWasOn) R.resize()
            glWasOn = on
            R.drawing = on
            if (!on) { glSync = null; glDoors = ''; glPlates = ''; return }
            // #11050 — door state is pose-independent: turning a lock never
            // moves the column, so a pose-only check would never re-push the
            // maze and the panels would stay bolted on screen. Compare the
            // lock set too; a door change alone never snaps — the eye stays,
            // the panels slide on the renderer's next frame.
            const doorsSig = [...gs.doorsLocked].sort((a, b) => a - b).join(',')
            // #11051 — same law as doors: a plate springs where the column
            // stands, so the pose CAN move in the same beat, but a plate that
            // springs under the rear hero (or is cleared by a reset) must
            // still re-push even when nothing else did. Signature, not pose.
            const platesSig = [...sprungPlates].sort().join(';')
            const poseSame = glSync && glSync.floor === gs.floor && glSync.x === gs.x && glSync.y === gs.y && glSync.dir === gs.dir
            if (poseSame && glDoors === doorsSig && glPlates === platesSig) return
            // pose mismatch with no act() animation registered (run start,
            // descend, wipe, dev setup): snap — the renderer never guesses.
            R.setMaze(glMaze(gs.map))
            if (!poseSame) {
                R.snapTo(gs.x + 0.5, gs.y + 0.5, 0, YAW(gs.dir))
                glSync = { x: gs.x, y: gs.y, dir: gs.dir, floor: gs.floor }
            }
            glDoors = doorsSig
            glPlates = platesSig
        }
        const glideGl = () => {
            // act() moved/turned the party; the eye glides to the truth. A
            // floor change snaps — you do not glide between deeps.
            if (!R || !glOn()) return
            if (!glSync || glSync.floor !== gs.floor) { syncGl(); return }
            if (glSync.x === gs.x && glSync.y === gs.y && glSync.dir === gs.dir) return
            R.animateTo(gs.x + 0.5, gs.y + 0.5, 0, YAW(gs.dir), gs.dir !== glSync.dir ? 190 : 250)
            glSync = { x: gs.x, y: gs.y, dir: gs.dir, floor: gs.floor }
        }
        const glFrame = (dt) => {
            if (!R) return
            syncGl()
            if (!glOn()) return
            // #9919: the attract frame rides on the demo's own light — lift the
            // torch's reach so the title sits over LIT stone, not murk. Play
            // keeps the shipped pool (boost 1); the dark stays the dark.
            R.torchBoost = screenRef.current === 'attract' ? 1.6 : 1
            if (gs.map.throne) {
                const d = Math.hypot(gs.map.throne.x + 0.5 - gs.x, gs.map.throne.y + 0.5 - gs.y)
                if (d < 7) R.light(gs.map.throne.x + 0.5, gs.map.throne.y + 0.5, 0, 1.0, 0.16, 0.10, 5.0, 90)
            }
            // #1275: springs get a faint cyan beacon (the throne-crimson
            // pattern) — the water shimmer tells at arm's length, the torch
            // falls off before it does, and the one healing light in the deep
            // should be findable from the next hall over. A DRUNK spring is
            // spent: gs.springs, not gs.map.springs, owns the beacon list.
            let bc = gs.map.throne && Math.hypot(gs.map.throne.x + 0.5 - gs.x, gs.map.throne.y + 0.5 - gs.y) < 7 ? 1 : 0
            for (const t of gs.springs) {
                const sx = t % SIZE, sy = (t - sx) / SIZE
                const d = Math.hypot(sx + 0.5 - gs.x, sy + 0.5 - gs.y)
                if (d < 6) { R.light(sx + 0.5, sy + 0.5, 0, 0.22, 0.62, 0.72, 3.5, 90); bc++ }
            }
            // #11050 — the key gets a faint brass glint: a small warm light on
            // the tile where it lies, findable from the next hall over (the
            // spring pattern, but dimmer — one key, one door). Pocketed, the
            // glint is gone: gs.keys, the FLOOR set, owns the list.
            for (const t of gs.keys) {
                const kx = t % SIZE, ky = (t - kx) / SIZE
                const d = Math.hypot(kx + 0.5 - gs.x, ky + 0.5 - gs.y)
                if (d < 6) { R.light(kx + 0.5, ky + 0.5, 0, 0.62, 0.46, 0.12, 2.0, 90); bc++ }
            }
            // #12866 — the piles glitter the same way, a shade warmer and
            // dimmer per pile: coin-light on the tile where they lie, findable
            // from the next hall over. Pocketed, the glitter is gone: gs.piles,
            // the FLOOR set, owns the list (the key pattern, multiplied).
            for (const t of gs.piles) {
                const px = t % SIZE, py = (t - px) / SIZE
                const d = Math.hypot(px + 0.5 - gs.x, py + 0.5 - gs.y)
                if (d < 6) { R.light(px + 0.5, py + 0.5, 0, 0.70, 0.52, 0.14, 1.6, 80); bc++ }
            }
            lastBeacons = bc
            // roaming monsters: every ambush the party can honestly see (LOS +
            // forward + torch range) stands as a billboard on its tile. Bigger
            // packs read bigger; the shared atlas carries the silhouettes. The
            // sim never learns this happens — sightedMobs reads only poses the
            // sim already took, so stateHash and every proof ride unchanged.
            mobAnim += dt
            const mobs = sightedMobs(gs)
            // #2321 — the moment a pack (or its drift) enters the cone, the
            // dark says so: one low dry sting per newly-sighted pack, keyed by
            // floor + spawn key so a pack that sways in and out of the edge
            // can't machine-gun it, and a new floor starts a fresh ledger.
            // Presentation-only — the sim is never told.
            if (gs.floor !== sightFloor) { sightFloor = gs.floor; sightKeys.clear() }
            let freshSights = 0
            for (const m of mobs) {
                const sk = gs.floor + ':' + m.key
                if (!sightKeys.has(sk)) { sightKeys.add(sk); freshSights++ }
            }
            if (freshSights) audioController.playSweep(150, 85, 0.28, 'triangle', 0.05)
            // #10762 — wall sconces: an iron bracket with a live flame on
            // corridor-facing walls near the party, recomputed when the party
            // changes tile. The glow is capped below the torch's slot floor,
            // so a fixture lights the dark without ever evicting the torch.
            sconceAnim += dt * 1000
            const sconceTile = gs.floor + ':' + Math.floor(gs.x) + ',' + Math.floor(gs.y)
            if (sconceTile !== sconceKey && gs.map) {
                sconceKey = sconceTile
                sconces.length = 0
                const px = Math.floor(gs.x), py = Math.floor(gs.y)
                for (let dy = -6; dy <= 6 && sconces.length < 6; dy++) {
                    for (let dx = -6; dx <= 6 && sconces.length < 6; dx++) {
                        const wx = px + dx, wy = py + dy
                        if (!gs.map.wall(wx, wy)) continue
                        let nx = 0, ny = 0
                        if (!gs.map.wall(wx, wy - 1)) ny = -1
                        else if (!gs.map.wall(wx, wy + 1)) ny = 1
                        else if (!gs.map.wall(wx - 1, wy)) nx = -1
                        else if (!gs.map.wall(wx + 1, wy)) nx = 1
                        else continue
                        sconces.push({ x: wx + 0.5 + nx * 0.56, y: wy + 0.5 + ny * 0.56 })
                    }
                }
            }
            for (const c of sconces) R.light(c.x, c.y, 0.25, 1.0, 0.55, 0.18, 2.6, 90, 0.55)
            const sprList = mobs.map((m, i) => {
                // #2321 — each species keeps its own proportions (a slinking
                // adder, a towering Hollow King); the pack-count growth rides
                // on top of the shape's base size, exactly as before.
                const grow = Math.min(m.count - 1, 3) * 0.07
                const sz = m.size || { w: 0.62, h: 0.62 }
                return { x: m.x + 0.5, y: m.y + 0.5, z: 0, fz: sz.fz || 0, mat: m.mat, w: sz.w + grow, h: sz.h + grow, anim: mobAnim + i * 140 }
            })
            for (let i = 0; i < sconces.length; i++) {
                sprList.push({ x: sconces[i].x, y: sconces[i].y, z: 0, fz: 0.98, mat: 17, w: 0.4, h: 0.4, anim: sconceAnim + i * 170 })
            }
            R.setSprites(sprList)
            R.frame(dt)
        }

        let gs = makeRun()
        // #1473: the run's STARTING seed — st.townSeed advances as candidate
        // heroes are dealt, so reports must carry this, not the live value.
        let runSeed = gs.townSeed
        let raf = 0, last = 0, acc = 0, demoAcc = 0, watchAcc = 0, bob = 0
        let toast = 0, toastMsg = ''
        let barkId = -1   // #1756: which wanderer last spoke, so a bark fires once per meeting
        // #2321: packs already heard entering the cone this floor (spawn keys).
        let sightFloor = -1
        const sightKeys = new Set()
        // #10762: wall sconces — the bracket list is recomputed when the
        // party changes tile; sconceAnim drives the flame's frame flicker.
        let sconceKey = '', sconceAnim = 0
        const sconces = []
        // #1756: the door-cut beat ({ kind, f }, paint frames) and the night
        // ambience scheduler (wind period tick + gust-edge memory). Both live
        // only in the shell — the sim switched truth the instant it was told.
        let cut = null
        let ambTick = 0
        let windWas = 0
        const evLog = []
        let shake = 0, flashHit = 0
        // roaming-monster billboards sway on a presentation-only clock (the
        // atlas's two-frame idle flip) — never mixed into stateHash
        let mobAnim = 0
        // #1351: a wall bump gets a short darken beat — "wall", not "stuck"
        let bumpFade = 0
        // presentation-only combat feedback (never in gs/stateHash): a bolt on a
        // cast, sparkles on a heal, a dissolve + XP floater on a kill.
        const fxList = []
        // #11034 — plates the column has SPRUNG on this floor visit, keyed
        // "floor,x,y". Presentation-only (the sim keeps its own armed set);
        // the automap inks a cell only after its plate has fired, so the map
        // never spoils a plate before the boot lands on it. Cleared on descend
        // and on a fresh run.
        const sprungPlates = new Set()
        // combat staging (presentation-only, never in stateHash): the ambush
        // group slides in from the right — 300 ms per mob + 70 ms stagger,
        // ease-out — and under the crown the banner pulses while the field
        // dims with it. combatT0 is performance.now() at the fight's start;
        // the sim knows nothing of it.
        const SLIDE_MS = 300, SLIDE_STAGGER = 70
        let combatT0 = 0
        const slideX = (i, sx, size) => {
            if (!combatT0) return sx
            const age = performance.now() - combatT0 - i * SLIDE_STAGGER
            if (age >= SLIDE_MS) return sx
            const p = Math.max(0, age / SLIDE_MS)
            const e = 1 - (1 - p) * (1 - p)
            const x0 = W + size / 2
            return x0 + (sx - x0) * e
        }
        const slideRemain = (n) => {
            if (!combatT0) return 0
            return Math.max(0, SLIDE_MS + n * SLIDE_STAGGER - (performance.now() - combatT0))
        }
        // the walk breathes: fwd/back glide the projection ~130ms (presentation
        // only — the sim steps instantly and the endpoints render exactly the
        // snapped frame). off>0 = a step was taken toward the view's old pose.
        const EASE_MS = 130
        let ease = { from: 0, t0: 0 }
        const easeOff = () => {
            if (!ease.from) return 0
            const p = (performance.now() - ease.t0) / EASE_MS
            if (p >= 1) { ease.from = 0; return 0 }
            return ease.from * (1 - p * p * (3 - 2 * p))
        }

        const say = (m) => { toastMsg = m; toast = 150 }

        const handleEvents = (evts) => {
            for (const e of evts) evLog.push({ ...e, tick: gs.tick })
            if (evLog.length > 260) evLog.splice(0, evLog.length - 260)
            for (const e of evts) {
                if (e.type === 'ambush') { combatT0 = performance.now(); audioController.playSweep(180, 60, 0.5, 'sawtooth', 0.09); say(e.boss ? 'THE HOLLOW KING RISES!' : `AMBUSH: ${e.group.join(', ')}`) }
                else if (e.type === 'hit') { audioController.playNoise(0.12, 0.07); shake = 4; flashHit = 0.25 }
                else if (e.type === 'slay') {
                    audioController.playSweep(420, 90, 0.22, 'square', 0.06); say(`${e.name} SLAIN`)
                    const s = mobSlot(e.mob); if (s) fxList.push({ kind: 'slay', t0: performance.now(), x: s.sx, y: 140 - s.size * 0.5, size: s.size, art: s.art, tint: s.tint, xp: e.xp })
                }
                else if (e.type === 'fire' || e.type === 'spell') {
                    audioController.playSweep(e.spell === 'firestorm' ? 900 : 700, 180, e.spell === 'firestorm' ? 0.32 : 0.18, 'sawtooth', 0.05)
                    if (e.type === 'spell' && e.mob != null) { const s = mobSlot(e.mob); if (s) fxList.push({ kind: 'bolt', t0: performance.now(), from: [CX, 188], to: [s.sx, 140 - s.size * 0.5], hot: e.spell === 'firestorm', jit: boltJit(e.spell, e.mob) }) }
                }
                else if (e.type === 'guard') { audioController.playTone(140, 0.14, 'square', 0.06); say('SHIELDS HELD — WHAT LANDS, LANDS HALF') }
                else if (e.type === 'ward') { audioController.playSweep(500, 1400, 0.4, 'sine', 0.05); say('WARD — THE DARK BLINKS') }
                else if (e.type === 'prayer') { audioController.playSweep(260, 780, 0.5, 'sine', 0.06); say(e.got > 0 ? 'A PRAYER, SHARED AND ANSWERED' : 'HEAVEN IS SILENT — NO ONE WAS HURT'); if (e.got > 0) fxList.push({ kind: 'spark', t0: performance.now(), wide: true }) }
                else if (e.type === 'spellDry') { audioController.playTone(120, 0.08, 'triangle', 0.05); say('NO ONE BLEEDS — THE LETTER GOES TO WASTE') }
                else if (e.type === 'subdue') { audioController.playSweep(360, 120, 0.3, 'triangle', 0.06); say(`${e.name} KNEELS`) }
                else if (e.type === 'noLetter') { audioController.playTone(85, 0.1, 'square', 0.05); say(`${(SPELLS[e.spell] || { name: e.spell }).name} — NOT IN ANY OPEN SPELLBOOK`) }
                else if (e.type === 'heal' || e.type === 'potion') {
                    audioController.playSweep(320, 880, 0.24, 'sine', 0.06)
                    if (e.type === 'heal' && e.on) { const idx = gs.party.findIndex(h => h.name === e.on); if (idx >= 0) fxList.push({ kind: 'spark', t0: performance.now(), x: idx * 42 + 23 }) }
                }
                else if (e.type === 'levelup') { audioController.playSweep(400, 1200, 0.5, 'square', 0.07); say(`${e.who} — LEVEL ${e.lvl}!`) }
                else if (e.type === 'fall') { audioController.playSweep(300, 60, 0.7, 'sawtooth', 0.09); say(`${e.who} HAS FALLEN`) }
                else if (e.type === 'victory') { audioController.playSweep(500, 1600, 0.7, 'square', 0.08); say(e.boss ? '' : 'BATTLE WON') }
                else if (e.type === 'pickup') { audioController.playTone(880, 0.09, 'square', 0.05); say('A POTION!') }
                else if (e.type === 'spring') { audioController.playSweep(240, 640, 0.4, 'sine', 0.06); say('THE SPRING RESTORES YOUR POWER') }
                // #12893 — the spring's refusals were silent: a full-MP party pressing
                // USE on a visible spring (springFull), the step onto one (seeSpring),
                // and USE on bare floor (nothing) all read as a dead button, while every
                // other refusal in the deeps has a voice (doorLocked, broke, noBreathers).
                // These three answer now. seeSpring fires on EVERY step onto a spring
                // (the tile persists until drunk), so it stays a whisper — a toast there
                // would be noise; the whisper is the honest "still water here".
                else if (e.type === 'springFull') { audioController.playTone(95, 0.09, 'triangle', 0.05); say('THE SPRING KEEPS ITS CHARGE — THE THIRSTY COME FIRST') }
                else if (e.type === 'seeSpring') { audioController.playTone(330, 0.03, 'sine', 0.016) }
                else if (e.type === 'nothing') { audioController.playTone(72, 0.05, 'triangle', 0.04) }
                // #11034 — the plate fires under the rear of the column: a dry
                // snap, a shake, and the tile is inked on the automap from here
                // on (hidden until sprung — the ink is earned, never given).
                else if (e.type === 'trap') { audioController.playNoise(0.16, 0.08); shake = 6; say(`PLATE — ${e.who} TAKES ${e.dmg}`); sprungPlates.add(`${gs.floor},${e.x},${e.y}`) }
                // #11050 — the key rings out of the dark; the lock turns with a
                // clunk of falling bolts; a locked door answers with a knock.
                else if (e.type === 'key') { audioController.playSweep(660, 1320, 0.25, 'triangle', 0.06); say('A KEY — BRASS, COLD, AND YOURS') }
                // #12866 — the pile coins on the step: a bright two-note chime
                // over a coin rattle, and the company's own word for it.
                else if (e.type === 'gold') { audioController.playSweep(660, 990, 0.16, 'triangle', 0.05); audioController.playNoise(0.07, 0.04); say(`GOLD — ${e.amount} COINS IN ${e.who || 'THE PURSE'}. THE DEEP PAYS AT LAST`) }
                else if (e.type === 'doorOpen') { audioController.playNoise(0.09, 0.06); audioController.playSweep(160, 90, 0.3, 'square', 0.07); say('THE LOCK TURNS — THE DOOR STANDS OPEN') }
                else if (e.type === 'doorLocked') { audioController.playTone(80, 0.09, 'square', 0.06); shake = 3; say('LOCKED — THE KEY IS SOMEWHERE IN THESE DEEPES') }
                else if (e.type === 'descend') { audioController.playSweep(600, 120, 0.6, 'triangle', 0.08); sprungPlates.clear() }
                else if (e.type === 'bump') { audioController.playTone(90, 0.05, 'square', 0.05); shake = 3; bumpFade = 12 }
                else if (e.type === 'fled') audioController.playSweep(500, 150, 0.3, 'square', 0.06)
                else if (e.type === 'noback') say('THERE IS NO FLIGHT FROM THE KING')
                else if (e.type === 'empty') audioController.playTone(70, 0.06, 'triangle', 0.05)
                else if (e.type === 'wipe') { audioController.playSweep(220, 55, 0.9, 'sawtooth', 0.1); say('THE BODIES RETURN TO THE RIM — HALF THE PURSE BUYS PASSAGE') }
                else if (e.type === 'townEnter') { audioController.playTone(180, 0.08, 'triangle', 0.05); say(`${e.name} — DOORS OPEN`); cut = { kind: 'in', f: -1 } }
                else if (e.type === 'townStreet') cut = { kind: 'out', f: -1, b: e.b }   // #1756: and back out through the black frame
                else if (e.type === 'townBuy') audioController.playTone(1245, 0.05, 'square', 0.04)
                else if (e.type === 'hire') { audioController.playSweep(300, 900, 0.4, 'square', 0.06); say(`WELCOME, ${e.who} THE ${e.cls} — THE POST IS FILLED`) }
                else if (e.type === 'townOpenBench') { audioController.playTone(220, 0.1, 'triangle', 0.05); say('THE BENCH OPENS — SIX PAPERS, ONE COMPANY') }
                else if (e.type === 'townRoll') { audioController.playNoise(0.15, 0.05); say('OLD BRANNOCK SHUFFLES FRESH PAPERS') }
                else if (e.type === 'shift') { audioController.playTone(330, 0.06, 'square', 0.04); say(`THE WAY OF ${e.ali}`) }
                else if (e.type === 'create') { audioController.playSweep(320, 1200, 0.55, 'square', 0.07); say(`${e.who} THE ${e.cls} (${e.race}, ${e.ali}) JOINS THE COMPANY`) }
                else if (e.type === 'mourn') { audioController.playSweep(200, 800, 0.6, 'sine', 0.08); say(`${e.who} RETURNS FROM THE DARK AT 1 HP`) }
                else if (e.type === 'restore') { audioController.playSweep(300, 1100, 0.5, 'sine', 0.08); say(`${e.who} — LIFE AND LIMB RESTORED`) }
                else if (e.type === 'buyPotion') { audioController.playTone(880, 0.09, 'square', 0.05); say('A FRESH VIAL FOR THE SATCHEL') }
                else if (e.type === 'broke') { audioController.playTone(80, 0.12, 'triangle', 0.06); say('THE PURSE REFUSES') }
                else if (e.type === 'townNo') audioController.playTone(90, 0.05, 'square', 0.04)
                // #1751: footsteps are barely-there (a boot on cobbles, not a
                // drumline); the hedge/well refusal gets a duller knock.
                else if (e.type === 'walk') {
                    // #1756: the file follows the tiles the SIM reported stepping
                    // on — recorded at event time, so harness commands that move
                    // the point faster than a paint frame still lay the track.
                    walkHist.unshift({ x: e.x, y: e.y })
                    if (walkHist.length > 40) walkHist.length = 40
                    audioController.playTone(120 + (e.x * 7) % 40, 0.025, 'triangle', 0.025)
                }
                else if (e.type === 'walkBlocked') audioController.playTone(74, 0.045, 'triangle', 0.045)
                else if (e.type === 'noBreathers') { audioController.playTone(70, 0.14, 'sawtooth', 0.06); say('NO BREATHING HERO WALKS YOU DOWN') }
            }
        }

        const finish = (win) => {
            setEnd({ win, tick: gs.tick })
            overAtRef.current = performance.now()
            setMode('over')
        }

        const act = (cmd) => {
            if (gs.end) return
            const bx = gs.x, by = gs.y, bd = gs.dir, bm = gs.mode
            step(gs, cmd)
            if (bm === 'map' && gs.mode === 'map' && gs.dir === bd && (gs.x !== bx || gs.y !== by)) {
                ease = { from: (gs.x - bx) === DX[bd] && (gs.y - by) === DY[bd] ? 1 : -1, t0: performance.now() }
            }
            if (bm === 'map' && gs.mode === 'map' && (gs.x !== bx || gs.y !== by || gs.dir !== bd)) glideGl()
            handleEvents(gs.events.splice(0))
            // the attract demo may win or die — that is theatre, not a game over;
            // only the PLAYER's run ends the screen
            if (gs.end && screenRef.current === 'play') finish(gs.end === 'win')
        }

        const tickDemo = () => {
            if (gs.end || (gs.mode === 'town' && !gs.party.some(h => h.alive))) { gs = makeRun(); return }
            act(nextAction(gs))
        }

        const doFrameSim = () => {
            // #1351: the toast decays per SIM frame (60 Hz), not per 100 ms HUD
            // sync — 150 frames is 2.5 s of screen time, not 15 s
            if (toast > 0) toast--
            // #1756: the night has a voice on THE RIM — wind gusts over the lip
            // on a fixed breath, and standing within a tile of the well curb you
            // hear it hum. Synth-only on the ambience bus; attract stays quiet
            // (#365); the sim never hears any of it.
            if (screenRef.current === 'play' && gs.mode === 'town') {
                ambTick++
                const w = rimWind(ambTick)
                if (w > 0.02 && windWas <= 0.02) audioController.ambSweep(64 + 26 * w, 150 + 70 * w, 0.5, 'triangle', 0.022 + 0.02 * w)
                windWas = w
                if (rimWellNear(gs.town.tx, gs.town.ty) && ambTick % 40 === 0) audioController.ambTone(52, 0.55, 'sine', 0.026)
            }
            if (screenRef.current === 'attract') {
                demoAcc += SIM_MS
                if (demoAcc >= DEMO_MS) { demoAcc = 0; tickDemo() }
            } else if (screenRef.current === 'play' && watchingRef.current && !gs.end) {
                // #1637 WATCH: the solver's own commands at attract pace, from HERE —
                // tendeepcheck grades this same policy cold and at slack.
                watchAcc += SIM_MS
                if (watchAcc >= DEMO_MS) { watchAcc = 0; act(nextAction(gs)) }
            }
        }

        // ---------------------------------------------------------------- paint ----
        const ahead = (i) => ({ x: gs.x + DX[gs.dir] * i, y: gs.y + DY[gs.dir] * i })
        const ringE = (d) => ring(Math.max(d + easeOff(), 0.62))

        const quad = (x0, y0, x1, y1, x2, y2, x3, y3, col) => {
            ctx.fillStyle = col
            ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.lineTo(x2, y2); ctx.lineTo(x3, y3); ctx.closePath(); ctx.fill()
        }

        const paintMap = () => {
            if (!gs.map) { ctx.fillStyle = '#05060d'; ctx.fillRect(0, 0, W, 200); return }   // ended at the RIM: no corridor left to show
            ctx.fillStyle = '#05060d'; ctx.fillRect(0, 0, W, 200)
            for (let i = DEPTH; i >= 1; i--) {
                const o = ringE(i - 1 === 0 ? 0.62 : i - 1)
                const n = ringE(i)
                const lit = (DEPTH - i + 1) / DEPTH
                const cell = ahead(i)
                const solid = gs.map.wall(cell.x, cell.y)
                // ceiling + floor strips of this cell
                quad(o.l, 0, o.r, 0, n.r, n.t, n.l, n.t, lerpShade('#02030a', '#151a38', lit * 0.5))
                quad(o.l, 200, o.r, 200, n.r, n.b, n.l, n.b, dimSide(lit * 0.32))
                // side walls
                const lx = cell.x + DX[(gs.dir + 3) % 4], ly = cell.y + DY[(gs.dir + 3) % 4]
                const rx = cell.x + DX[(gs.dir + 1) % 4], ry = cell.y + DY[(gs.dir + 1) % 4]
                if (gs.map.wall(lx, ly)) quad(o.l, o.t, o.l, o.b, n.l, n.b, n.l, n.t, dimSide(lit * 0.6))
                if (gs.map.wall(rx, ry)) quad(o.r, o.t, o.r, o.b, n.r, n.b, n.r, n.t, dimSide(lit * 0.82))
                // front face
                if (solid) {
                    quad(n.l, n.t, n.r, n.t, n.r, n.b, n.l, n.b, dim(lit))
                    // #11050 — a locked door reads as oak, not rock: panels and
                    // a brass keyhole on the face. An opened door never gets
                    // here — bindDoors makes it floor, and the ring walks past.
                    if (gs.doorsLocked.has(cell.y * SIZE + cell.x)) {
                        const dw = (n.r - n.l) * 0.62
                        const dx0 = (n.l + n.r) / 2 - dw / 2
                        const dy0 = n.t + (n.b - n.t) * 0.08
                        ctx.fillStyle = lerpShade('#0a0703', '#6b4a26', lit)
                        ctx.fillRect(dx0, dy0, dw, n.b - dy0)
                        ctx.strokeStyle = lerpShade('#040302', '#2e1f0e', lit)
                        ctx.strokeRect(dx0, dy0, dw, n.b - dy0)
                        ctx.beginPath()
                        ctx.moveTo((n.l + n.r) / 2, dy0)
                        ctx.lineTo((n.l + n.r) / 2, n.b)
                        ctx.stroke()
                        ctx.fillStyle = '#c9a227'
                        ctx.beginPath()
                        ctx.arc((n.l + n.r) / 2 + dw * 0.28, (n.t + n.b) / 2, Math.max(1.1, (n.r - n.l) * 0.04), 0, Math.PI * 2)
                        ctx.fill()
                    }
                    ctx.strokeStyle = lerpShade('#04050c', '#7c88e8', lit)
                    ctx.strokeRect(n.l, n.t, n.r - n.l, n.b - n.t)
                    return
                }
                // floor features on this open cell
                const t = cell.y * SIZE + cell.x
                const inRing = (h) => {
                    const y = n.b - (n.b - n.t) * h
                    return [n.l + (n.r - n.l) * 0.5, y]
                }
                if (gs.pots.has(t)) {
                    const [fx, fy] = inRing(0.28)
                    ctx.fillStyle = '#c98f4e'
                    ctx.fillRect(fx - 3 * (2 / i), fy - 4 / i, 6 * (2 / i), 4 / i + 1)
                }
                // #11051 — the corridor remembers: a SPRUNG plate leaves a
                // charred mark on the flagstone, ember ink from the automap
                // (#e0532f) brought down to the floor. View-only ink; the
                // armed set is untouched and the tile is quiet to walk.
                if (sprungPlates.has(`${gs.floor},${cell.x},${cell.y}`)) {
                    const [fx, fy] = inRing(0.22)
                    ctx.fillStyle = '#0d0a06'
                    ctx.fillRect(fx - 11 / i, fy - 4 / i, 22 / i, 6 / i + 1)
                    ctx.strokeStyle = '#040302'
                    ctx.lineWidth = Math.max(1, 1.6 / i)
                    ctx.beginPath()
                    ctx.moveTo(fx - 11 / i, fy - 1 / i)
                    ctx.lineTo(fx + 11 / i, fy - 2 / i)
                    ctx.moveTo(fx - 3 / i, fy - 4 / i)
                    ctx.lineTo(fx + 2 / i, fy + 2 / i)
                    ctx.stroke()
                    ctx.fillStyle = '#e0532f'
                    ctx.fillRect(fx - 1 / i, fy - 2.5 / i, 2 / i, 2 / i)
                    ctx.fillStyle = 'rgba(224,83,47,0.55)'
                    ctx.fillRect(fx - 6 / i, fy + 0.5 / i, 1.5 / i, 1.5 / i)
                    ctx.fillRect(fx + 4 / i, fy - 3 / i, 1.5 / i, 1.5 / i)
                }
                // #11050 — the key lies ON the floor: a brass ring with a
                // stem, glinting with the same bob as the spring water.
                if (gs.keys.has(t)) {
                    const [fx, fy] = inRing(0.24)
                    const glint = Math.sin(bob / 9 + i) * 1.2 / i
                    ctx.fillStyle = '#c9a227'
                    ctx.beginPath()
                    ctx.arc(fx - 4 / i + glint, fy - 2 / i, 2.6 / i * 2, 0, Math.PI * 2)
                    ctx.fill()
                    ctx.fillStyle = '#05060d'
                    ctx.beginPath()
                    ctx.arc(fx - 4 / i + glint, fy - 2 / i, 1.1 / i * 2, 0, Math.PI * 2)
                    ctx.fill()
                    ctx.fillStyle = '#c9a227'
                    ctx.fillRect(fx - 2 / i + glint, fy - 2.6 / i, 7 / i, 1.4 / i)
                    ctx.fillRect(fx + 3.4 / i + glint, fy - 1.2 / i, 1.4 / i, 2.2 / i)
                    ctx.fillRect(fx + 1.6 / i + glint, fy - 1.2 / i, 1.2 / i, 1.6 / i)
                }
                if (gs.springs.has(t)) {
                    const [fx, fy] = inRing(0.16)
                    ctx.fillStyle = '#2e6fd8'
                    ctx.fillRect(fx - 10 / i, fy - 2 / i, 20 / i, 3 / i + 1)
                    ctx.fillStyle = '#7fc4ff'
                    ctx.fillRect(fx - 5 / i + (Math.sin(bob / 9 + i) * 3) / i, fy - 3 / i, 4 / i, 1)
                }
                // #12866 — the pile lies ON the floor: a small mound of coins,
                // three discs with a glint riding the same bob as the spring
                // water and the key's brass. Pocketed, the mound is gone.
                if (gs.piles.has(t)) {
                    const [fx, fy] = inRing(0.24)
                    const glint = Math.sin(bob / 9 + i) * 1.2 / i
                    ctx.fillStyle = '#8a6a1c'
                    ctx.beginPath()
                    ctx.arc(fx + glint * 0.5, fy - 1 / i, 5 / i, Math.PI, 0)
                    ctx.fill()
                    ctx.fillStyle = '#c9a227'
                    ctx.beginPath()
                    ctx.arc(fx - 2.4 / i + glint, fy - 2 / i, 1.7 / i, 0, Math.PI * 2)
                    ctx.arc(fx + 1.6 / i + glint, fy - 2.6 / i, 1.7 / i, 0, Math.PI * 2)
                    ctx.arc(fx + 0.4 / i + glint, fy - 0.8 / i, 1.7 / i, 0, Math.PI * 2)
                    ctx.fill()
                    ctx.fillStyle = '#ffe9a8'
                    ctx.fillRect(fx - 3 / i + glint, fy - 2.8 / i, 1 / i, 1 / i)
                }
                if (gs.map.stairs && gs.map.stairs.y === cell.y && gs.map.stairs.x === cell.x) {
                    const [fx, fy] = inRing(0.2)
                    ctx.fillStyle = '#57e389'
                    for (let s = 0; s < 3; s++) ctx.fillRect(fx - (12 - s * 3) / i, fy - s * (3 / i), (24 - s * 6) / i, 1.6)
                }
                if (gs.map.throne && gs.map.throne.y === cell.y && gs.map.throne.x === cell.x) {
                    ctx.fillStyle = '#b3402e'
                    ctx.fillRect(n.l + 2, n.t + 2, n.r - n.l - 4, n.b - n.t - 4)
                    ctx.fillStyle = '#ffd54f'
                    ctx.fillRect(n.l + (n.r - n.l) * 0.4, n.t + (n.b - n.t) * 0.25, (n.r - n.l) * 0.2, (n.b - n.t) * 0.5)
                }
                if (gs.ambushes.has(t)) {
                    // a roaming pack stands in the corridor —Wizardry let you
                    // see it coming. The loop stops at the first wall, so a
                    // tile it reaches is honest forward line-of-sight.
                    const amb = gs.map.ambushes.find((q) => q.y * SIZE + q.x === cell.y * SIZE + cell.x)
                    const lead = amb && amb.group && amb.group[0]
                    const tint = MOB_TINT[lead] || MOB_TINT.RAT
                    const phase = Math.floor(bob / 9) & 1
                    const bw = 8 + 4 / i + (amb && amb.group ? Math.min(amb.group.length - 1, 3) * 1.5 : 0)
                    const bh = 10 + 6 / i
                    const fx = n.l + (n.r - n.l) * 0.5
                    const fy = n.b - 2 - phase
                    ctx.fillStyle = tint
                    ctx.fillRect(fx - bw / 2, fy - bh, bw, bh)                 // body
                    ctx.fillRect(fx - bw / 4, fy - bh - 3 / i - 2, bw / 2, 3 / i + 2)   // head
                    ctx.fillStyle = '#ff5a44'
                    ctx.fillRect(fx - bw / 3, fy - bh - 1, 1.5, 1.5)            // eyes
                    ctx.fillRect(fx + bw / 3 - 1.5, fy - bh - 1, 1.5, 1.5)
                    ctx.fillStyle = 'rgba(0,0,0,0.5)'
                    ctx.fillRect(fx - bw / 2, fy, bw, 1.5)                       // ground shadow
                }
            }
            // crosshair
            ctx.fillStyle = 'rgba(255,255,255,0.35)'
            ctx.fillRect(CX - 4, 100, 9, 1); ctx.fillRect(CX, 96, 1, 9)
        }

        // ------------------------------------------------ combat feedback ----
        // The bolt, the sparkle and the dissolve ride on top of the painted
        // world. They touch NO state: the sim resolves a cast the instant it
        // happens, this is only the light we let it leave. mobSlot mirrors
        // paintCombat's projection to the pixel, so a bolt lands exactly where
        // its target is drawn — and a bolt for a gone target simply has no slot.
        const mobSlot = (i) => {
            if (!gs.combat) return null
            const m = gs.combat.mobs[i]
            if (!m) return null
            const n = gs.combat.mobs.length
            const sx = 128 + (i - (n - 1) / 2) * 62
            const A = ART[m.art]
            const size = (A ? A.s * 10 : 50) * (m.key === 'KING' ? 1.25 : 1)
            return { sx, size, art: m.art, tint: MOB_TINT[m.key] || MOB_TINT.RAT }
        }
        // a deterministic per-bolt offset in [0,1): repeated casts of the same
        // letter at the same foe trace the same path (the harness can trust it),
        // while different foes/spears fan out. No Math.random anywhere near it.
        const boltJit = (spell, mob) => {
            let h = 2166136261
            const s = String(spell) + ':' + mob
            for (let k = 0; k < s.length; k++) { h ^= s.charCodeAt(k); h = Math.imul(h, 16777619) }
            return ((h >>> 0) % 1000) / 1000
        }
        const paintFx = (now) => {
            if (!fxList.length) return
            for (let i = fxList.length - 1; i >= 0; i--) {
                const f = fxList[i]
                const age = now - f.t0
                if (f.kind === 'bolt') {
                    const D = 280
                    if (age > D) { fxList.splice(i, 1); continue }
                    const p = age / D
                    const e = 1 - (1 - p) * (1 - p)   // ease-out: fast launch, soft landing
                    const [x0, y0] = f.from, [x1, y1] = f.to
                    const dx = x1 - x0, dy = y1 - y0
                    const L = Math.hypot(dx, dy) || 1
                    const ox = (-dy / L) * (f.jit - 0.5) * 16
                    const oy = (dx / L) * (f.jit - 0.5) * 10
                    const tx = x0 + dx * e + ox * e, ty = y0 + dy * e + oy * e
                    ctx.save()
                    ctx.globalCompositeOperation = 'lighter'
                    ctx.lineCap = 'round'
                    ctx.strokeStyle = f.hot ? 'rgba(255,150,40,0.45)' : 'rgba(96,206,255,0.45)'
                    ctx.lineWidth = 4
                    ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(tx, ty); ctx.stroke()
                    ctx.strokeStyle = f.hot ? '#fff3c4' : '#dbf5ff'
                    ctx.lineWidth = 1.5
                    ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(tx, ty); ctx.stroke()
                    if (p > 0.55) {
                        const a = (p - 0.55) / 0.45
                        ctx.fillStyle = f.hot ? `rgba(255,210,120,${a * 0.9})` : `rgba(160,230,255,${a * 0.9})`
                        ctx.beginPath(); ctx.arc(x1 + ox, y1 + oy, 3 + a * 6, 0, 7); ctx.fill()
                    }
                    ctx.restore()
                } else if (f.kind === 'spark') {
                    const D = 520
                    if (age > D) { fxList.splice(i, 1); continue }
                    const p = age / D
                    const cx0 = f.wide ? 128 : f.x
                    const yBase = f.wide ? 150 : 216
                    const spread = f.wide ? 120 : 12
                    ctx.save()
                    ctx.globalCompositeOperation = 'lighter'
                    const N = f.wide ? 14 : 7
                    for (let k = 0; k < N; k++) {
                        const j = boltJit(f.wide ? 'w' : 's', k + (f.x | 0))
                        const jx = (j - 0.5) * spread * 2
                        const yy = yBase - p * (14 + j * 10) - j * 4
                        const a = (1 - p) * (0.5 + 0.5 * j)
                        ctx.fillStyle = f.wide ? `rgba(255,226,122,${a})` : `rgba(125,255,176,${a})`
                        ctx.fillRect(cx0 + jx - 1, yy - 1, 2, 2)
                    }
                    ctx.restore()
                } else if (f.kind === 'slay') {
                    const D = 460
                    if (age > D) { fxList.splice(i, 1); continue }
                    const p = age / D
                    const cy = f.y != null ? f.y : 140 - f.size * 0.5
                    if (p < 0.6) {
                        ctx.save()
                        ctx.globalAlpha = 1 - p / 0.6
                        drawMob(ctx, f.art, f.x - f.size / 2, 140 - f.size + p * 22, f.size, false, f.tint)
                        ctx.restore()
                    }
                    ctx.save()
                    ctx.globalCompositeOperation = 'lighter'
                    for (let k = 0; k < 8; k++) {
                        const j = boltJit('slay', k + ((f.x | 0) % 97))
                        const a = 1 - p
                        ctx.fillStyle = `rgba(255,${120 + ((j * 80) | 0)},60,${a * 0.8})`
                        ctx.fillRect(f.x + (j - 0.5) * f.size * p * 2.4, cy - p * 26 - j * 6, 2, 2)
                    }
                    ctx.restore()
                    if (f.xp) {
                        const a = 1 - p
                        ctx.fillStyle = `rgba(125,255,176,${a})`
                        ctx.font = 'bold 9px monospace'; ctx.textAlign = 'center'
                        ctx.fillText('+' + f.xp, f.x, cy - 4 - p * 20)
                    }
                }
            }
        }

        const paintCombat = () => {
            // #2321 MODERN combat: no opaque backdrop — the corridor keeps
            // painting behind the fight (GL drawn through below, paintMap in
            // the wireframe fallback). The plates ride the same lit view,
            // wearing the bestiary tints, so the ambush no longer cuts to a
            // separate screen (README honest gap #2).
            const mobs = gs.combat ? gs.combat.mobs : []
            const live = mobs.filter((m) => m.hp > 0)
            const wob = Math.sin(bob / 7) * 2
            mobs.forEach((m, i) => {
                const n = Math.max(live.length, mobs.length)
                const slot = mobs.indexOf(m)
                const sx = 128 + (slot - (n - 1) / 2) * 62
                const A = ART[m.art]
                const size = (A ? A.s * 10 : 50) * (m.key === 'KING' ? 1.25 : 1)
                const mx = slideX(slot, sx, size)
                if (m.hp > 0) {
                    drawMob(ctx, m.art, mx - size / 2, 140 - size + wob, size, flashHit > 0, MOB_TINT[m.key] || MOB_TINT.RAT)
                    if (i === gs.target) {
                        ctx.strokeStyle = '#ffffff'
                        ctx.beginPath()
                        ctx.moveTo(mx - size / 2 - 3, 140 - size + wob + 6)
                        ctx.lineTo(mx - size / 2 - 3, 140 + wob)
                        ctx.moveTo(mx + size / 2 + 3, 140 - size + wob + 6)
                        ctx.lineTo(mx + size / 2 + 3, 140 + wob)
                        ctx.stroke()
                    }
                    ctx.fillStyle = '#222'; ctx.fillRect(mx - 16, 144, 32, 4)
                    ctx.fillStyle = m.hp / m.maxHp > 0.4 ? '#e5484d' : '#ff8a3d'
                    ctx.fillRect(mx - 16, 144, 32 * (m.hp / m.maxHp), 4)
                }
            })
            if (gs.combat && gs.combat.boss) {
                // the crown's warning: the banner pulses on the beat and the
                // field dims with it, so the words cut through the dark
                const pulse = 0.5 + 0.5 * Math.sin(bob / 5)
                ctx.fillStyle = `rgba(4,0,10,${(0.1 + 0.14 * pulse).toFixed(3)})`
                ctx.fillRect(0, 0, W, 150)
                ctx.fillStyle = `rgba(255,82,82,${(0.55 + 0.45 * pulse).toFixed(3)})`
                ctx.font = 'bold 10px monospace'; ctx.textAlign = 'center'
                ctx.fillText('THE HOLLOW KING — NO FLIGHT', 128, 14)
            }
        }

        const paint = () => {
            bob++
            if (flashHit > 0) flashHit -= 0.02
            const sx = shake > 0 ? ((performance.now() % 7) - 3) * shake * 0.4 : 0
            const sy = shake > 0 ? ((performance.now() % 5) - 2) * shake * 0.4 : 0
            if (shake > 0) { shake *= 0.85; if (shake < 0.4) shake = 0 }
            ctx.save(); ctx.translate(sx, sy)
            if (gs.mode === 'town') {
                // #1756: the door cuts through a black frame — rim dims, room
                // washes in (and back out on leave). Sim truth already moved
                // when act() ran; only the paint lags, ~12 frames of it.
                let cc = null
                if (cut) {
                    cut.f++
                    cc = rimCut(cut.kind, cut.f)
                    if (!cc) cut = null
                }
                if (cc) {
                    if (cc.phase === 'rim') paintRim(ctx, gs, bob, doorIdxOf(gs.town), cc.a)
                    else paintInterior(ctx, gs, bob, cut.b)
                    ctx.fillStyle = `rgba(0,0,0,${cc.a.toFixed(3)})`
                    ctx.fillRect(-6, 0, W + 12, H)
                }
                else if (gs.town.b) paintInterior(ctx, gs, bob)
                else paintRim(ctx, gs, bob, doorIdxOf(gs.town))
            }
            else if (screenRef.current === 'play' && gs.mode === 'combat') {
                // #2321: the corridor stays lit under the plates — GL draws
                // through the cleared band; without GL the wireframe paints the
                // same hall. No more cut to a flat gradient at the ambush.
                if (glOn()) {
                    ctx.clearRect(0, 0, W, 200)
                    ctx.fillStyle = 'rgba(255,255,255,0.35)'
                    ctx.fillRect(CX - 4, 100, 9, 1); ctx.fillRect(CX, 96, 1, 9)
                }
                else paintMap()
                paintCombat()
            }
            else if (glOn()) {
                // the WebGL corridor draws through from the layer below; the 2D
                // frame keeps only the sighter over it (the party strip, automap
                // and FX already paint opaquely over their own rows above)
                ctx.clearRect(0, 0, W, 200)
                ctx.fillStyle = 'rgba(255,255,255,0.35)'
                ctx.fillRect(CX - 4, 100, 9, 1); ctx.fillRect(CX, 96, 1, 9)
            }
            else paintMap()
            if (bumpFade > 0) {
                ctx.fillStyle = `rgba(0,0,0,${(0.32 * bumpFade / 12).toFixed(3)})`
                ctx.fillRect(-6, 0, W + 12, 200)
                bumpFade--
            }
            ctx.restore()
            // #1756: a wanderer answers when you close onto its tile — the bark
            // fires once per meeting and never twice in a row (presentation only;
            // the sim is never told anyone spoke).
            if (gs.mode === 'town' && !gs.town.b) {
                const folk = makeRimFolk(gs.townSeed)
                const bt = bob / 14
                let meet = -1
                for (const f of folk) if (rimFolkShares(f, bt, gs.town.tx, gs.town.ty)) { meet = f.id; break }
                if (meet >= 0 && meet !== barkId) say(folk[meet].bark)
                barkId = meet
            } else barkId = -1
            ctx.fillStyle = '#000'; ctx.fillRect(0, 200, W, H - 200)
            // six mini panels along the foot — text is measured, never assumed
            // (#1282), and now painted in the frame's own pixel language (#9913):
            // bitmap glyphs from TenDeep/pixfont.js instead of canvas fillText,
            // because at 5-7 px the browser's text anti-aliasing fringed every
            // 1 px stroke until the names read doubled in every frame. Widths are
            // exact integers, so the fit guards are provable in tendeepcheck.
            gs.party.forEach((h, i) => {
                const px = 4 + i * 42
                ctx.fillStyle = h.alive ? '#0c1024' : '#1a0d12'
                ctx.fillRect(px, 204, 38, 18)
                // #12172: the class mark returns to the strip — a 3×5 glyph in
                // the name ink, left of the name, so a mage no longer reads
                // like a swordsman at a glance. Name shifts right 4 px and its
                // fit cap drops to 30 (px+6 .. px+36, still inside the panel).
                const ink = h.alive ? '#9fb4ff' : '#6b4050'
                paintMark(ctx, h.cls, px + 2, 205, 1, ink)
                paintPix(ctx, fitPix(h.name, 30), px + 6, 205, 1, ink)
                ctx.fillStyle = '#333'; ctx.fillRect(px + 2, 211, 34, 2)
                ctx.fillStyle = '#e5484d'; ctx.fillRect(px + 2, 211, 34 * Math.max(0, h.hp / h.maxHp), 2)
                ctx.fillStyle = '#224'; ctx.fillRect(px + 2, 214, 34, 2)
                ctx.fillStyle = '#4f9dff'; ctx.fillRect(px + 2, 214, 34 * (h.mp / h.maxMp), 2)
                // #1351: HP figures where the class tag used to sit — the strip
                // is the only party read in combat, and a newcomer must see the
                // number, not just a bar. The class still prints in full on every
                // town screen. The right column is measured against its 22 px:
                // '40/40' when it fits, the bare current hp when even that is
                // too long — never a collision with the level tag, never a clip
                // past the panel edge.
                const num = `${h.hp}/${h.maxHp}`
                const rtext = pixWidth(num) <= 22 ? num : `${h.hp}`
                paintPix(ctx, 'L' + h.lvl, px + 2, 217, 1, '#ffd54f')
                paintPix(ctx, rtext, px + 36 - pixWidth(rtext), 217, 1, h.alive ? '#e8ecf5' : '#e05555')
            })
            drawAutomap()
            paintFx(performance.now())
        }

        const drawAutomap = () => {
            const cv = mapRef.current
            if (!cv) return
            const inDeep = gs.mode === 'map' || gs.mode === 'combat'
            cv.style.display = inDeep && screenRef.current === 'play' ? 'block' : 'none'
            if (!inDeep) return
            const g = cv.getContext('2d')
            // #1351: cells grow to 6 px — the map fills its box instead of
            // floating in it, and the stairs/throne marks keep their ink
            const C = 6
            g.fillStyle = '#000'; g.fillRect(0, 0, cv.width, cv.height)
            // a faint dot grid fills the box: the 19x19 field reads as a map
            // before a single cell is inked. Uniform dots reveal no walls —
            // the explored ink is still the only truth
            g.fillStyle = '#182040'
            for (let y = 0; y < SIZE; y++) for (let x = 0; x < SIZE; x++) g.fillRect(x * C + 2, y * C + 2, 2, 2)
            for (const t of gs.explored) {
                const x = t % SIZE, y = Math.floor(t / SIZE)
                g.fillStyle = automapShade(automapRing(x, y, gs.x, gs.y))
                g.fillRect(x * C, y * C, C, C)
            }
            // #11050 — doors: brass while the lock stands (the torch met them —
            // seenDoors is the record, walls never enter explored), floor ink
            // once turned. A door the column never met stays in the fog.
            for (const t of gs.seenDoors) {
                if (!gs.doorsLocked.has(t)) continue
                g.fillStyle = '#c9a227'
                g.fillRect((t % SIZE) * C, Math.floor(t / SIZE) * C, C, C)
            }
            for (const d of gs.map.doorCells) {
                const t = d.y * SIZE + d.x
                if (gs.doorsLocked.has(t) || !gs.seenDoors.has(t)) continue
                g.fillStyle = automapShade(automapRing(d.x, d.y, gs.x, gs.y))
                g.fillRect(d.x * C, d.y * C, C, C)
            }
            // floor ruler gutter: stairs/throne remembered on EVERY floor visited
            g.fillStyle = '#000'
            g.fillRect(SIZE * C, 0, cv.width - SIZE * C, cv.height)
            for (let fi = 0; fi <= gs.floor; fi++) {
                const ry = fi * 9 + 2
                g.font = '6px monospace'
                g.textAlign = 'left'
                g.fillStyle = fi === gs.floor ? '#ffd54f' : '#4a5578'
                g.fillText(String(fi + 1), SIZE * C + 2, ry + 4)
                for (const m of gs.marks) if (m.floor === fi) {
                    g.fillStyle = m.kind === 'stairs' ? '#57e389' : '#ff5252'
                    g.fillText(m.kind === 'stairs' ? 'v' : 'K', SIZE * C + 7, ry + 4)
                }
            }
            if (gs.map.stairs && gs.explored.has(gs.map.stairs.y * SIZE + gs.map.stairs.x)) {
                g.fillStyle = '#57e389'; g.fillRect(gs.map.stairs.x * C, gs.map.stairs.y * C, C, C)
            }
            if (gs.map.throne && gs.explored.has(gs.map.throne.y * SIZE + gs.map.throne.x)) {
                g.fillStyle = '#ff5252'; g.fillRect(gs.map.throne.x * C, gs.map.throne.y * C, C, C)
            }
            for (const t of gs.springs) if (gs.explored.has(t)) { g.fillStyle = '#2e6fd8'; g.fillRect((t % SIZE) * C, Math.floor(t / SIZE) * C, C, C) }
            // #11034 — sprung plates: ember squares on the tiles the column has
            // paid. Only ever written from the trap event (handleEvents), never
            // from the sim's armed set — an armed plate is invisible ink.
            for (const key of sprungPlates) {
                const [f, x, y] = key.split(',').map(Number)
                if (f !== gs.floor || !gs.explored.has(y * SIZE + x)) continue
                g.fillStyle = '#e0532f'
                g.fillRect(x * C, y * C, C, C)
            }
            // the hero: amber square + a barrel of facing
            const hx = gs.x * C, hy = gs.y * C
            g.fillStyle = '#ffd54f'; g.fillRect(hx, hy, C, C)
            g.fillStyle = '#fff'
            g.fillRect(hx + C / 2 + DX[gs.dir] * 3 - 1, hy + C / 2 + DY[gs.dir] * 3 - 1, 2, 2)
        }

        let lastHud = 0
        const syncHud = () => {
            const now = performance.now()
            if (now - lastHud < 100) return
            lastHud = now
            const h = hudRef.current
            if (h.floor) h.floor.textContent = gs.mode === 'map' || gs.mode === 'combat' ? gs.map.name : TOWN
            if (h.potions) h.potions.textContent = String(gs.potions)
            if (h.gold) h.gold.textContent = String(purse(gs))
            if (h.keys) h.keys.textContent = String(gs.holdsKey ? 1 : 0)   // #11050
            if (h.toast) { h.toast.textContent = toastMsg; h.toast.style.opacity = toast > 0 ? '1' : '0' }
            if (h.cmd) h.cmd.textContent = gs.mode === 'town'
                ? (gs.town.b ? (gs.town.b === 'T' && gs.town.cand ? '↑↓ paper · ←→ way · R reroll · SPACE accept · L leave' : '↑↓ hero · ←→ service · SPACE buys · L leave') : '')   // #5368: the cue lives on the street strip, not twice
                : gs.mode === 'combat' ? `SPACE attack · G guard · F ${pickSpell('dmg') ? SPELLS[pickSpell('dmg')].name : 'no fire'} · H ${pickSpell('heal') ? SPELLS[pickSpell('heal')].name : 'no heal'} · P drink · L flee` : 'ARROWS walk · SPACE use · P potion'
            if (h.dir) h.dir.textContent = ['EAST', 'SOUTH', 'WEST', 'NORTH'][gs.dir]
            // #11017: the street strip yields the top band indoors — the room
            // paints its own title/sign there and the strip was redundancy over
            // it (garbled double text at the semi-transparent box).
            if (h.row) h.row.style.display = gs.mode === 'town' && gs.town.b ? 'none' : ''
            // keep the pad's B verb honest with the mode (#1275): DRINK in the
            // corridor, LEAVE in a building, DESCEND on the street, fire/GUARD
            // in battle. React only re-renders when the verb actually changes.
            const nb = padB(gs, gs.mode === 'combat' ? pickSpell('dmg') : null)
            const ob = bActRef.current
            if (!ob || ob.label !== nb.label || ob.code !== nb.code) { bActRef.current = nb; setBAct(nb) }
            // #11092 — the A face's verb follows the mode, the A-side of the
            // #1275 law: ATTACK in battle, ACCEPT on an open bench, OPEN/BUY
            // inside a building, ENTER at a door, USE at the stairs, spring and
            // throne. Never the arcade FIRE default — nothing here fires.
            const na = padA(gs)
            if (aVerbRef.current !== na) { aVerbRef.current = na; setPadVerbs({ a: na }) }
        }

        const frame = (ts) => {
            raf = requestAnimationFrame(frame)
            if (!last) last = ts
            const ft = Math.min(ts - last, 250)
            last = ts
            if (!pausedRef.current) {
                acc += ft
                while (acc >= SIM_MS) { doFrameSim(); acc -= SIM_MS }
            }
            paint()
            glFrame(ft)
            syncHud()
        }

        const startPlay = () => {
            // #1473: honor ?seed=N so a filed report replays this exact town deal
            // (candidate heroes are dealt from townSeed; the ten deeps themselves
            // are fixed seeded layouts).
            const pin = seedFromQuery()
            gs = makeRun(pin != null ? { townSeed: pin >>> 0 } : {})
            runSeed = gs.townSeed
            walkHist.length = 0; cut = null; windWas = 0; sprungPlates.clear()   // #1756: a new outing starts at the west end; #11034: no plate stays sprung across runs
            evLog.length = 0
            watchingRef.current = false; setWatching(false) // #1637 a new company starts in your hands
            setMode('play')
            say('THE RIM — THE LIP OF THE WELL')
            audioController.playSweep(220, 660, 0.3, 'square', 0.07)
        }

        // which letter the key will work: the mightiest the company has
        // LEARNED, preferring one it can pay for this instant
        const pickSpell = (family) => {
            const ids = family === 'heal' ? ['prayer', 'heal'] : ['firestorm', 'firebolt']
            const alive = gs.party.filter(h => h.alive)
            const know = ids.filter(id => alive.some(h => CLASSES[h.cls].spells[id] !== undefined && h.lvl >= CLASSES[h.cls].spells[id]))
            const ready = know.filter(id => alive.some(h => canCast(h, id)))
            return ready[0] || know[0] || null
        }

        const onDown = (e) => {
            const code = e.shiftKey && e.code === 'Slash' ? 'Question' : e.code
            if (code === 'Question') { pausedRef.current = !pausedRef.current; setPaused(pausedRef.current); return }
            if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Space'].includes(e.code)) e.preventDefault()
            const sc = screenRef.current
            if (sc === 'attract') { startPlay(); return }
            if (sc === 'over') { if (performance.now() - overAtRef.current > 900) setMode('attract'); return }
            if (pausedRef.current) return
            // #1637 WATCH: Y seats the solver (BFS to the stairs, supplies when
            // hurting); any driving key — or the pad — takes it back.
            if (isWatchKey(e)) {
                if (sc === 'play') { watchingRef.current = !watchingRef.current; setWatching(watchingRef.current); if (watchingRef.current) playWatchStart(); else playWatchStop() }
                return
            }
            if (watchingRef.current && isTakeoverKey(e)) { watchingRef.current = false; setWatching(false); playWatchStop() }
            if (gs.mode === 'town') {
                if (gs.town.b) {
                    if (gs.town.b === 'T' && gs.town.cand) {
                        if (e.code === 'ArrowUp') act('sel-')
                        else if (e.code === 'ArrowDown') act('sel+')
                        else if (e.code === 'ArrowLeft') act('shift-')
                        else if (e.code === 'ArrowRight') act('shift+')
                        else if (e.code === 'KeyR') act('roll')
                        else if (e.code === 'Space') act('accept')
                        else if (e.code === 'KeyL') act('leave')
                        else if (e.code === 'KeyP') act('potion')
                        return
                    }
                    if (e.code === 'ArrowUp') act('sel-')
                    else if (e.code === 'ArrowDown') act('sel+')
                    else if (e.code === 'ArrowLeft') act('svc-')
                    else if (e.code === 'ArrowRight') act('svc+')
                    else if (e.code === 'Space' || e.code === 'KeyF') {
                        const svc = SERVICES[gs.town.b][gs.town.svc]
                        act(svc && svc.id === 'create' ? 'open' : 'buy')
                    }
                    else if (e.code === 'KeyL') act('leave')
                    else if (e.code === 'KeyP') act('potion')
                } else {
                    // #1751: the RIM is walked, not pointed at. Arrows step the
                    // hero tile by tile; SPACE crosses the threshold you are
                    // standing at; F still descends from anywhere (pad law).
                    if (e.code === 'ArrowLeft') act('walk-left')
                    else if (e.code === 'ArrowRight') act('walk-right')
                    else if (e.code === 'ArrowUp') act('walk-far')
                    else if (e.code === 'ArrowDown') act('walk-near')
                    else if (e.code === 'Space') { const d = rimDoorAt(gs.town.tx, gs.town.ty); if (d) act(`enter-${d}`) }
                    else if (e.code === 'KeyF') act('down')
                    else if (e.code === 'KeyP') act('potion')
                }
                return
            }
            const fighting = gs.mode === 'combat'
            if (!fighting && e.repeat && ['Space', 'KeyP', 'KeyF'].includes(e.code)) return
            if (e.code === 'ArrowUp') act(fighting ? 'target+' : 'fwd')
            else if (e.code === 'ArrowDown') act(fighting ? 'target-' : 'back')
            else if (e.code === 'ArrowLeft') act(fighting ? 'target-' : 'left')
            else if (e.code === 'ArrowRight') act(fighting ? 'target+' : 'right')
            else if (e.code === 'Space') act(fighting ? 'attack' : 'use')
            else if (e.code === 'KeyF') act(fighting ? `cast ${pickSpell('dmg') || 'firebolt'}` : 'use')
            else if (e.code === 'KeyH') act(fighting ? `cast ${pickSpell('heal') || 'heal'}` : 'wait')
            else if (e.code === 'KeyG') act(fighting ? 'guard' : 'wait')
            else if (e.code === 'KeyP') act('potion')
            else if (e.code === 'KeyL') act(fighting ? 'flee' : 'wait')
        }
        window.addEventListener('keydown', onDown)

        const onPointer = (e) => {
            const sc = screenRef.current
            if (sc === 'attract') { startPlay(); return }
            if (sc === 'over') { if (performance.now() - overAtRef.current > 900) setMode('attract'); return }
            // #12881 — WATCH_HELP promises "any other key or a touch takes
            // over", but the key arm (isTakeoverKey in onDown) was the only
            // one that kept it: taps on the open band — the landscape side
            // layout's whole dead centre — did nothing, so the solver ran on
            // past the player's reach. The watch pill is exempt: its own tap
            // is the toggle, and eating it would strand the solver on.
            if (sc === 'play' && watchingRef.current && !(e.target?.closest && e.target.closest('[data-watch-toggle]'))) {
                watchingRef.current = false; setWatching(false); playWatchStop()
            }
        }
        window.addEventListener('pointerdown', onPointer)

        const resize = () => {
            const r = wrap.getBoundingClientRect()
            if (!r.width || !r.height) return
            // #12881 — the shell's band law, not a private reserve.
            // VirtualControls publishes --vcpad-h (#8920): the pad band's
            // height in portrait, and 0 in the landscape side layout where the
            // clusters pin to the margins and the dead centre between them is
            // the playfield's (#10073, measured on this very glass at 844x390).
            // The old vpadSize reserve always claimed the stick band on touch,
            // so the stage collapsed to a 233x204 strip — the HUD wrapping one
            // word per line, the marquee painting over black — while the side
            // pad sat under nothing. The wrapper now carries the published band
            // as padding and the content box is what we scale against; the
            // ResizeObserver below re-runs this when the band lands or travels.
            // Keyboard keeps the old 40 px breathing room.
            const touch = window.matchMedia?.('(pointer: coarse)')?.matches === true || 'ontouchstart' in window
            const pad = touch ? (parseFloat(getComputedStyle(wrap).paddingBottom) || 0) : 40
            const availH = r.height - pad
            const sc = Math.min(r.width / W, availH / H)
            holder.style.width = `${W * sc}px`
            holder.style.height = `${H * sc}px`
            // Canvas-anchored chrome: the HUD row rides the letterboxed canvas,
            // not the viewport's corners — on 1200px+ screens the fixed side
            // rails sit out in the void and would otherwise sit on top of it.
            const root = rootRef.current
            if (root) {
                const hr = holder.getBoundingClientRect()
                if (hr.width) {
                    // #4862: the automap rides the canvas too — pinned to the
                    // letterbox's bottom edge, lifted by the party strip's
                    // height (the strip band is the canvas's bottom 24 logical
                    // rows) so it never sits on top of the six name panels.
                    const stripPx = Math.round(hr.height * 24 / H)
                    root.style.setProperty('--dt-left', `${Math.round(hr.left + 12)}px`)
                    root.style.setProperty('--dt-right', `${Math.round(window.innerWidth - hr.right + 12)}px`)
                    root.style.setProperty('--dt-top', `${Math.round(hr.top + 8)}px`)
                    root.style.setProperty('--dt-bottom', `${Math.round(window.innerHeight - hr.bottom + stripPx + 10)}px`)
                }
            }
            if (R && glWasOn) R.resize()
        }
        window.addEventListener('resize', resize)
        resize()
        // #9218 — --vcpad-h lands an rAF after the pad mounts and moves with
        // every rotation; the wrapper's content box travels with it, and the
        // ResizeObserver sees exactly that change (window resize alone can
        // miss the pad's late publish).
        const ro = new ResizeObserver(resize)
        ro.observe(wrap)
        raf = requestAnimationFrame(frame)

        if (import.meta.env.DEV) {
            window.__deepTest = {
                watchSfx: watchSfxLog, // #1654 the shared handoff blip log
                // #1756: pixel proof of the door beat and the walking file,
                // taken INSIDE one synchronous call — drive the painter by hand
                // and read what it put on the canvas, so the gate never races
                // the rAF clock. moon = the 2D layer at (212,26); cobbles sit
                // under the well mouth at (128,166); slot k = a file silhouette's
                // body pixel on its own tile.
                cutPix: (kind, f, b) => {
                    const prev = cut
                    cut = { kind, f: f - 1, b }
                    paint()
                    const moon = ctx.getImageData(205, 26, 1, 1).data   // the lit crescent, clear of the dark bite
                    const floor = ctx.getImageData(128, 166, 1, 1).data
                    cut = prev
                    paint()
                    return { moon: moon[0] + moon[1] + moon[2], floor: floor[0] + floor[1] + floor[2] }
                },
                trailPix: () => rimTrail(walkHist).map((s) => {
                    const d = ctx.getImageData(s.x * 10 + 5, (s.y ? 146 : 168) - 6, 1, 1).data
                    return { x: s.x, y: s.y, k: d[0] + d[1] + d[2] }
                }),
                probe: () => ({
                    screen: screenRef.current, mode: gs.mode, end: gs.end, tick: gs.tick,
                    toast: toast > 0, bump: bumpFade > 0,
                    // #1756: the door beat, the well's proximity hum, and the
                    // length of the walked track the file trails on
                    cut: cut ? { k: cut.kind, f: cut.f, total: RIM_CUT.dim + RIM_CUT.wash } : null,
                    hum: gs.mode === 'town' ? rimWellNear(gs.town.tx, gs.town.ty) : false,
                    trail: walkHist.length,
                    ease: easeOff(),
                    gl: !!R,
                    glFrames: R ? R.frameCount : 0,
                    glLag: (() => {
                        if (!R) return 0
                        const p = R.pose(), e = R.renderPose()
                        return Math.hypot(p.x - e.x, p.y - e.y)
                            + Math.abs(((p.yaw - e.yaw + Math.PI * 3) % (Math.PI * 2)) - Math.PI)
                    })(),
                    slide: gs.combat ? slideRemain(gs.combat.mobs.length) : 0,
                    slideX: (() => {
                        if (!gs.combat || !gs.combat.mobs.length) return null
                        const m = gs.combat.mobs[0]
                        const n = Math.max(gs.combat.mobs.filter((q) => q.hp > 0).length, gs.combat.mobs.length)
                        const sx = 128 + (0 - (n - 1) / 2) * 62
                        const A = ART[m.art]
                        const size = (A ? A.s * 10 : 50) * (m.key === 'KING' ? 1.25 : 1)
                        return { x: slideX(0, sx, size), sx, size }
                    })(),
                    fx: (() => { const b = fxList.find((f) => f.kind === 'bolt'); return { count: fxList.length, kinds: fxList.map((f) => f.kind), bolt: b ? { from: b.from, to: b.to } : null } })(),
                    floor: gs.floor, x: gs.x, y: gs.y, dir: gs.dir, potions: gs.potions,
                    gold: purse(gs), wipe: gs.wipe, ward: gs.ward,
                    town: gs.mode === 'town' ? {
                        b: gs.town.b, hero: gs.town.hero, svc: gs.town.svc, sel: doorIdxOf(gs.town),
                        x: gs.town.tx, lane: gs.town.ty, face: gs.town.face,
                        ci: gs.town.ci, ali: ALIGN_ORDER[gs.town.ali],
                        cand: gs.town.cand ? gs.town.cand.map(c => ({ ...c, composed: compose(c, ALIGN_ORDER[gs.town.ali]) })) : null,
                        createPrice: createPriceFor(),
                        vacant: gs.party.map((_, i) => isVacant(gs, i)),
                        services: gs.town.b ? SERVICES[gs.town.b].map((s, i) => ({
                            id: s.id, price: servicePrice(gs, s), ok: canBuy(gs) && gs.town.svc === i,
                        })) : null,
                    } : null,
                    wallAhead: !!(gs.map && gs.map.wall(gs.x + DX[gs.dir], gs.y + DY[gs.dir])),
                    // the sim's OWN hands: facing dir, left = dir+3, right = dir+1.
                    // The mirror gate (#1293) grades which screen side the GL view
                    // paints these cells on — the view must agree with these.
                    wallLeft: !!(gs.map && gs.map.wall(gs.x + DX[(gs.dir + 3) % 4], gs.y + DY[(gs.dir + 3) % 4])),
                    wallRight: !!(gs.map && gs.map.wall(gs.x + DX[(gs.dir + 1) % 4], gs.y + DY[(gs.dir + 1) % 4])),
                    stairs: gs.map ? gs.map.stairs : null, throne: gs.map ? gs.map.throne : null,
                    springHere: gs.springs.has(gs.y * SIZE + gs.x),
                    potHere: gs.pots.has(gs.y * SIZE + gs.x),
                    explored: gs.explored.size,
                    marks: gs.marks,
                    view: (() => {
                        // what the wireframe can see: first solid depth + features
                        // in front, exactly as paintMap walks the corridor
                        let wallDist = 7, pots = 0, springs = 0, stairs = false, monsters = 0, monRange = 0
                        if (!gs.map) return { wallDist: 0, pots, springs, stairs, monsters, monRange }
                        for (let i = 1; i <= DEPTH; i++) {
                            const cell = { x: gs.x + DX[gs.dir] * i, y: gs.y + DY[gs.dir] * i }
                            if (gs.map.wall(cell.x, cell.y)) { wallDist = i; break }
                            const t = cell.y * SIZE + cell.x
                            if (gs.pots.has(t)) pots = i
                            if (gs.springs.has(t)) springs = i
                            if (gs.ambushes.has(t) && !monsters) { monsters = 1; monRange = i }
                            if ((gs.map.stairs && gs.map.stairs.y === cell.y && gs.map.stairs.x === cell.x) ||
                                (gs.map.throne && gs.map.throne.y === cell.y && gs.map.throne.x === cell.x)) stairs = true
                        }
                        return { wallDist, pots, springs, stairs, monsters, monRange }
                    })(),
                    // every roaming monster the party can honestly see (LOS +
                    // forward + torch range) — the harness's witness of #2315
                    sighted: sightedMobs(gs).map((m) => ({ x: m.x, y: m.y, range: Math.round(m.range * 100) / 100, count: m.count, mat: m.mat })),
                    mobPx: gs.combat ? gs.combat.mobs.map((m, i) => {
                        const liveN = gs.combat.mobs.filter((q) => q.hp > 0).length
                        const n = Math.max(liveN, gs.combat.mobs.length)
                        const slot = gs.combat.mobs.indexOf(m)
                        const sx = 128 + (slot - (n - 1) / 2) * 62
                        const A = ART[m.art]
                        const size = (A ? A.s * 10 : 50) * (m.key === 'KING' ? 1.25 : 1)
                        return { i, sx, size, hp: m.hp }
                    }) : [],
                    party: gs.party.map((h) => ({ ...h })),
                    combat: gs.combat ? { boss: gs.combat.boss, round: gs.combat.round, mobs: gs.combat.mobs.map((m) => ({ ...m })), target: gs.target } : null,
                    ledger: { ...gs.ledger },
                    potTiles: gs.ledger.potTiles.slice(),
                    springTiles: gs.ledger.springTiles.slice(),
                    glBeacons: lastBeacons,
                    springsNear: (() => {
                        let n = 0
                        for (const t of gs.springs) { const sx = t % SIZE, sy = (t - sx) / SIZE; if (Math.hypot(sx + 0.5 - gs.x, sy + 0.5 - gs.y) < 6) n++ }
                        return n
                    })(),
                    springCells: [...gs.springs].map((t) => [t % SIZE, (t - (t % SIZE)) / SIZE]),
                    // #11034 — the plates still ARMED on this floor (the sim's
                    // own live set): the harness walks to one and steps on it
                    // with a real key, the way a person would.
                    armedTrapCells: [...gs.traps].map((t) => [t % SIZE, (t - (t % SIZE)) / SIZE]),
                    // #11050 — the floor's doors, locks, satchel and torch
                    // record: the harness walks a real key to a real lock.
                    doorCells: gs.map ? gs.map.doorCells.map((d) => [d.x, d.y]) : [],
                    keyCells: gs.map ? gs.map.keyCells.map((k) => [k.x, k.y]) : [],
                    lockedDoors: [...gs.doorsLocked].map((t) => [t % SIZE, (t - (t % SIZE)) / SIZE]),
                    keysOnFloor: [...gs.keys].map((t) => [t % SIZE, (t - (t % SIZE)) / SIZE]),
                    // #12866 — the piles still glittering on this floor: the
                    // harness walks a real key onto one and watches the purse.
                    pileCells: [...gs.piles].map((t) => [t % SIZE, (t - (t % SIZE)) / SIZE]),
                    holdsKey: !!gs.holdsKey,
                    seenDoors: [...gs.seenDoors].map((t) => [t % SIZE, (t - (t % SIZE)) / SIZE]),
                    throneNear: !!(gs.map && gs.map.throne && Math.hypot(gs.map.throne.x + 0.5 - gs.x, gs.map.throne.y + 0.5 - gs.y) < 7),
                    padB: padB(gs, gs.mode === 'combat' ? pickSpell('dmg') : null),
                    padA: padA(gs),
                    automapCursor: [gs.x * 6, gs.y * 6],
                    evLog: evLog.slice(-140),
                }),
                start: startPlay,
                watching: () => watchingRef.current, // #1637 watchcheck: is the solver running the deeps?
                hash: () => stateHash(gs),
                // what one cell holds, for the harness's pose search (#1293):
                // the mirror gate needs a cell whose flanks disagree.
                cellAt: (x, y) => (gs.map ? {
                    wall: !!gs.map.wall(x, y),
                    spring: gs.springs.has(y * SIZE + x),
                    pot: gs.pots.has(y * SIZE + x),
                    stair: !!(gs.map.stairs && gs.map.stairs.y === y && gs.map.stairs.x === x),
                    throne: !!(gs.map.throne && gs.map.throne.y === y && gs.map.throne.x === x),
                } : null),
                wallAt: (x, y) => !!(gs.map && gs.map.wall(x, y)),
                cmd: (c) => { act(c); return true },
                setup: (opts = {}) => {
                    if (screenRef.current !== 'play') return false
                    if (opts.gold !== undefined) {
                        for (const h of gs.party) h.gold = 0
                        gs.party[0].gold = opts.gold
                        gs.ledger.goldIn += Math.max(0, opts.gold - 120)
                    }
                    if (opts.kill !== undefined) { const h = gs.party[opts.kill]; if (h) { h.alive = false; h.hp = 0 } }
                    if (opts.townB !== undefined) {
                        gs.mode = 'town'; gs.combat = null
                        // dev/QA convenience: standing at that building's threshold
                        // (the strict door law otherwise applies to everyone).
                        gs.town = freshTown()
                        gs.town.b = opts.townB || null
                        if (gs.town.b) { gs.town.tx = RIM_STREET.doors[gs.town.b]; gs.town.ty = 1 }
                        return true
                    }
                    if (gs.mode === 'town') step(gs, 'down')
                    if (opts.floor !== undefined && opts.floor !== gs.floor && opts.floor < 10) {
                        for (let f = gs.floor; f < opts.floor; f++) step(gs, 'wait')
                        gs = makeRun()
                        step(gs, 'down')
                        while (gs.floor < opts.floor) {
                            gs.combat = null
                            gs.x = gs.map.stairs.x; gs.y = gs.map.stairs.y
                            step(gs, 'use')
                        }
                    }
                    if (opts.party) for (const p of opts.party) {
                        const h = gs.party.find((q) => q.name === p.name) || gs.party[p.i]
                        if (h) { if (p.hp !== undefined) { h.hp = p.hp; h.alive = p.hp > 0 } if (p.mp !== undefined) h.mp = p.mp }
                    }
                    if (opts.potions !== undefined) gs.potions = opts.potions
                    if (opts.at) {
                        const [ax, ay] = opts.at
                        let guard = 0
                        while ((gs.x !== ax || gs.y !== ay) && guard++ < 4000) {
                            const d = [0, 1, 2, 3].find((d) => !gs.map.wall(gs.x + DX[d], gs.y + DY[d]) && ((d === 0 && ax > gs.x) || (d === 1 && ay > gs.y) || (d === 2 && ax < gs.x) || (d === 3 && ay < gs.y)) && true)
                            if (d === undefined) { gs.dir = (gs.dir + 1) % 4; continue }
                            gs.dir = d
                            act('fwd')
                            if (gs.mode === 'combat') { gs.combat = null; gs.mode = 'map' }
                        }
                        gs.x = ax; gs.y = ay
                    }
                    if (opts.facing !== undefined) gs.dir = opts.facing
                    evLog.length = 0
                    return true
                },
            }
            mountDbg({
                title: 'TEN-DEEP',
                getState: () => [
                    gs.mode === 'map' || gs.mode === 'combat' ? `${gs.map.name}  (${gs.x},${gs.y}) facing ${['E', 'S', 'W', 'N'][gs.dir]}  mode ${gs.mode}` : `THE RIM — ${gs.town.b ? BUILDINGS.find((b) => b.key === gs.town.b).name : (gs.end ? 'cold ground' : 'the street')}  purse ${purse(gs)}`,
                    `potions ${gs.potions}  explored ${gs.explored.size}  dealt ${gs.ledger.dealt} taken ${gs.ledger.taken}`,
                    gs.party.map((h) => `${h.name}[${CLASSES[h.cls].abbr}/${RACES[h.race].abbr}/${ALIGNMENTS[h.ali].abbr}] ${h.hp}/${h.maxHp}mp${h.mp}L${h.lvl}${h.alive ? '' : ' x'}[${Object.keys(CLASSES[h.cls].spells).filter(id => h.lvl >= CLASSES[h.cls].spells[id]).join('+') || 'no-book'}]`).join('  '),
                    gs.combat ? `ROUND ${gs.combat.round}: ${gs.combat.mobs.map((m) => `${m.name} ${m.hp}`).join(' | ')}` : `end ${gs.end}`,
                ],
                actions: [
                    {
                        label: 'PROGNOSIS', run: () => {
                            if (gs.end) return `already ${gs.end}`
                            const cl = cloneState(gs)
                            const r = playOut(cl, 60000)
                            return r.won
                                ? `WINNABLE from HERE: solved in ${r.ticks} more commands (${r.ledger.potionsUsed} potions, ${r.ledger.springsUsed} springs to spend)`
                                : `NOT winnable from here with the autopilot: end=${r.end} after ${r.ticks} ticks — if you cheated the state, that is expected; on a clean run this must never appear`
                        },
                    },
                    { label: '+5 POTIONS', run: () => { gs.potions += 5; return 'five crimson vials' } },
                    { label: 'FULL HEAL', run: () => { for (const h of gs.party) { h.hp = h.maxHp; h.mp = h.maxMp; if (h.hp > 0) h.alive = true } return 'the party is whole' } },
                    { label: 'WARP TO STAIRS', run: () => { if (!gs.map.stairs) return 'the King owns this floor'; gs.x = gs.map.stairs.x; gs.y = gs.map.stairs.y; return 'the stair glows' } },
                ],
            })
        }

        // #1473: production-safe feedback state (seed for replay), every build
        exposeFeedbackState(() => ({ tick: gs.tick, score: purse(gs), done: !!gs.end, seed: runSeed, floor: gs.floor, mode: gs.mode }))

        return () => {
            unexposeFeedbackState()
            disposed = true
            if (import.meta.env.DEV) { if (window.__deepTest) delete window.__deepTest; unmountDbg() }
            window.removeEventListener('keydown', onDown)
            window.removeEventListener('pointerdown', onPointer)
            window.removeEventListener('resize', resize)
            ro.disconnect()
            cancelAnimationFrame(raf)
            holder.remove()
        }
    }, [setMode])

    const handleResume = useCallback(() => { setPaused(false); pausedRef.current = false }, [])
    const play = screen === 'play'

    return (
        <div ref={rootRef} className="fixed inset-0 bg-black flex items-center justify-center overflow-hidden select-none" style={{ touchAction: 'none' }}>
            {/* #12881 — the pad band's published height (#8920/#10073) as the
                wrapper's bottom padding: portrait reserves the stick band, the
                landscape side layout publishes 0 and the dead centre becomes
                playfield. resize() scales against the content box this leaves. */}
            <div ref={stageRef} className="absolute inset-0 flex items-center justify-center" style={{ paddingBottom: 'var(--vcpad-h, 0px)' }} />
            <canvas ref={mapRef} data-deep-map="1" width={134} height={114}
                className="absolute border border-indigo-500/40 bg-black/80 rounded opacity-90 pointer-events-none"
                style={{ imageRendering: 'pixelated', display: play ? 'block' : 'none', width: '162px', height: '144px', left: 'var(--dt-left, 0.75rem)', bottom: 'var(--dt-bottom, 0.75rem)' }} />

            <div style={{ zIndex: 2 }} className={`absolute inset-0 pointer-events-none transition-opacity duration-300 ${play ? 'opacity-100' : 'opacity-0'}`}>
                {/* #11017 scout: inside a building the canvas owns the top band
                    (its own title + sign at y0..16) and the DOM strip below was
                    pure redundancy — its cue line already goes empty indoors
                    (#5368), POTIONS/PURSE repeat the room footer, FACING is a
                    street cue. The semi-transparent strip over the canvas title
                    read as garbled double text on every interior, so indoors the
                    strip hides and the room's own header carries the frame. */}
                <div ref={setHud('row')} data-deep-hud="row" className="absolute flex items-center gap-3 text-white font-mono text-xs" style={{ top: 'var(--dt-top, 5rem)', left: 'var(--dt-left, 0.75rem)', right: 'var(--dt-right, 0.75rem)' }}>
                    {/* #7881: the mode cue rides INSIDE the floor box, on its
                        own line under the map name. As an ml-auto member of
                        the status row it was pushed into the top-right chrome
                        band (PADS / WATCH pill), wrapped to three lines and
                        clipped mid-word over the scene — ART rule 6: text
                        never rides the HUD or the chrome. The box is left-
                        aligned with its own bg and a width cap, so the cue
                        wraps inside the box and can never reach the pill. */}
                    <div className="border border-indigo-400/60 text-indigo-200 px-2 py-0.5 rounded bg-black/40" style={{ maxWidth: '24rem' }}>
                        <span ref={setHud('floor')}>LEVEL 1</span>
                        <span ref={setHud('cmd')} className="block text-white/70" style={{ textShadow: '0 1px 4px #000, 0 0 10px #000' }} />
                    </div>
                    <span className="text-amber-200">POTIONS <b ref={setHud('potions')}>1</b></span>
                    <span className="text-yellow-100">PURSE <b ref={setHud('gold')}>120</b></span>
                    {/* #11050 — the satchel's key count: a locked door is a
                        promise the HUD can keep honest at a glance. */}
                    <span className="text-yellow-500">KEY <b ref={setHud('keys')}>0</b></span>
                    <span className="text-cyan-200">FACING <b ref={setHud('dir')}>EAST</b></span>
                </div>
                {/* #7889 / ART rule 6: the marquee gets a dimmed band — a
                    horizontal near-black vignette behind the text plus an
                    under-shadow, so the message stays legible over a
                    torch-lit wall or the bright town frame (#1275 lesson).
                    Edges fade to transparent: a band, not a box. The div is
                    textContent-only (hudRef writes it), so the band lives on
                    the div itself. */}
                <div ref={setHud('toast')} className="absolute inset-x-0 top-1/3 text-center text-amber-100 font-mono font-bold text-xl py-1.5 transition-opacity duration-500" style={{ opacity: 0, textShadow: '0 0 12px #33f, 0 2px 3px #000', background: 'linear-gradient(90deg, transparent 0%, rgba(2,4,12,0.66) 18%, rgba(2,4,12,0.66) 82%, transparent 100%)' }} />
            </div>

            {screen === 'attract' && (
                /* #9919: the old flat bg-black/55 dimmed the WHOLE frame — the
                    torch-lit wall behind read as murk and the attract showed
                    none of the light the RIM and the Keep carry. Now the scrim
                    is a radial pool: deep behind the title and the cycling line
                    (readability, ART rule 6), opening to near-clear at the edges
                    so the scene's own light is what the frame is made of. */
                <div className="absolute inset-0 flex flex-col items-center justify-center text-center px-6 pointer-events-none" style={{ background: 'radial-gradient(88% 64% at 50% 46%, rgba(2,4,12,0.82) 0%, rgba(2,4,12,0.60) 40%, rgba(2,4,12,0.28) 68%, rgba(2,4,12,0.10) 90%, rgba(2,4,12,0.05) 100%)' }}>
                    <h1 className="text-5xl font-black tracking-widest mb-6" style={{ color: '#ffd54f', textShadow: '3px 3px 0 #6b21a8, 0 10px 28px #000' }}>TEN-DEEP</h1>
                    {/* #1275: the attract demo runs over a TORCH-LIT wall now,
                        not the old dark RIM — ART rule 6 contrast: the cycling
                        line carries its own shadow so it stays readable on the
                        brightest brick. */}
                    <span className="mb-6 inline-block" style={{ textShadow: '0 2px 8px #000, 0 0 22px #000' }}>
                        <AttractMessage className="text-indigo-100/80" messages={MESSAGES} />
                    </span>
                    <p className="text-lg font-mono font-bold animate-pulse text-white">{PRESS}</p>
                    <span className="block mt-2 text-xs text-white/50 tracking-widest">{WATCH_ATTRACT_HINT}</span>
                </div>
            )}

            {screen === 'over' && end && (
                <div className="absolute inset-0 bg-black/75 flex flex-col items-center justify-center text-amber-50 font-mono px-6 text-center">
                    <h2 className={`text-4xl font-black mb-2 ${end.win ? 'text-yellow-300' : 'text-red-400'}`}>{end.win ? 'THE HOLLOW KING HAS FALLEN' : 'THE PARTY PERISHES'}</h2>
                    <p className="text-lg mb-4">{end.win ? 'Ten deeps below, the throne is silent. The Deep is yours.' : 'The dark keeps what it takes — this company has no gold left at the RIM to call them back.'}</p>
                    <p className="text-sm text-white/70">{(end.win ? 'Victory at tick ' : 'Fallen at tick ') + end.tick}</p>
                    <p className="mt-6 animate-pulse font-bold">TAP / PRESS ANY KEY</p>
                </div>
            )}

            {paused && <PauseOverlay game={GAMES.find((g) => g.label === 'TEN-DEEP')} onResume={handleResume} />}
            {/* #1637 WATCH — the solver runs the deeps; any input takes over. */}
            {play && watching && (
                <WatchToast className="z-50" />
            )}
            {/* #1656 — the forgotten-how-to-play tap: start AND watch, one button. */}
            {screen === 'attract' && (
                <div className="absolute inset-x-0 z-[70] flex justify-center pointer-events-none" style={{ bottom: '24%' }}>
                    <AttractWatchButton />
                </div>
            )}
            {play && !paused && (
                <div className="absolute z-50 pointer-events-auto" style={{ top: 'calc(4.75rem + var(--sat, 0px))', right: 'calc(0.75rem + var(--sar, 0px))' }}>
                    <WatchButton on={watching} />
                </div>
            )}
            <VirtualControls visible={play && !paused} secondAction={bAct || undefined} />
        </div>
    )
}

export default TenDeepGame
