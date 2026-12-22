// INKLET — user sketches (#9798). PURE logic: no React, no DOM, no
// localStorage — inkletcheck.mjs imports this file in node. The shell owns
// the shelf storage (inklet.sketches.v1); this file owns the shape of a
// sketch, the bake into a level createSim accepts, and the share codes.
//
// A sketch is what the editor holds (strokes: what the hand drew). A level
// is what the sim plays (segs: what physics sees). The bake is the seam:
// strokes expand into capsule segments tagged `user`, so the shell can draw
// the hand's art over the machine's geometry — the same WYSIWYG rule the
// editor and the playtest both follow.
//
// Solvability is NOT solved here. solveLevel replays proven recipes; a
// user sketch has none, and that is the honest design — the player proves
// their own page by winning it on the real physics (the playtest).

import { STROKE_R, W, H } from './physics.js'

export const SKETCH_V = 1
export const SKETCH_INK_MIN = 200
export const SKETCH_INK_MAX = 2000
export const SKETCH_INK_DEF = 1200
export const SKETCH_WELL_R = 26 // the campaign well's own radius
export const SKETCH_KILL_Y = 660 // the pit line, same as the test bed's
export const SHELF_CAP = 8 // slips the shelf holds; tear one up to make room
export const SKETCH_KINDS = ['ink', 'ground', 'bounce', 'spike']
export const SHELF_KEY = 'inklet.sketches.v1'

// radius per kind — the campaign's own geometry: ground and band are r6
// machines, spikes and live ink are r4 capsules
const KIND_R = { ink: STROKE_R, ground: 6, bounce: 6, spike: 4 }

export function newSketch(n = 1) {
    return {
        v: SKETCH_V,
        name: `SKETCH ${n}`,
        ink: SKETCH_INK_DEF,
        spawn: { x: 120, y: 120 },
        well: null,
        killY: SKETCH_KILL_Y,
        strokes: [], // [{kind, pts:[[x,y],...]}]
    }
}

export const clampInk = (ink) =>
    Math.max(SKETCH_INK_MIN, Math.min(SKETCH_INK_MAX, Math.round(Number.isFinite(ink) ? ink : SKETCH_INK_DEF)))

// stars by budget economy, the campaign's "cheapest route" spirit translated:
// a win that spends a third of the playtest budget or less is a masterpiece
export function starsFor(inkUsed, inkBudget) {
    const frac = inkUsed / Math.max(1, inkBudget)
    return frac <= 0.34 ? 3 : frac <= 0.67 ? 2 : 1
}

// the gate: a sketch plays when it has a well. A drop straight in is a legal
// (boring) sketch — zero strokes is not a reason to refuse.
export function playableReason(sk) {
    if (!sk) return 'nothing to play'
    if (!sk.well || !Number.isFinite(sk.well.x) || !Number.isFinite(sk.well.y)) return 'place the well first'
    return null
}

// sketch -> level. Returns null when the sketch is not playable (the shell
// gates on playableReason before calling). The `user` tag on each seg lets
// the shell skip machine art and draw the hand's strokes instead.
export function bakeSketch(sk) {
    if (playableReason(sk)) return null
    const segs = []
    for (const st of sk.strokes) {
        const r = KIND_R[st.kind] || STROKE_R
        for (let i = 1; i < st.pts.length; i++) {
            segs.push({
                x1: st.pts[i - 1][0], y1: st.pts[i - 1][1],
                x2: st.pts[i][0], y2: st.pts[i][1],
                r, kind: st.kind, user: true,
            })
        }
    }
    return {
        name: sk.name,
        hint: 'playtest — get the droplet in the well; drawing mid-flight still costs ink',
        ink: clampInk(sk.ink),
        spawn: { x: sk.spawn.x, y: sk.spawn.y },
        well: { x: sk.well.x, y: sk.well.y, r: SKETCH_WELL_R },
        killY: sk.killY,
        segs,
        winds: [],
        stars: [0, 0], // campaign star thresholds; user stars come from starsFor
        solutions: [], // no recipe — the player's win is the proof
        userStrokes: sk.strokes.map((st) => ({ kind: st.kind, pts: st.pts.map((p) => [p[0], p[1]]) })),
    }
}

// ------------------------------------------------------------- the codes ----
// INK1.<base64url of a compact JSON payload> — short enough to paste in a
// chat, stable enough to survive one. UTF-8 safe (names carry whatever the
// player's keyboard gave them).

const toB64 = (str) => {
    const bytes = new TextEncoder().encode(str)
    let s = ''
    for (let i = 0; i < bytes.length; i++) s += String.fromCharCode(bytes[i])
    return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}
const fromB64 = (s) => {
    const b = atob(s.replace(/-/g, '+').replace(/_/g, '/'))
    const bytes = new Uint8Array(b.length)
    for (let i = 0; i < b.length; i++) bytes[i] = b.charCodeAt(i)
    return new TextDecoder().decode(bytes)
}

export function codeFromSketch(sk) {
    const payload = {
        v: SKETCH_V,
        n: sk.name,
        ink: clampInk(sk.ink),
        sp: [Math.round(sk.spawn.x), Math.round(sk.spawn.y)],
        we: sk.well ? [Math.round(sk.well.x), Math.round(sk.well.y)] : 0,
        ky: Math.round(sk.killY),
        sg: sk.strokes.map((st) => [st.kind, ...st.pts.flatMap((p) => [Math.round(p[0]), Math.round(p[1])])]),
    }
    return 'INK1.' + toB64(JSON.stringify(payload))
}

export function sketchFromCode(code) {
    if (typeof code !== 'string') return { ok: false, why: 'not a code' }
    const m = code.trim().match(/^INK1\.([A-Za-z0-9\-_]+)$/)
    if (!m) return { ok: false, why: 'not an INK1. sketch code' }
    let raw
    try { raw = JSON.parse(fromB64(m[1])) } catch { return { ok: false, why: 'the code is corrupted' } }
    if (!raw || typeof raw !== 'object') return { ok: false, why: 'the code is corrupted' }
    const strokes = (Array.isArray(raw.sg) ? raw.sg : [])
        .filter((st) => Array.isArray(st) && SKETCH_KINDS.includes(st[0]) && st.length >= 4 && (st.length - 1) % 2 === 0)
        .map((st) => {
            const pts = []
            for (let i = 1; i < st.length; i += 2) {
                const x = st[i], y = st[i + 1]
                if (Number.isFinite(x) && Number.isFinite(y)) pts.push([x, y])
            }
            return pts.length >= 2 ? { kind: st[0], pts } : null
        })
        .filter(Boolean)
    return validateSketch({
        v: raw.v,
        name: raw.n,
        ink: raw.ink,
        spawn: Array.isArray(raw.sp) ? { x: raw.sp[0], y: raw.sp[1] } : null,
        well: Array.isArray(raw.we) ? { x: raw.we[0], y: raw.we[1] } : null,
        killY: raw.ky,
        strokes,
    })
}

// ------------------------------------------------------------- validate ----
// Never trust a code (or an old shelf): clamp every number into the page,
// drop malformed strokes, refuse what cannot be repaired.
export function validateSketch(raw) {
    if (!raw || typeof raw !== 'object') return { ok: false, why: 'not a sketch' }
    if (raw.v !== SKETCH_V) return { ok: false, why: `that page is v${raw.v}, this cabinet reads v${SKETCH_V}` }
    const num = (n, lo, hi, dflt) => (Number.isFinite(n) ? Math.max(lo, Math.min(hi, n)) : dflt)
    const name = typeof raw.name === 'string' && raw.name.trim() ? raw.name.trim().slice(0, 24) : 'SKETCH'
    const spawn = raw.spawn && Number.isFinite(raw.spawn.x) && Number.isFinite(raw.spawn.y)
        ? { x: num(raw.spawn.x, 20, W - 20, 120), y: num(raw.spawn.y, 20, H - 60, 120) }
        : { x: 120, y: 120 }
    const well = raw.well && Number.isFinite(raw.well.x) && Number.isFinite(raw.well.y)
        ? { x: num(raw.well.x, 20, W - 20, W / 2), y: num(raw.well.y, 20, H - 60, H - 140) }
        : null
    const strokes = (Array.isArray(raw.strokes) ? raw.strokes : [])
        .filter((st) => st && SKETCH_KINDS.includes(st.kind) && Array.isArray(st.pts) && st.pts.length >= 2)
        .filter((st) => st.pts.every((p) => Array.isArray(p) && Number.isFinite(p[0]) && Number.isFinite(p[1])))
        .map((st) => ({ kind: st.kind, pts: st.pts.map((p) => [num(p[0], -100, W + 100, 0), num(p[1], -100, H + 100, 0)]) }))
    return {
        ok: true,
        why: null,
        sketch: {
            v: SKETCH_V,
            name,
            ink: clampInk(raw.ink),
            spawn,
            well,
            killY: num(raw.killY, 400, 900, SKETCH_KILL_Y),
            strokes,
        },
    }
}

// a shelf entry: the sketch is the source of truth (the level is baked at
// play time), best = the stars this slip has earned
export const newShelfId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6)
