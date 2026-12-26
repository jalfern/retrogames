// cometcheck — COMET DRIFT GP's Node gate (~10 s, no browser on the CI lane).
// An optional browser section rides along ONLY when a dev server answers
// (#7913's clearance gates: the live WATCH pill rect vs the live minimap rect)
// — CI's node lane never sees it; locally, `npm run dev` + this script prove
// both halves in one run.
//
// Every CIRCUIT in the course pack (#493) is audited as DATA before anyone
// drives (min radius, no self-crossing road, checkpoint gates on the road),
// and every CIRCUIT is WON, in Node, by the same autopilot the attract demo
// replays — from P7, on several seeds (the field must be beatable, not a
// procession). Then the shared machine: the lap gate is honest (an infield cut
// that skips the checkpoints must NOT bank a lap — and --mutate breaks that
// gate to prove this file can see it); the drift ladder pays; the rivals
// err; the machine is deterministic per course + seed.
//
// `npm run cometcheck` must be GREEN; `npm run cometcheck -- --mutate`
// must go RED (and restore the file whatever happens).

import { readFileSync, writeFileSync, mkdirSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { dirname, join } from 'node:path'
import { plant, pull } from './lib/mutateguard.mjs'
import { inflateSync } from 'node:zlib'
import { deflateSync } from 'node:zlib'
import { REFERENCES, bestShapeDistance, normalize, resample, shapeDistance } from '../src/games/CometDrift/reference.js'

const SIM = new URL('../src/games/CometDrift/sim.js', import.meta.url)
const TRACKMOD = '../src/games/CometDrift/track.js'

const Tmod = await import(TRACKMOD)
const { COURSES, selectCourse } = Tmod
const BUMP_CAP = { gulch: 2, sandbank: 4, corkscomb: 2, drylake: 2 }
// #1687 drift-economy floors/caps, measured over seeds [0,7,9,42]. Floors sit
// above the pre-#1687 luck-of-the-corner baseline (tier-points 910/924/1733/
// 724, violets 87/65/247/112 by course); the spin cap is the pre-change count
// + 3 so deliberate economy may not be bought with new off-road drama.
const CHAIN_PTS_MIN = { gulch: 1050, sandbank: 1150, corkscomb: 1830, drylake: 830 }
const CHAIN_VIO_MIN = { gulch: 120, sandbank: 130, corkscomb: 380, drylake: 125 }
const CHAIN_SPIN_MAX = { gulch: 24, sandbank: 100, corkscomb: 132, drylake: 58 }
// #1690: the LINK chain is alive per course (4-GP totals, seeds 0/7/9/42,
// decide()-driven; measured 404/352/641/325 pre-#5758, 445/354/626/342 after
// the chain hunt — the floors sit far below the shipped counts and far above
// zero, so a links-off collapse dies on them).
const LINK_MIN = { gulch: 300, sandbank: 240, corkscomb: 480, drylake: 220 }
// #1690: violet floors the corner-reactive target clears but a static
// (pre-#1690) target undercuts. #5758 recalibration: the chain hunt moved the
// wired counts to 300/335/665/248, and a corner-blind-ONLY mutation (drop the
// kmax raise, KEEP chaining) measures HIGHER — 330/348/683/255 — because the
// raise converts violet ambition into gold ambition. Only gulch separates
// (wired 300 vs the corner-blind full regression's 268; floor 285).
// sandbank/corkscomb/drylake honestly are NOT gated here — their raise signal
// rides the gold column (GOLD_GRAD) and the CHAIN_PTS floor instead.
// #5769 recalibration: the gradient inside the raise (chargeTarget: a sweeper
// buys half the climb, a hairpin the full one) moved the wired counts to
// 289/341/682/243 — gulch's violets trade down (short sweepers now pay runts,
// the point of the gradient), sandbank/corkscomb trade UP. The floor stays
// 285: the sim is deterministic, so the margin only buys sensitivity, and the
// full-regression mutant (static target, chaining off) measures far below it.
// #5789: the exit discipline (an over-charged rival banks onto the exit
// straight) lifts drylake's wired violets to 272; the full-regression mutant
// (chaining off, static target, exit release reverted) lands near the old
// 243. The drylake floor 260 sits between: wired passes with +12, the mutant
// dies with −17. Gulch's floor is unchanged (wired rose 289 → 308 anyway).
const CORNER_VIO_MIN = { gulch: 285, drylake: 260 }
// gold-chasing gradient across the whole pack (accumulated by the per-course
// audits, judged after the loop): front markers carry the gold-target skill.
const GOLD_GRAD = { front: 0, back: 0 }
const ARTMOD = await import('../src/games/CometDrift/art.js')
const { KART } = await import('../src/games/CometDrift/art.js')

const R = { fail: 0 }
const check = (label, ok, detail = '') => {
    console.log(`  ${ok ? 'PASS' : 'FAIL'}  ${label}${detail ? '  (' + detail + ')' : ''}`)
    if (!ok) R.fail++
}

const ccw = (px, py, qx, qy, rx, ry) => (rx - px) * (qy - py) - (qx - px) * (ry - py)

// ---- minimal PNG writer (RGB8, no deps) + reference|game side-by-side -------
const CRC_TABLE = (() => {
    const t = new Uint32Array(256)
    for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0 }
    return t
})()
function crc32(buf) { let c = 0xffffffff; for (let i = 0; i < buf.length; i++) c = CRC_TABLE[(c ^ buf[i]) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0 }
function pngChunk(type, data) {
    const len = Buffer.alloc(4); len.writeUInt32BE(data.length)
    const body = Buffer.concat([Buffer.from(type, 'ascii'), data])
    const crc = Buffer.alloc(4); crc.writeUInt32BE(crc32(body))
    return Buffer.concat([len, body, crc])
}
function writePNG(path, w, h, rgb) {
    const raw = Buffer.alloc((w * 3 + 1) * h)
    let o = 0
    for (let y = 0; y < h; y++) { raw[o++] = 0; for (let x = 0; x < w * 3; x++) raw[o++] = rgb[y * w * 3 + x] }
    const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(w, 0); ihdr.writeUInt32BE(h, 4)
    ihdr[8] = 8; ihdr[9] = 2; ihdr[10] = 0; ihdr[11] = 0; ihdr[12] = 0
    const png = Buffer.concat([
        Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
        pngChunk('IHDR', ihdr), pngChunk('IDAT', deflateSync(raw, { level: 9 })), pngChunk('IEND', Buffer.alloc(0)),
    ])
    writeFileSync(path, png)
}

// map normalised [0,1] points into a panel rect and stamp the polyline
function strokePoly(img, w, pts, ox, oy, pw, ph, col) {
    const px = (p) => [Math.round(ox + p[0] * pw), Math.round(oy + (1 - p[1]) * ph)]
    const set = (x, y) => { if (x < 0 || y < 0 || x >= w) return; const i = (y * w + x) * 3; img[i] = col[0]; img[i + 1] = col[1]; img[i + 2] = col[2] }
    const closed = [...pts, pts[0]]
    for (let k = 0; k < closed.length - 1; k++) {
        let [x0, y0] = px(closed[k]); const [x1, y1] = px(closed[k + 1])
        const dx = Math.abs(x1 - x0); const dy = Math.abs(y1 - y0); const sx = x0 < x1 ? 1 : -1; const sy = y0 < y1 ? 1 : -1
        let err = dx - dy
        for (let guard = 0; guard < 4096; guard++) {
            for (let t = -1; t <= 1; t++) set(x0, y0 + t)
            if (x0 === x1 && y0 === y1) break
            const e2 = 2 * err
            if (e2 > -dy) { err -= dy; x0 += sx }
            if (e2 < dx) { err += dx; y0 += sy }
        }
    }
}

function drawSideBySide(path, refPts, gamePts) {
    const P = 200; const GAP = 24; const PAD = 16
    const w = PAD * 2 + P * 2 + GAP; const h = PAD * 2 + P
    const img = new Uint8Array(w * h * 3).fill(0xf2)
    strokePoly(img, w, resample(normalize(refPts), 240), PAD, PAD, P, P, [0x90, 0x90, 0x90])
    strokePoly(img, w, resample(normalize(gamePts), 240), PAD + P + GAP, PAD, P, P, [0x3a, 0x32, 0x44])
    writePNG(path, w, h, img)
    return path
}

const loadSim = async () => {
    const m = await import('../src/games/CometDrift/sim.js' + '?c=' + Math.random())
    return m
}

// #5758: the never-dump bridge rail. BLAZE (front-of-pack skill) is pinned
// mid-straight, mid-drift, mid-boost holding a charge too small to bank. A
// chaining rival must HOLD that runt charge across the straight to the next
// corner instead of dumping it. The pin is the straightest W-sample window on
// the course — W sized to the chain horizon at the chain's reference speed —
// so the corner-chain law (aheadK over the window) reads FALSE here and only
// the never-dump bridge can keep the drift alive. The mistake roll is
// suppressed on every kart each tick (it is the only mid-race rnd() consumer),
// so the rail is seed-proof and fully deterministic.
function railBridge(m, T) {
    const vRef = m.CFG.top + m.TIERS[0].over + m.LINK.overAdd
    const arcPx = T.len / T.N
    const look = Math.max(4, Math.round(vRef * 19.2 / arcPx))
    const W = Math.round((look + 8) * m.DRIFT_PLAN.chain) + 2
    let pin = 0; let best = Infinity
    for (let i = 0; i < T.N; i++) {
        const a = T.aheadK(i, W)
        if (a < best) { best = a; pin = i }
    }
    const pinsOk = best < m.DRIFT_PLAN.kBend
    const g = m.makeGame(5)
    g.phase = 'race'
    const B = g.karts.find((k) => k.name === 'BLAZE')
    const p = T.pts[pin]
    const re = () => { B.x = p.x; B.y = p.y; B.a = p.a; B.idx = pin; B.hint = pin }
    B.v = 6; B.boostT = 60; B.boostTier = 0; B.link = 1; B.linkCarry = 0
    B.charge = 20; B.driftT = 30; B.driftG = 9; B.lapStart = -999; B.mistWide = false; B.spinT = 0
    const linkEvents = []
    for (let i = 0; i < 24; i++) {
        for (const k of g.karts) { k.mist = 50; k.mistWide = false }
        re()
        m.step(g, m.decide(g))
        for (const ev of g.events.splice(0)) if (ev.e === 'link' && ev.who === 'BLAZE') linkEvents.push(ev)
    }
    return { pin, best, W, pinsOk, link: B.link, driftT: B.driftT, charge: B.charge, boostT: B.boostT, dumped: B.charge === -1, linkEvents }
}

// #1498: the corridor the sim escapes to is the corridor the art draws.
// The measured escape law (track.js wallLatAt: 220..300px outside bends, the
// #542 evolute cap inside) replaced the #513 constant, and the SD strata rim
// lands on it point-for-point — an invisible wall mid-run-off cannot come
// back, and the course cannot silently re-narrow. Reusable for the mutants.
const lawGates = (c, T, A, check) => {
    let outLo = Infinity; let outHi = -Infinity; let rimBad = 0; let monoBad = 0
    for (let i = 0; i < T.TRACK.N; i++) {
        for (const s of [1, -1]) {
            const w = T.wallLatAt(i, s)
            if (T.TRACK.pts[i].k * s <= 0) { outLo = Math.min(outLo, w); outHi = Math.max(outHi, w) }
            const b = A.strataAt(i, s)
            // the painted rim is the clamp, except where the evolute fold buries
            // the road (law < the kerb line): there the art stops at the kerb and
            // the sim stops the kart short — rock never paints OVER the asphalt,
            // and the kart never passes the paint.
            const fold = w < T.KERB_R + 8 - 1e-9 && Math.abs(b[0] - (T.KERB_R + 8)) < 1e-9
            if (Math.abs(b[0] - w) > 1e-6 && !fold) rimBad++
            if (!(b[0] >= b[1] && b[1] >= b[2] && b[2] >= b[3] && b[3] >= T.KERB_R + 8)) monoBad++
        }
    }
    check(`${c.id}: escape corridor is the measured law — ${T.WALL_FLOOR}..${T.WALL_CEIL}px outside bends (#1498)`,
        outLo >= T.WALL_FLOOR - 1e-9 && outHi <= T.WALL_CEIL + 1e-9, `outside bend escape ${outLo.toFixed(0)}..${outHi.toFixed(0)}px`)
    check(`${c.id}: the drawn wall sits on the sim's escape law point-for-point (#1498)`,
        rimBad === 0, `${rimBad} points where the painted rim ≠ the clamp`)
    check(`${c.id}: rock strata stay monotone through the hairpin folds (#1498)`,
        monoBad === 0, `${monoBad} folded strata`)
    // #2388: the same rim loop now STANDS UP. Literals (118 foot = ROAD_R+
    // KERB margins+8, K 0.3, floor 18) are pinned here on purpose — a mutant
    // that edits STRATA_K/WALL_MIN_RISE/ROCK_FOOT must not sign for itself
    // through the module constants (#2377 heat-rot lesson).
    let riseBad = 0; let breakBad = 0; let riseLo = Infinity; let riseHi = -Infinity
    for (let i = 0; i < T.TRACK.N; i++) {
        for (const s of [1, -1]) {
            const b = A.strataAt(i, s)
            const want = Math.max(18, (b[0] - 118) * 0.3)
            const rise = A.wallRise(i, s)
            if (!(Math.abs(rise - want) < 1e-9 && rise >= 18)) riseBad++
            const br = A.strataBreaks(i, s)
            if (!(br[0] >= 0 && br[1] - br[0] >= 0.04 - 1e-9 && br[2] - br[1] >= 0.04 - 1e-9 && br[2] <= 0.94)) breakBad++
            riseLo = Math.min(riseLo, rise); riseHi = Math.max(riseHi, rise)
        }
    }
    check(`${c.id}: canyon walls rise on the escape law — height = (rim − foot)·0.3, floored at 18u (#2388)`,
        riseBad === 0, `${riseBad} points off the rise law`)
    check(`${c.id}: strata breaks stay monotone with gradient gaps (dark<mid<light<rim) (#2388)`,
        breakBad === 0, `${breakBad} bad break sets`)
    check(c.id === 'gulch' ? 'gulch: Sunset Gulch keeps its uniform flat canyon walls (#2388, mirrors the #502 flat-canyon spec)' : `${c.id}: a wider run-off stands a taller canyon (#2388)`,
        c.id === 'gulch' ? riseHi - riseLo < 1e-9 : riseHi > riseLo + 8,
        `rise spans ${riseLo.toFixed(1)}..${riseHi.toFixed(1)}u`)
}

// ---- per-course audits ------------------------------------------------------
for (const c of COURSES) {
    selectCourse(c.id)
    selectCourse(c.id)
    const T = Tmod.TRACK
    const CHECKPOINTS = Tmod.CHECKPOINTS
    console.log(`— circuit ${c.id} (data audit) —`)
    let minR = Infinity; let minI = 0
    for (let i = 0; i < T.N; i++) {
        const k = Math.abs(T.pts[i].k)
        if (k > 1e-9 && 1 / k < minR) { minR = 1 / k; minI = i }
    }
    // #542: brakeable, not spin-able. The grown world tripled every radius;
    // the signature hairpins were pulled back to ~105px so the tightest
    // corners stay braking corners (>=95 keeps them out of the crawl where a
    // one-tick steering error means a spin).
    check(`${c.id}: drivable — min radius >= 95 (braking corners, not spin corners #542)`, minR >= 95, `minR ${minR.toFixed(0)} at s=${T.pts[minI].s.toFixed(0)}`)
    const LEN3 = { gulch: 4124, sandbank: 6166, corkscomb: 8330, drylake: 4860 }
    check(`${c.id}: laps roughly 3x longer (#542 grew the world to 8192)`, T.len >= LEN3[c.id] * 2.2, `len ${T.len.toFixed(0)} (was ${LEN3[c.id]})`)

    if (c.id === 'corkscomb') {
        // #511 item 1: the Corkscomb must READ as Laguna's Corkscrew — a
        // left-right-left triple apex woven over the drop, not a gentle
        // rate-alternating crest complex. Signature: in the descent window
        // (lap-f 0.44..0.60) exactly three curvature reversals bound three
        // apex bends; the apexes alternate sign, are corner-tight (<= 320px
        // radius), spaced a full wavelength apart (>= 300px of arc) and all
        // run downhill. A straightened or wobble-only ridge fails this.
        const APEX_MAX = 320, WL_MIN = 300, SPAN_MIN = 600
        const rev = []
        for (let i = 1; i < T.N; i++) {
            const k0 = T.pts[i - 1].k, k1 = T.pts[i].k
            if (k0 !== 0 && k1 !== 0 && Math.sign(k0) !== Math.sign(k1)) rev.push(i)
        }
        const apexes = []
        for (let b = 0; b < rev.length; b++) {
            const i0 = rev[b], i1 = rev[(b + 1) % rev.length]
            let mk = 0, ai = i0
            const span = i1 > i0 ? i1 : i1 + T.N
            for (let w = 0; w < span - i0; w++) {
                const p = T.pts[(i0 + w) % T.N]
                if (Math.abs(p.k) > mk) { mk = Math.abs(p.k); ai = (i0 + w) % T.N }
            }
            const f = T.pts[ai].s / T.len
            if (f >= 0.44 && f <= 0.60 && mk > 0 && 1 / mk <= APEX_MAX) {
                apexes.push({ f, r: 1 / mk, s: T.pts[ai].s, sign: Math.sign(T.pts[ai].k), h: T.pts[ai].h })
            }
        }
        const wl = []
        for (let a = 1; a < apexes.length; a++) wl.push(apexes[a].s - apexes[a - 1].s)
        const alt = apexes.every((a, i) => i === 0 || a.sign !== apexes[i - 1].sign)
        const down = apexes.every((a) => a.h < 0)
        const spanOK = apexes.length > 1 && apexes[apexes.length - 1].s - apexes[0].s >= SPAN_MIN
        check('corkscomb: the Corkscomb is a triple-apex double-S (#511 item 1)',
            apexes.length === 3 && alt && down && spanOK,
            `${apexes.length} apexes ${apexes.map((a) => `${a.sign > 0 ? 'L' : 'R'}${a.r.toFixed(0)}@${a.f.toFixed(2)}`).join(' ')} span ${(apexes.length ? apexes[apexes.length - 1].s - apexes[0].s : 0).toFixed(0)}`)
        check('corkscomb: apexes are wide-set, not a wobble cluster (#511 item 1)',
            wl.length === apexes.length - 1 && wl.every((v) => v >= WL_MIN),
            `wavelengths ${wl.map((v) => v.toFixed(0)).join(', ') || 'none'}`)
    }

    if (c.id === 'drylake') {
        // #530 item 3: the lake bed's character is speed with ONE braking zone.
        // Signature: exactly one tight corner (radius < 140) and it sits at the
        // north-east fold (lap-f 0.40..0.55) at brakeable radius (95..120), and
        // nearly half the lap is flat-out road (r > 500) — the salt straights.
        let tight = []
        for (let i = 0; i < T.N; i++) {
            const k = Math.abs(T.pts[i].k)
            if (k > 1e-9 && 1 / k < 140) tight.push({ f: T.pts[i].s / T.len, r: 1 / k })
        }
        let fold = tight.filter((t) => t.f >= 0.40 && t.f <= 0.55)
        let minFold = fold.reduce((m, t) => Math.min(m, t.r), Infinity)
        check('drylake: one braking zone — the runway hairpin, brakeable not spinable (#530 item 3)',
            tight.length > 0 && tight.every((t) => t.f >= 0.40 && t.f <= 0.55) && minFold >= 95 && minFold <= 120,
            `${tight.length} tight pts, fold min r ${minFold.toFixed(0)}`)
        let flat = 0; let run = 0
        for (let i = 0; i < T.N; i++) {
            const k = Math.abs(T.pts[i].k)
            if (k < 1 / 500) { run += T.pts[i].d; flat = Math.max(flat, run) } else run = 0
        }
        check('drylake: the straights dominate — >= 35% of the lap is flat-out (#530 item 3)',
            flat / T.len >= 0.35, `${((flat / T.len) * 100).toFixed(0)}% flat`)
    }

    const HALF = Tmod.WALL_CEIL + 16
    let crossings = 0
    for (let i = 0; i < T.N; i += 2) {
        for (let j = 0; j < T.N; j += 2) {
            if (i === j) continue
            let arc = Math.abs(T.pts[j].s - T.pts[i].s)
            arc = Math.min(arc, T.len - arc)
            if (arc < 750) continue
            const A = T.pts[i]; const B = T.pts[j]
            if (Math.hypot(A.x - B.x, A.y - B.y) > HALF * 2 + 40) continue
            const ax = Math.cos(A.a + Math.PI / 2); const ay = Math.sin(A.a + Math.PI / 2)
            const bx = Math.cos(B.a + Math.PI / 2); const by = Math.sin(B.a + Math.PI / 2)
            const x1 = A.x - ax * HALF; const y1 = A.y - ay * HALF; const x2 = A.x + ax * HALF; const y2 = A.y + ay * HALF
            const x3 = B.x - bx * HALF; const y3 = B.y - by * HALF; const x4 = B.x + bx * HALF; const y4 = B.y + by * HALF
            if (ccw(x1, y1, x2, y2, x3, y3) * ccw(x1, y1, x2, y2, x4, y4) < 0 &&
                ccw(x3, y3, x4, y4, x1, y1) * ccw(x3, y3, x4, y4, x2, y2) < 0) crossings++
        }
    }
    check(`${c.id}: road never crosses itself`, crossings === 0, `${crossings} crossings`)
    // #782: the whole point of the widen — the surface must be wide enough for
    // two karts side-by-side (pass room), yet the wall must stay outside the HD
    // sim clamp so the cliff ring never drifts into the drivable band.
    check(`${c.id}: asphalt fits two karts side-by-side — room to pass (#782)`, 2 * T.ROAD_R >= 2 * KART.w + 24, `${2 * T.ROAD_R}px asphalt vs ${2 * KART.w}px two karts + 24px slip`)
    { lawGates(c, Tmod, ARTMOD, check) }
    const nearestPt = (arc) => {
        let bp = T.pts[0]; let bd = Infinity
        for (const p of T.pts) { const d = Math.abs(p.s - arc); if (d < bd) { bd = d; bp = p } }
        return { p: bp, d: bd }
    }
    check(`${c.id}: 4 checkpoint gates, every gate on the road`,
        CHECKPOINTS.length === 4 && CHECKPOINTS.every((arc) => {
            const { p, d } = nearestPt(arc)
            // #542: the grown track has ~30px sample spacing — the nearest
            // polyline point to a gate fraction is up to half a step away.
            return d <= 24 && Tmod.surfaceAt(p.x, p.y).surf === 'road'
        }), `${CHECKPOINTS.join(',')}`)
    check(`${c.id}: start/finish sits on the centerline (line on asphalt)`,
        T.pts[0].s === 0 && Tmod.surfaceAt(T.pts[0].x, T.pts[0].y).surf === 'road')

    // #518: the course goes up and down. The profile is closed (no step at the
    // lap line), sits on the 0 datum at the start, and stays arcade-steep.
    let hmin = Infinity; let hmax = -Infinity
    for (const p of T.pts) { hmin = Math.min(hmin, p.h); hmax = Math.max(hmax, p.h) }
    check(`${c.id}: elevation — the lap goes up and down (>= 25px of relief)`, hmax - hmin >= 25, `${(hmax - hmin).toFixed(0)}px (${hmin.toFixed(0)}..${hmax.toFixed(0)})`)
    check(`${c.id}: elevation — start/finish is the flat datum (h=0)`, Math.abs(T.pts[0].h) < 1e-9, T.pts[0].h.toFixed(4))
    check(`${c.id}: elevation — height is continuous across the lap seam`, Math.abs(T.pts[T.N - 1].h - T.pts[0].h) <= 1.5, `${T.pts[T.N - 1].h.toFixed(2)} -> ${T.pts[0].h.toFixed(2)}`)
    check(`${c.id}: elevation — grades capped at 9.5%`, T.maxGrade <= 0.0951, `max ${T.maxGrade.toFixed(3)}`)

    // #530 item 5: trackside props must be PLANTED on their terrain elevation,
    // not painted at a fixed horizon offset. Each SCENERY item carries `elev`, the
    // ground height it stands on (the live 1D profile along s; the renderer anchors
    // its foot to that via spriteFootShift). A prop that ignores h — the pre-#530
    // look — reds these gates: elev collapses to a constant, or diverges from the
    // track height at the prop's nearest point.
    {
        const sc = Tmod.SCENERY
        const finite = sc.every((s) => Number.isFinite(s.elev) && Number.isInteger(s.si) && T.pts[s.si])
        check(`${c.id}: props carry a terrain elevation (#530 item 5)`, finite && sc.length > 0,
            `${sc.length} props, ${sc.filter((s) => Number.isFinite(s.elev)).length} with elev`)
        // elev must equal the ground height of the leg the prop visually belongs to
        // (its placement centreline point si), and that point must actually be the
        // lateral neighbour — not a distant leg that happens to pass close in 2D.
        let maxOff = 0; let maxRun = 0
        for (const s of sc) {
            const p = T.pts[s.si]
            maxOff = Math.max(maxOff, Math.abs(s.elev - p.h))
            maxRun = Math.max(maxRun, Math.hypot(p.x - s.x, p.y - s.y))
        }
        check(`${c.id}: props sit on their terrain — elev is that leg's ground height (#530 item 5)`, maxOff < 1e-6,
            `max |elev - pts[si].h| ${maxOff.toFixed(2)}px`)
        check(`${c.id}: that leg is the prop's lateral neighbour (not a distant leg) (#530 item 5)`,
            maxRun <= Tmod.WALL_CEIL + 240 + 120 + 5, `max prop-to-centreline ${maxRun.toFixed(0)}px`)
        let emin = Infinity; let emax = -Infinity
        for (const s of sc) { emin = Math.min(emin, s.elev); emax = Math.max(emax, s.elev) }
        check(`${c.id}: props elevate with the ground they stand on (#530 item 5)`, emax - emin >= 25,
            `elev spread ${(emax - emin).toFixed(0)}px (${emin.toFixed(0)}..${emax.toFixed(0)})`)
    }

    // #518: gravity is real in the sim — same throttle, same surface: the
    // downhill section must outrun the uphill one within the same tick budget.
    {
        const sv = await loadSim()
        const up = T.pts.find((p) => p.grade >= 0.045)
        const dn = T.pts.find((p) => p.grade <= -0.045)
        const runAt = (p) => {
            const gg = sv.makeGame(2)
            gg.phase = 'race'
            const Q = gg.karts[0]
            Q.v = 5; Q.lapStart = -999
            for (let i = 0; i < 40; i++) {
                Q.x = p.x; Q.y = p.y; Q.a = p.a; Q.idx = p.i; Q.hint = p.i
                sv.step(gg, { u: true })
            }
            return Q.v
        }
        const vd = runAt(dn); const vu = runAt(up)
        check(`${c.id}: gravity — flat-out downhill outruns uphill on the same slope law`, vd - vu >= 0.6, `v down ${vd.toFixed(2)} vs up ${vu.toFixed(2)}`)
    }

    // #513: the layout must actually follow its reference circuit. Normalise the
    // game centerline and the map centreline to the same box; mean point-to-point
    // distance (both ways, best of direct/mirror) must stay under 3% of the box.
    if (REFERENCES[c.id]) {
        const ref = REFERENCES[c.id]
        const gamePts = T.pts.map((p) => [p.x, p.y])
        const d = bestShapeDistance(gamePts, ref.pts)
        check(`${c.id}: layout follows ${ref.name} (avg distance <= 3% of box)`,
            d <= 0.03, `${(d * 100).toFixed(2)}%`)
        // average distance alone forgives a missing lobe; cap the worst local
        // deviation too, so signature features cannot be quietly smoothed away
        // #511 item 1: re-measured with the Corkscomb woven into the ridge
        // (triple-apex double-S). The worst local gap is the keyhole pinch
        // (spread leg, README "honest gaps"), not a smoothed-away feature —
        // the new course bbox re-normalised it from ~17% to ~18.6%. The
        // Corkscomb section itself sits ON the traced line (avg improved).
        // #1669 retighten: the fork legs and keyhole pinch came back toward the
        // traced line (scripts/comet-retighten.mjs), so the caps move down with
        // the measurement. The old caps {sandbank 0.12, corkscomb 0.19} ride as
        // the revert-mutant headroom — replaying the pre-retighten TIGHTEN (the
        // #511 note below) measures 9.5%/18.6% and dies on these lines.
        const WORST_CAP = { sandbank: 0.10, corkscomb: 0.185 }
        const A = resample(normalize(ref.pts), 240)
        const G = resample(normalize(gamePts), 240)
        const dm2 = shapeDistance(gamePts, ref.pts.map(([x, y]) => [1 - x, y]))
        const Ar = d <= dm2 ? A : A.map(([x, y]) => [1 - x, y])
        let worst = 0
        for (const [x, y] of Ar) {
            let m = Infinity
            for (const [gx, gy] of G) { const dd = Math.hypot(x - gx, y - gy); if (dd < m) m = dd }
            if (m > worst) worst = m
        }
        check(`${c.id}: no route feature is smoothed away (worst local distance <= ${100 * WORST_CAP[c.id]}%)`,
            worst <= WORST_CAP[c.id], `worst ${(worst * 100).toFixed(1)}%`)
        // #3188: side-by-sides are OUTPUT, never tracked input — writing them
        // over the committed docs/ refs dirtied the tree and mutateguard then
        // refused every later mutant run (stomp/skyward/roller, nightly
        // 45450160001). Generated art lives in the gitignored scripts/.shots/.
        const shotsDir = join(dirname(fileURLToPath(import.meta.url)), '.shots')
        mkdirSync(shotsDir, { recursive: true })
        const png = join(shotsDir, `comet-ref-${c.id}.png`)
        drawSideBySide(png, ref.pts, gamePts)

        // #513: the slow corners are real braking corners — the autopilot must
        // shed speed well below flat-out to make them (and still win, below).
        const sim = await loadSim()
        const g = sim.makeGame(0)
        let minV = Infinity; let n = 0
        while (!g.end && n < 60 * 300) { sim.step(g, sim.decide(g)); if (g.phase === 'race') minV = Math.min(minV, g.karts[0].v); n++ }
        check(`${c.id}: autopilot brakes for the slow corners (min v < 5.5)`, minV < 5.5, `min v ${minV.toFixed(2)}`)
    }

    const sim = await loadSim()
    const race = (seed) => {
        const g = sim.makeGame(seed)
        let n = 0
        while (!g.end && n < 60 * 300) { sim.step(g, sim.decide(g)); n++ }
        return g
    }
    console.log(`— ${c.id}: the win (autopilot from P7) —`)
    // #1498: the widen must pay AT RACE SPEED. Jon: "at race speed with rivals
    // around, find where it turns into wall-bumping." The autopilot GPs above
    // are the probe: total player bumps across the four seeds stay inside the
    // budget pinned here (the narrow pre-#1498 132px clamp blows it — mutant).
    let bumpTot = 0
    for (const seed of [0, 7, 9, 42]) {
        const g = race(seed)
        bumpTot += g.events.filter(ev => ev.e === 'bump' && ev.who === sim.PLAYER.name).length
    }
    check(`${c.id}: autopilot holds the widened corridor at race speed — player bumps ${bumpTot} <= ${BUMP_CAP[c.id] ?? 8} across 4 GPs (#1498)`,
        bumpTot <= (BUMP_CAP[c.id] ?? 8), `player bumps ${bumpTot}`)
    const results = []
    for (const seed of [0, 7, 9, 42]) {
        const g = race(seed)
        const P = g.karts[0]
        results.push({ seed, end: g.end, place: P.place, laps: P.lap })
        check(`${c.id} seed ${seed}: autopilot wins the ${sim.LAPS}-lap GP from P7`, g.end === 'win' && P.place === 1 && P.lap === sim.LAPS,
            `end=${g.end} place=${P.place} lap=${P.lap}`)
        check(`${c.id} seed ${seed}: game binds the selected course`, g.course === c.id, g.course)
    }
    check(`${c.id}: drift ladder pays in a REAL race, not just the treadmill (apex grace, #471)`, (() => {
        const g = sim.makeGame(3)
        const banked = [0, 0, 0]
        let n = 0
        while (!g.end && n < 60 * 300) {
            sim.step(g, sim.decide(g))
            for (const ev of g.events.splice(0)) if (ev.e === 'boost' && ev.who === 'COMET') banked[ev.tier]++
            n++
        }
        return banked[0] + banked[1] + banked[2] >= 3 && banked[2] >= 1
    })(), (() => {
        const g = sim.makeGame(3)
        const banked = [0, 0, 0]
        let n = 0
        while (!g.end && n < 60 * 300) {
            sim.step(g, sim.decide(g))
            for (const ev of g.events.splice(0)) if (ev.e === 'boost' && ev.who === 'COMET') banked[ev.tier]++
            n++
        }
        return `banked ${banked[0]} blue, ${banked[1]} violet, ${banked[2]} gold`
    })())
    check(`${c.id}: field is a race, not a procession: top rival within 6 s of the win`, (() => {
        const g = race(7)
        const finishers = g.karts.filter((k) => k.finished)
        return finishers.length >= 2 ? finishers[1].finishT - finishers[0].finishT <= 360 : finishers.length === 1
    })(), (() => { const g = race(7); const f = g.karts.filter((k) => k.finished); return f.length > 1 ? `gap ${((f[1].finishT - f[0].finishT) / 60).toFixed(1)}s` : 'field lapped' })())
    check(`${c.id}: rivals make seeded mistakes (spin/wide events)`, (() => {
        let errs = 0
        for (const s of [0, 7, 9, 42]) {
            const g = sim.makeGame(s)
            let n = 0
            while (!g.end && n < 60 * 300) {
                sim.step(g, sim.decide(g)); n++
                errs += g.events.filter((ev) => ev.e === 'spin' && ev.who !== 'COMET').length
            }
        }
        return errs > 0
    })())

    // #1687: the field drives the drift ladder DELIBERATELY. Pin the shape the
    // DRIFT_PLAN promises in real races (4 GPs, seeds 0/7/9/42): materially
    // more tier-points than the luck-of-the-corner baseline it replaced, more
    // violet releases, and no new off-road drama bought with the upgrade. The
    // gold ambition by NAME is judged across courses after the loop (GOLD_GRAD).
    {
        let pts = 0, blu = 0, vio = 0, gold = 0, spins = 0, links = 0
        for (const seed of [0, 7, 9, 42]) {
            const g = sim.makeGame(seed)
            let n = 0
            while (!g.end && n < 60 * 300) {
                sim.step(g, sim.decide(g))
                for (const ev of g.events.splice(0)) {
                    if (ev.e === 'link') links++
                    if (ev.e === 'boost' && ev.who !== sim.PLAYER.name) {
                        pts += ev.tier + 1
                        if (ev.tier === 0) blu++
                        else if (ev.tier === 1) vio++
                        else {
                            gold++
                            if (ev.who === 'BLAZE' || ev.who === 'DUSTY') GOLD_GRAD.front++
                            else if (ev.who === 'ZEPPA' || ev.who === 'GRIZZ') GOLD_GRAD.back++
                        }
                    } else if (ev.e === 'spin' && ev.who !== sim.PLAYER.name) spins++
                }
                n++
            }
        }
        check(`${c.id}: field chains the ladder for tier-points ${pts} >= ${CHAIN_PTS_MIN[c.id]} (#1687)`,
            pts >= CHAIN_PTS_MIN[c.id], `b/v/g ${blu}/${vio}/${gold}`)
        check(`${c.id}: deliberate banking pays violet ${vio} >= ${CHAIN_VIO_MIN[c.id]} across 4 GPs (#1687)`,
            vio >= CHAIN_VIO_MIN[c.id], `violets ${vio}`)
        check(`${c.id}: the chain is alive — ${links} links across 4 GPs >= ${LINK_MIN[c.id]} (#1690)`,
            links >= LINK_MIN[c.id], `links ${links}`)
        if (CORNER_VIO_MIN[c.id]) {
            check(`${c.id}: corner-reactive ambition pays violet ${vio} >= ${CORNER_VIO_MIN[c.id]} (#1690)`,
                vio >= CORNER_VIO_MIN[c.id], `violets ${vio}`)
        }
        check(`${c.id}: economy upgrade adds no drama — rival spins ${spins} <= ${CHAIN_SPIN_MAX[c.id]} (#1687)`,
            spins <= CHAIN_SPIN_MAX[c.id], `spins ${spins}`)
    }

    console.log(`— ${c.id}: the lap gate (infield-cut probe) —`)
    {
        const m = await loadSim()
        const g = m.makeGame(3)
        g.phase = 'race'
        const P = g.karts[0]
        const p = T.pts[T.N - 8]
        P.x = p.x; P.y = p.y; P.a = p.a; P.idx = T.N - 8; P.hint = T.N - 8; P.v = 8; P.cp = 0; P.lap = 0
        // #426 fix: the grown world made this probe coast ~240px short of the
        // line, so even the gateless mutant banked nothing and the probe was
        // blind. Throttle it across the line: cp stays 0, no lap may bank.
        for (let i = 0; i < 90; i++) m.step(g, { u: true })
        check(`${c.id}: cutting the line without checkpoints banks NO lap`, P.lap === 0, `lap ${P.lap}, s ${T.pts[P.idx].s.toFixed(0)}/${T.len.toFixed(0)}`)
    }

    console.log(`— ${c.id}: the drift ladder —`)
    {
        // pin the ladder test on the circuit's LONGEST gentle FAST sweeper (the
        // banked loop of Daytona/Laguna, r ~700–3300 post-#542): throttle holds flat-out
        // there, so a held drift can run the whole arc and bank the gold comet.
        // A fixed index is wrong once the layouts are reference-shaped (#513).
        let bi = 0; let bbest = 0; let bcur = 0; let bstart = 0
        for (let i = 0; i < T.N; i++) {
            const k = Math.abs(T.pts[i].k)
            if (k > 1 / 3300 && k < 1 / 700) { if (bcur === 0) bstart = i; bcur++ } else { if (bcur > bbest) { bbest = bcur; bi = bstart } bcur = 0 }
        }
        if (bcur > bbest) { bbest = bcur; bi = bstart }
        const pinIdx = (bi + Math.floor(bbest / 2)) % T.N
        const g = sim.makeGame(5)
        g.phase = 'race'
        const P = g.karts[0]
        P.v = 6; P.lapStart = -999
        const p = T.pts[pinIdx]
        const pin = () => { P.x = p.x; P.y = p.y; P.a = p.a; P.idx = pinIdx; P.hint = pinIdx }
        pin()
        for (let i = 0; i < 170; i++) { pin(); sim.step(g, { u: true, r: true, drift: true }) }
        const held = P.driftT >= sim.TIERS[2].t
        sim.step(g, { u: true })
        const boosted = P.boostT > 0 && P.boostTier === 2
        check(`${c.id}: hold 165+ ticks of drift → gold turbo on release`, held && boosted,
            `driftT held=${held} boostT=${P.boostTier >= 0 ? P.boostT : 0} tier=${P.boostTier}`)
        const g2 = sim.makeGame(5)
        g2.phase = 'race'
        const Q = g2.karts[0]
        Q.v = 6
        const pin2 = () => { Q.x = p.x; Q.y = p.y; Q.a = p.a; Q.idx = pinIdx; Q.hint = pinIdx }
        pin2()
        for (let i = 0; i < 70; i++) { pin2(); sim.step(g2, { u: true, r: true, drift: true }) }
        sim.step(g2, { u: true })
        check(`${c.id}: a short drift pays tier 0 only`, Q.boostTier === 0, `tier ${Q.boostTier}`)
    }

    console.log(`— ${c.id}: the LINK chain law (#1690) —`)
    {
        // Rail the player mid-sweeper (the gold-ladder rig) and drive the
        // chain end to end: the first blue banks plain; a re-seat inside the
        // live boost inherits the carry and LINKS x1 extended; the carry makes
        // violet drivable for x2, which lifts the speed ceiling past the old
        // tier cap; gold completes x3; a drained boost resets the chain; and a
        // no-pay dump mid-boost breaks the chain while the boost survives.
        let bi = 0; let bbest = 0; let bcur = 0; let bstart = 0
        for (let i = 0; i < T.N; i++) {
            const k = Math.abs(T.pts[i].k)
            if (k > 1 / 3300 && k < 1 / 700) { if (bcur === 0) bstart = i; bcur++ } else { if (bcur > bbest) { bbest = bcur; bi = bstart } bcur = 0 }
        }
        if (bcur > bbest) { bbest = bcur; bi = bstart }
        const pinIdx = (bi + Math.floor(bbest / 2)) % T.N
        const p = T.pts[pinIdx]
        const base0 = Math.round(sim.TIERS[0].dur * 1.45)
        const base1 = Math.round(sim.TIERS[1].dur * 1.45)
        const g = sim.makeGame(5)
        g.phase = 'race'
        const P = g.karts[0]
        P.v = 6; P.lapStart = -999
        const pin = () => { P.x = p.x; P.y = p.y; P.a = p.a; P.idx = pinIdx; P.hint = pinIdx }
        const L = []
        const run = (n, drift) => {
            for (let i = 0; i < n; i++) {
                pin()
                sim.step(g, { u: true, r: true, drift })
                for (const ev of g.events.splice(0)) if (ev.e === 'link' && ev.who === 'COMET') L.push(ev)
            }
        }
        run(56, true); run(3, false)
        check(`${c.id}: first blue banks plain boost, the chain has not started (#1690)`,
            P.boostT > 0 && P.link === 0 && L.length === 0, `boostT ${P.boostT} link ${P.link}`)
        run(40, true)
        const seeded = P.charge
        check(`${c.id}: re-seat inside a live boost seeds the carry (#1690)`,
            seeded > 40, `charge ${seeded.toFixed(1)} after 40 held ticks (unseeded ceiling 40)`)
        run(1, false)
        check(`${c.id}: mid-boost blue release LINKS x1, extended past base (#1690)`,
            L.length === 1 && L[0].n === 1 && P.link === 1 && P.boostT > base0, `boostT ${P.boostT} (base ${base0})`)
        run(80, true); run(1, false)
        check(`${c.id}: carry makes violet drivable — LINK x2 keeps the higher tier (#1690)`,
            L.length === 2 && L[1].n === 2 && L[1].tier === 1 && P.boostTier === 1 && P.boostT > base1,
            `boostT ${P.boostT} (base ${base1}) tier ${P.boostTier}`)
        let maxV = 0
        for (let i = 0; i < 20; i++) { pin(); sim.step(g, { u: true, r: true }); maxV = Math.max(maxV, P.v) }
        check(`${c.id}: the x2 chain lifts the ceiling past the old tier cap (#1690)`,
            maxV > sim.CFG.top + sim.TIERS[1].over + 0.35,
            `maxV ${maxV.toFixed(2)} (old cap ${(sim.CFG.top + sim.TIERS[1].over).toFixed(2)})`)
        run(113, true); run(1, false)
        check(`${c.id}: the chain runs to gold at the x3 cap (#1690)`,
            L.length === 3 && L[2].n === 3 && L[2].tier === 2 && P.link === 3,
            `links ${L.map((e) => e.n).join(',')}`)
        run(270, false)
        check(`${c.id}: a drained boost resets the chain (#1690)`,
            P.boostT === 0 && P.link === 0 && P.linkCarry === 0,
            `boostT ${P.boostT} link ${P.link}`)
        run(56, true); run(3, false); run(40, true); run(1, false)
        check(`${c.id}: the chain restarts after the drain (#1690)`,
            L.length === 4 && L[3].n === 1 && P.link === 1, `links ${L.map((e) => e.n).join(',')}`)
        run(20, true)
        const boostBefore = P.boostT
        run(1, false)
        check(`${c.id}: a no-pay dump breaks the chain but keeps the boost (#1690)`,
            P.charge === -1 && P.link === 0 && P.boostT > 0 && boostBefore > 0,
            `boostT ${boostBefore} -> ${P.boostT}, link ${P.link}`)
    }

    console.log(`— ${c.id}: the never-dump bridge rail (#5758) —`)
    {
        // #5758: a chaining rival (front-of-pack skill, boost live) pinned
        // mid-straight with a runt charge must HOLD the charge across the
        // straight instead of dumping it — the never-dump bridge + the #517
        // tap-tap. driftT >= 50 proves the bridge ran (a bridge without
        // steering dies in the 9-tick grace); charge < blue proves it held a
        // sub-bank charge; link === 1 proves the chain survived untouched.
        const rail = railBridge(sim, T)
        check(`${c.id}: the rail's straight is straighter than the chain window sees (#5758)`,
            rail.pinsOk, `pin ${rail.pin} aheadK ${rail.best.toExponential(2)} < kBend ${sim.DRIFT_PLAN.kBend.toExponential(2)} over W=${rail.W}`)
        check(`${c.id}: a chaining rival bridges the runt charge across the straight, never dumps it (#5758)`,
            rail.link === 1 && !rail.dumped && rail.driftT >= 50 && rail.charge < sim.TIERS[0].t && rail.boostT > 0,
            `link ${rail.link} driftT ${rail.driftT} charge ${rail.charge.toFixed(1)} boostT ${rail.boostT} dumped ${rail.dumped}`)
    }

    console.log(`— ${c.id}: straights do not charge (#478) —`)
    {
        // #478 item 2: charge must be earned in bends, not on the clock.
        // The longest |k| ≤ 2e-4 stretch (everything the grown world still
        // calls near-straight) must accrue under half a tick of charge per
        // held tick and stay under the blue gate — the old time-based rule
        // accrues 1.0/tick there and farms tiers without a corner.
        const STRAIGHT_K = 2e-4
        let bi = 0; let blen = 0; let bcur = 0; let bstart = 0
        for (let i = 0; i < T.N * 2; i++) {
            if (Math.abs(T.pts[i % T.N].k) <= STRAIGHT_K) { if (bcur === 0) bstart = i; bcur++; if (bcur > blen) { blen = bcur; bi = bstart } } else bcur = 0
        }
        const p = T.pts[(bi + 2) % T.N]
        const g = sim.makeGame(7)
        g.phase = 'race'
        const P = g.karts[0]
        P.v = 8.2; P.lapStart = -999
        P.x = p.x; P.y = p.y; P.a = p.a; P.idx = (bi + 2) % T.N; P.hint = P.idx
        let maxC = -1; let ticks = 0
        for (let i = 0; i < 400 && !P.finished; i++) {
            if (((P.idx - bi) + T.N) % T.N >= blen) break
            const q = T.pts[P.idx]
            const lat = (P.x - q.x) * -Math.sin(q.a) + (P.y - q.y) * Math.cos(q.a)
            const s = lat > 8 ? 'l' : lat < -8 ? 'r' : ((i % 24) < 12 ? 'r' : 'l')
            sim.step(g, { u: true, drift: true, [s]: true })
            ticks++
            maxC = Math.max(maxC, P.charge)
        }
        const cap = Math.min(45, ticks * 0.5)
        check(`${c.id}: held-drift + steer taps on the longest straight bank no tier (#478)`,
            maxC < cap, `${maxC.toFixed(1)} charge in ${ticks} straight ticks (cap ${cap.toFixed(1)})`)
    }

    console.log(`— ${c.id}: the pack reads + the ladder announces (#426) —`)
    {
        const m = await loadSim()
        const g = m.makeGame(3)
        const crosses = [0, 0, 0]
        let brakeTicks = 0; let rivalBrake = 0; let n = 0
        while (!g.end && n < 60 * 300) {
            m.step(g, m.decide(g)); n++
            brakeTicks += g.karts[0].braking
            for (let i = 1; i < g.karts.length; i++) rivalBrake += g.karts[i].braking
            for (const ev of g.events.splice(0)) if (ev.e === 'tier' && ev.who === 'COMET') crosses[ev.tier]++
        }
        check(`${c.id}: charging announces every tier crossing (blue/violet/gold events)`,
            crosses[0] >= 1 && crosses[1] >= 1 && crosses[2] >= 1,
            `tier events: ${crosses[0]} blue, ${crosses[1]} violet, ${crosses[2]} gold`)
        check(`${c.id}: brake lights light under braking, player and field`,
            brakeTicks >= 30 && rivalBrake >= 30, `player ${brakeTicks} ticks, rivals ${rivalBrake}`)
    }

    console.log(`— ${c.id}: determinism —`)
    {
        const run = (seed) => {
            const g = sim.makeGame(seed)
            const samples = []
            let n = 0
            while (!g.end && n < 60 * 300) {
                sim.step(g, sim.decide(g)); n++
                if (n % 120 === 0) samples.push(sim.stateHash(g))
            }
            return { samples, final: sim.stateHash(g), end: g.end }
        }
        const a = run(7); const b = run(7); const c2 = run(9)
        check(`${c.id} seed 7 twice → identical sample hashes`, JSON.stringify(a.samples) === JSON.stringify(b.samples), `${a.samples.length} samples`)
        check(`${c.id} seed 7 twice → identical final hash + outcome`, a.final === b.final && a.end === b.end, `${a.final} ${a.end}`)
        check(`${c.id} seed 9 → different hash`, c2.final !== a.final, `${c2.final} vs ${a.final}`)
    }

    console.log(`— ${c.id}: the look (palette ${c.palette}) —`)
    {
        const { paletteFor } = await import('../src/games/CometDrift/art.js')
        const PAL = paletteFor(c.palette)
        const rgb = (h) => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)]
        const lum = (h) => { const [r, g, b] = rgb(h); return r * 0.299 + g * 0.587 + b * 0.114 }
        const [rr, rg, rb] = rgb(PAL.road)
        check(`${c.id}: the road is slate (blue-dark, low saturation)`, rb >= rr && Math.abs(rr - rg) < 20 && rr < 90, PAL.road)
        const strata = ['rockShadow', 'rockDark', 'rockMid', 'rockLight', 'rimLit'].map((k) => PAL[k])
        check(`${c.id}: walls carry 5 strata brightening foot-to-rim`, strata.every(Boolean) && strata.every((col, i) => i === 0 || lum(col) > lum(strata[i - 1])),
            strata.map((col) => col && Math.round(lum(col))).join('<'))
        check(`${c.id}: no painted kerb or centre-line chrome (canyon, not circuit)`, !('kerbA' in PAL) && !('center' in PAL))
        check(`${c.id}: asphalt wears into wheel grooves (darker than the road)`, lum(PAL.groove) < lum(PAL.road), `${PAL.groove} vs ${PAL.road}`)
    }
}

// #1687: tier ambition rides the SKILL ladder. The front markers (BLAZE,
// DUSTY — the gold-target skills) must out-chase the back markers (ZEPPA,
// GRIZZ — blue targets) for gold across the pack's four courses. Luck is
// near-flat by name (pre-#1687 measured 287 vs 251); intent is not (313/209).
check('#1687: the field drives the ladder on purpose — front markers out-gold the back markers 1.30x',
    GOLD_GRAD.front >= 1.3 * GOLD_GRAD.back, `front ${GOLD_GRAD.front} vs back ${GOLD_GRAD.back}`)
{
    const s0 = await loadSim()
    check('#1687: DRIFT_PLAN targets escalate down the skill ladder (gold/violet/blue by tier)',
        s0.DRIFT_PLAN.target(0.86) === s0.TIERS[2].t && s0.DRIFT_PLAN.target(0.82) === s0.TIERS[1].t && s0.DRIFT_PLAN.target(0.79) === s0.TIERS[0].t,
        `${s0.DRIFT_PLAN.target(0.86)}/${s0.DRIFT_PLAN.target(0.82)}/${s0.DRIFT_PLAN.target(0.79)}`)
    check('#1687: the certified autopilot line keeps its own hold rule (decide is not re-planned by DRIFT_PLAN)',
        /if \(driftSmart\) \{\s*if \(k\.v > 5 && bend\) inp\.drift = true/.test(readFileSync(SIM, 'utf8')))
}

// #1690: the LINK chain + corner-reactive ambition laws, pure exports —
// the rail rig above drives them; these gate the law itself.
{
    const s0 = await loadSim()
    const { LINK, DRIFT_PLAN, TIERS } = s0
    check('#1690: LINK config is a sane chain (real ext, cap>=2, carry seeds under blue, cap lift)',
        LINK.ext >= 0.2 && LINK.max >= 3 && LINK.carry > 0 && LINK.carry * TIERS[0].t < TIERS[1].t && LINK.overAdd > 0,
        `ext ${LINK.ext} max ${LINK.max} carry ${LINK.carry} overAdd ${LINK.overAdd}`)
    check('#1690: the carry is sized so blue-violet-gold closes inside the linked boosts',
        TIERS[1].t - TIERS[0].t * LINK.carry <= TIERS[0].dur * 1.45 * (1 + LINK.ext) - 1 &&
        TIERS[2].t - TIERS[1].t * LINK.carry <= TIERS[1].dur * 1.45 * (1 + 2 * LINK.ext) - 1,
        `violet ${(TIERS[1].t - TIERS[0].t * LINK.carry).toFixed(1)} ticks vs budget ${(TIERS[0].dur * 1.45 * (1 + LINK.ext)).toFixed(1)}; gold ${(TIERS[2].t - TIERS[1].t * LINK.carry).toFixed(1)} vs ${(TIERS[1].dur * 1.45 * (1 + 2 * LINK.ext)).toFixed(1)}`)
    check('#1690: reachIdx reads the brake horizon — hairpin gold-reach, bend violet-reach, sweeper none',
        DRIFT_PLAN.reachIdx(1 / 900) === 2 && DRIFT_PLAN.reachIdx(1 / 2000) === 1 && DRIFT_PLAN.reachIdx(1 / 5000) === 0)
    check('#1690: a bend raises ambition one tier above the skill base; the straight pays the base',
        DRIFT_PLAN.targetIdx(0.86, 1 / 900) === 2 && DRIFT_PLAN.targetIdx(0.83, 1 / 900) === 2 &&
        DRIFT_PLAN.targetIdx(0.83, 1 / 5000) === 1 && DRIFT_PLAN.targetIdx(0.79, 1 / 2000) === 1 &&
        DRIFT_PLAN.targetIdx(0.79, 1 / 5000) === 0,
        `front/hairpin ${DRIFT_PLAN.targetIdx(0.83, 1 / 900)}, mid/bend ${DRIFT_PLAN.targetIdx(0.79, 1 / 2000)}`)
    check('#1690: the raise never puts a blue-base skill on the gold chase (the #1687 gradient law)',
        DRIFT_PLAN.targetIdx(0.79, 1 / 900) === 1 && DRIFT_PLAN.targetIdx(0.7, 1 / 900) === 1)
    check('#1690: skill-only target() survives for the certified line (static shape unchanged)',
        DRIFT_PLAN.target(0.86) === TIERS[2].t && DRIFT_PLAN.target(0.82) === TIERS[1].t && DRIFT_PLAN.target(0.79) === TIERS[0].t)
    const simSrc1690 = readFileSync(SIM, 'utf8')
    check('#1690: brain wires the target to the live brake curvature, not the static skill line',
        /const tIdx = chaining\s*\?\s*Math\.min\(DRIFT_PLAN\.targetIdx\(skill, kmax\), DRIFT_PLAN\.chainTarget\)\s*:\s*DRIFT_PLAN\.targetIdx\(skill, kmax\)/.test(simSrc1690) &&
        // #5769 item 3: the hungry shape evolved — the flat TIERS[tIdx].t
        // comparison became the gradient charge target, still capped by the
        // same tIdx (the tIdx line above stays pinned verbatim).
        /const hungry = k\.charge < DRIFT_PLAN\.chargeTarget\(skill, kmax, tIdx\)/.test(simSrc1690))
    check('#1690: chain breakage is coded at both seams — drained boost and spin reset link+carry',
        /if \(k\.boostT === 0\) \{ k\.boostTier = -1; k\.link = 0; k\.linkCarry = 0 \}/.test(simSrc1690) &&
        /k\.driftT = 0; k\.charge = -1; k\.driftG = 0\n\s*k\.link = 0; k\.linkCarry = 0/.test(simSrc1690))
    check('#1690: a no-pay dump during a live boost breaks the chain (no ext/carry survives it)',
        /else if \(k\.boostT > 0\) \{[\s\S]{0,240}?k\.link = 0; k\.linkCarry = 0/.test(simSrc1690))
}

// #5758: chain-ambition laws — the skill floor splits the front markers from
// the field, the cap is violet, and the brain wires the never-dump bridge +
// the #517 tap-tap. Pure exports + source pins, like the #1690 block above.
{
    const s0 = await loadSim()
    const { RIVALS, DRIFT_PLAN, TIERS } = s0
    const skills = RIVALS.map((r) => r.skill).sort((a, b) => b - a)
    check('#5758: chainSkill splits the front markers from the field (<= 2nd skill, > 3rd)',
        DRIFT_PLAN.chainSkill <= skills[1] && DRIFT_PLAN.chainSkill > skills[2],
        `chainSkill ${DRIFT_PLAN.chainSkill} vs 2nd ${skills[1]} / 3rd ${skills[2]}`)
    check('#5758: the chain cap is violet, a real tier below gold',
        DRIFT_PLAN.chainTarget === 1 && 1 < TIERS.length && TIERS[1].t < TIERS[2].t)
    const simSrc5758 = readFileSync(SIM, 'utf8')
    check('#5758: brain gates the chain hunt on a live boost + the skill floor',
        /const chaining = k\.boostT > 0 && skill >= DRIFT_PLAN\.chainSkill/.test(simSrc5758))
    check('#5758: the never-dump clause fires only mid-boost, on-road, under the blue gate',
        /if \(!inp\.drift && chaining && onRoad && k\.driftT < DRIFT_PLAN\.hold && k\.charge < TIERS\[0\]\.t\)/.test(simSrc5758))
    check('#5758: the bridge taps the steer the #517 way, phase-locked to driftT',
        /const tap = \(k\.driftT >> 2\) & 1\s+inp\.l = tap === 1\s+inp\.r = tap === 0/.test(simSrc5758))
}

// #5769 item 3: the raise has a gradient inside it — chargeTarget scales the
// climb from the skill base to the raised tier by the brake horizon's
// severity (sweeper half, hairpin full). The tier laws (#1687 ceiling, #5758
// chain cap) are pinned above and stay untouched; these gates pin the gradient
// itself, so flattening reachFrac back to a step dies here.
{
    const s0 = await loadSim()
    const { RIVALS, DRIFT_PLAN, TIERS } = s0
    const capOf = (skill, kAhead) => {
        const chaining = skill >= DRIFT_PLAN.chainSkill // the gate's stand-in for a live boost
        const tIdx = DRIFT_PLAN.targetIdx(skill, kAhead)
        return chaining ? Math.min(tIdx, DRIFT_PLAN.chainTarget) : tIdx
    }
    const ambition = (skill, kAhead) => DRIFT_PLAN.chargeTarget(skill, kAhead, capOf(skill, kAhead))
    // the NON-chaining cap: what a rival aims with no boost live (the chain
    // cap is a boost-time overlay, gated separately below)
    const ambitionNC = (skill, kAhead) => DRIFT_PLAN.chargeTarget(skill, kAhead, DRIFT_PLAN.targetIdx(skill, kAhead))
    check('#5769: the raise is a gradient — a sweeper buys half the climb, a hairpin the full climb',
        ambition(0.8, 1 / 2000) < ambition(0.8, 1 / 900) && ambition(0.83, 1 / 2000) < ambition(0.83, 1 / 900),
        `back ${ambition(0.8, 1 / 2000)}/${ambition(0.8, 1 / 900)}, mid ${ambition(0.83, 1 / 2000)}/${ambition(0.83, 1 / 900)}`)
    check('#5769: ambition is monotone in corner severity — base <= sweeper <= hairpin, every rival',
        RIVALS.every((r) => {
            const base = ambitionNC(r.skill, 1 / 5000)
            const sweep = ambitionNC(r.skill, 1 / 2000)
            const hair = ambitionNC(r.skill, 1 / 900)
            return base <= sweep && sweep <= hair && hair <= TIERS[2].t
        }))
    check('#5769: a flat horizon pays the skill base (the raise only spends on corners)',
        RIVALS.every((r) => ambitionNC(r.skill, 1 / 5000) === DRIFT_PLAN.target(r.skill)))
    check('#5769: the #5758 chain cap survives the gradient — a chaining front marker never aims past violet',
        ambition(0.86, 1 / 2000) === TIERS[1].t && ambition(0.86, 1 / 900) === TIERS[1].t &&
        ambition(0.845, 1 / 900) === TIERS[1].t,
        `BLAZE sweep ${ambition(0.86, 1 / 2000)} / hair ${ambition(0.86, 1 / 900)}`)
    check('#5769: the gradient never demotes the front — a not-chaining front marker keeps its gold base',
        ambitionNC(0.86, 1 / 2000) === TIERS[2].t && ambitionNC(0.845, 1 / 900) === TIERS[2].t)
    check('#5769: the #1687 law survives in charge space — a blue-base skill never climbs past violet',
        DRIFT_PLAN.chargeTarget(0.79, 1 / 900, DRIFT_PLAN.targetIdx(0.79, 1 / 900)) === TIERS[1].t &&
        DRIFT_PLAN.chargeTarget(0.7, 1 / 900, DRIFT_PLAN.targetIdx(0.7, 1 / 900)) === TIERS[1].t)
    const simSrc5769 = readFileSync(SIM, 'utf8')
    check('#5769: reachFrac is the half/full step it claims (a flat-step mutant fails here)',
        DRIFT_PLAN.reachFrac(1 / 2000) === 0.5 && DRIFT_PLAN.reachFrac(1 / 900) === 1)
    check('#5769: brain spends the gradient, capped by tIdx (source pin)',
        /const hungry = k\.charge < DRIFT_PLAN\.chargeTarget\(skill, kmax, tIdx\)/.test(simSrc5769))
}

// #5789 exit discipline: the !hungry branch of the rival drift ladder banks
// onto the exit straight (the next exitWin track points all straighter than
// kBend) instead of holding through the brake window's next bend. On wide
// tracks the brake window already empties on the exit; on bend-dense drylake
// the corners chain corner-to-corner, `bend` never empties, and without this
// the whole ambition stack (#1687 hold-everything → #5758 chain → #5769
// gradient) cannot fire there at all. The hungry branch keeps the chain
// horizon — a climb is never cut. The drylake CORNER_VIO floor (260) is the
// outcome gate; these pins are the shape gate.
{
    const s0 = await loadSim()
    const { DRIFT_PLAN } = s0
    check('#5789: exitWin is a sane window — an integer track-point count, shorter than the chain horizon could ever be',
        Number.isInteger(DRIFT_PLAN.exitWin) && DRIFT_PLAN.exitWin >= 4 && DRIFT_PLAN.exitWin <= 40,
        `exitWin ${DRIFT_PLAN.exitWin}`)
    const simSrc5789 = readFileSync(SIM, 'utf8')
    check('#5789: an over-charged rival releases at the exit straight, a hungry one keeps the chain (source pin)',
        /const exit = T\.aheadK\(k\.idx, DRIFT_PLAN\.exitWin\) <= DRIFT_PLAN\.kBend/.test(simSrc5789) &&
        /inp\.drift = onRoad && k\.driftT < DRIFT_PLAN\.hold && \(hungry \? chain : \(bend && !exit\)\)/.test(simSrc5789))
}

console.log('— the course pack (#493) —')
{
    const fresh = await import(TRACKMOD + '?pack=' + Math.random())
    check('pack holds the Gulch and at least one new circuit', fresh.COURSES.length >= 2 &&
        fresh.COURSES.some((c) => c.id === 'gulch') && fresh.COURSES.some((c) => c.id !== 'gulch'),
        fresh.COURSES.map((c) => c.id).join(','))
    const first = fresh.COURSES.map((c) => ({ id: c.id, n: null }))
    fresh.selectCourse(first[0].id); first[0].n = fresh.TRACK.len
    fresh.selectCourse(first[1].id); first[1].n = fresh.TRACK.len
    check('selectCourse swaps the live TRACK (identity kept, contents per course)',
        first[0].n !== first[1].n && fresh.TRACK.id === first[1].id && fresh.SCENERY.length > 0 && fresh.CHECKPOINTS.length === 4,
        `${first[0].n.toFixed(0)} vs ${first[1].n.toFixed(0)}`)
    fresh.selectCourse('bogus')
    check('an unknown id falls back to the Gulch', fresh.TRACK.id === 'gulch')
}

// ---- reference provenance (#513 redo) ---------------------------------------
// The shape gate only bites if reference.js itself sits on the real maps.
// This decodes the committed road masks (data/maps/<map>-mask.png, gray8 +
// filter 0, written by scripts/extract-comet-references.mjs from the actual
// Wikimedia map files) and demands BOTH:
//   on-road  — the reference centerline lies within TOL_ON px of drawn road
//   coverage — most drawn road pixels are within TOL_COVER px of the ref
// A hand-typed blob fails both directions.
{
    const readGray = (p) => {
        const buf = readFileSync(p)
        let o = 8; let w = 0; let h = 0; const idat = []
        while (o + 8 <= buf.length) {
            const len = buf.readUInt32BE(o); const type = buf.toString('ascii', o + 4, o + 8)
            if (type === 'IHDR') { w = buf.readUInt32BE(o + 8); h = buf.readUInt32BE(o + 12) }
            else if (type === 'IDAT') idat.push(buf.subarray(o + 8, o + 8 + len))
            o += 12 + len
        }
        const raw = inflateSync(Buffer.concat(idat))
        const out = new Uint8Array(w * h)
        for (let y = 0; y < h; y++) {
            if (raw[y * (w + 1)] !== 0) throw new Error('mask PNG must use filter 0')
            raw.copy(out, y * w, y * (w + 1) + 1, y * (w + 1) + 1 + w)
        }
        return { w, h, d: out }
    }
    const PROVENANCE = [
        { id: 'sandbank', map: 'daytona' },
        { id: 'corkscomb', map: 'laguna' },
    ]
    const TOL_ON = 5
    const TOL_COVER = 6
    const MIN_ON = 0.98
    const MIN_COVER = 0.2
    const MIN_AREA = 0.25
    for (const pv of PROVENANCE) {
        const mk = readGray(new URL(`../data/maps/${pv.map}-mask.png`, import.meta.url))
        const { w, h } = mk
        let x0 = 1e9; let x1 = -1e9; let y0 = 1e9; let y1 = -1e9
        const bpx = []
        for (let y = 0; y < h; y++) {
            for (let x = 0; x < w; x++) {
                if (!mk.d[y * w + x]) continue
                bpx.push(y * w + x)
                if (x < x0) x0 = x; if (x > x1) x1 = x
                if (y < y0) y0 = y; if (y > y1) y1 = y
            }
        }
        // chamfer distance transform (centipixels): distance to nearest road px
        const dist = new Float64Array(w * h).fill(1e9)
        for (const k of bpx) dist[k] = 0
        for (let y = 0; y < h; y++) {
            for (let x = 0; x < w; x++) {
                const k = y * w + x
                let d = dist[k]
                if (y > 0) { d = Math.min(d, dist[k - w] + 100); d = Math.min(d, dist[k - w] + 41) }
                if (x > 0) { d = Math.min(d, dist[k - 1] + 100); d = Math.min(d, dist[k - 1] + 41) }
                if (y > 0 && x < w - 1) d = Math.min(d, dist[k - w + 1] + 41)
                dist[k] = d
            }
        }
        for (let y = h - 1; y >= 0; y--) {
            for (let x = w - 1; x >= 0; x--) {
                const k = y * w + x
                let d = dist[k]
                if (y < h - 1) { d = Math.min(d, dist[k + w] + 100); d = Math.min(d, dist[k + w] + 41) }
                if (x < w - 1) { d = Math.min(d, dist[k + 1] + 100); d = Math.min(d, dist[k + 1] + 41) }
                if (y < h - 1 && x > 0) d = Math.min(d, dist[k + w - 1] + 41)
                dist[k] = d
            }
        }
        // The mask bbox carries badge/text margins the traced loop does not, so
        // align the loop's own bbox onto it with a small shift+scale search that
        // maximises on-road coverage.
        const lp = resample(REFERENCES[pv.id].pts, 400)
        const lx0 = Math.min(...lp.map((p) => p[0])); const lx1 = Math.max(...lp.map((p) => p[0]))
        const ly0 = Math.min(...lp.map((p) => p[1])); const ly1 = Math.max(...lp.map((p) => p[1]))
        const mapPt = (nx, ny, sc, dx, dy) => [
            Math.round(x0 + ((nx - lx0) / (lx1 - lx0)) * (x1 - x0) * sc + dx),
            Math.round(y0 + ((ny - ly0) / (ly1 - ly0)) * (y1 - y0) * sc + dy),
        ]
        let best = null
        for (let sc = 0.94; sc <= 1.061; sc += 0.01) {
            for (let dx = -14; dx <= 14; dx += 2) {
                for (let dy = -14; dy <= 14; dy += 2) {
                    let on = 0
                    for (const [nx, ny] of lp) {
                        const [px, py] = mapPt(nx, ny, sc, dx, dy)
                        if (px < 0 || py < 0 || px >= w || py >= h) continue
                        if (dist[py * w + px] <= TOL_ON * 100) on++
                    }
                    if (!best || on > best.on) best = { on, dx, dy, sc }
                }
            }
        }
        const fOn = best.on / lp.length
        const q = lp.map(([nx, ny]) => mapPt(nx, ny, best.sc, best.dx, best.dy))
        let a2 = 0
        for (let i = 0; i < q.length; i++) {
            const a = q[i]; const b = q[(i + 1) % q.length]
            a2 += a[0] * b[1] - b[0] * a[1]
        }
        const area = Math.abs(a2) / 2
        const hit = new Uint8Array(w * h)
        for (const [px, py] of q) {
            for (let oy = -TOL_COVER; oy <= TOL_COVER; oy++) {
                for (let ox = -TOL_COVER; ox <= TOL_COVER; ox++) {
                    if (ox * ox + oy * oy > TOL_COVER * TOL_COVER) continue
                    const qx = px + ox; const qy = py + oy
                    if (qx >= 0 && qx < w && qy >= 0 && qy < h) hit[qy * w + qx] = 1
                }
            }
        }
        let cov = 0
        for (const k of bpx) if (hit[k]) cov++
        const fCov = cov / bpx.length
        if (process.env.COMETREF_DEBUG) console.log(`  ${pv.id} measured: on ${(100 * fOn).toFixed(1)}% cover ${(100 * fCov).toFixed(1)}% at dx ${best.dx} dy ${best.dy} sc ${best.sc.toFixed(2)}`)
        check(`${pv.id}: reference sits on the map mask (${pv.map}, ${bpx.length} road px)`, fOn >= MIN_ON, `on-road ${(100 * fOn).toFixed(1)}% >= ${100 * MIN_ON}%`)
        check(`${pv.id}: reference explains the map's road`, fCov >= MIN_COVER, `coverage ${(100 * fCov).toFixed(1)}% >= ${100 * MIN_COVER}%`)
        let per = 0
        for (let i = 0; i < lp.length; i++) {
            const a = lp[i]; const b = lp[(i + 1) % lp.length]
            per += Math.hypot(b[0] - a[0], b[1] - a[1])
        }
        const scaled = per / (lx1 - lx0) * (x1 - x0) * best.sc
        check(`${pv.id}: reference is circuit-sized`, scaled >= 1.2 * (w + h), `per ${scaled.toFixed(0)} (mask ${w}x${h})`)
        check(`${pv.id}: reference encloses a circuit infield`, area >= MIN_AREA * w * h, `area ${(100 * area / (w * h)).toFixed(1)}% >= ${100 * MIN_AREA}%`)
    }
}

console.log('— the field —')
check('7 karts on the grid, player last', await (async () => {
    const m7 = await loadSim()
    const g = m7.makeGame(1); return g.karts.length === 7 && g.karts[0].row === 6
})())

console.log('— the shared look (canyon pins, #435) —')
{
    const { KART, LIVERY, MESA_FAR, MESA_NEAR, longestFlatRun } = await import('../src/games/CometDrift/art.js')
    check('mesas are flat-topped (plateaus, not sine ridges)', longestFlatRun(MESA_FAR) >= 8 && longestFlatRun(MESA_NEAR) >= 8,
        `runs ${longestFlatRun(MESA_FAR)}/${longestFlatRun(MESA_NEAR)}`)
    check('the horizon has several distinct mesas', new Set([...MESA_FAR]).size >= 4 && new Set([...MESA_NEAR]).size >= 4)
    check('karts wider than tall, 3 poses', KART.w > KART.h && KART.frames === 3)
    check('seven liveries', Object.keys(LIVERY).length === 7)
}

console.log('— the boost payoff ladder —')
{
    const sim = await loadSim()
    const T = (await import(TRACKMOD)).TRACK
    const payFor = (ticksHeld) => {
        const gg = sim.makeGame(11)
        gg.phase = 'race'
        const Q = gg.karts[0]
        Q.v = 6; Q.lapStart = -999
        // pin on the same longest banked sweeper the gold-ladder test uses
        // (fixed index 40 landed on a braking corner once layouts followed real
        // maps #513 — a spin there truncates the top tier and the ladder inverts)
        let bi = 0; let bbest = 0; let bcur = 0; let bstart = 0
        for (let i = 0; i < T.N; i++) {
            const k = Math.abs(T.pts[i].k)
            if (k > 1 / 3300 && k < 1 / 700) { if (bcur === 0) bstart = i; bcur++ } else { if (bcur > bbest) { bbest = bcur; bi = bstart } bcur = 0 }
        }
        if (bcur > bbest) { bbest = bcur; bi = bstart }
        const pinIdx = (bi + Math.floor(bbest / 2)) % T.N
        const p = T.pts[pinIdx]
        const pin = () => { Q.x = p.x; Q.y = p.y; Q.a = p.a; Q.idx = pinIdx; Q.hint = pinIdx }
        pin()
        for (let i = 0; i < ticksHeld; i++) { pin(); sim.step(gg, { u: true, r: true, drift: true }) }
        sim.step(gg, { u: true })
        return { tier: Q.boostTier, dur: Q.boostT }
    }
    const a = payFor(sim.TIERS[0].t)
    const b = payFor(sim.TIERS[1].t)
    const c2 = payFor(sim.TIERS[2].t)
    check('each higher tier pays a longer, stronger boost',
        a.tier === 0 && b.tier === 1 && c2.tier === 2 && b.dur > a.dur && c2.dur > b.dur,
        `${a.tier}:${a.dur} ${b.tier}:${b.dur} ${c2.tier}:${c2.dur}`)
    check('over-cap speed rises with the tier', sim.TIERS[1].over > sim.TIERS[0].over && sim.TIERS[2].over > sim.TIERS[1].over)
}

// #440: drift steer authority. A held drift + steer used to wind the kart
// up into a spin (>150° in 550 ms) on the straights. Yaw now decays with
// driftT and is rate-capped, so a held drift flicks, carves a fixed radius,
// then straightens. Position is pinned to the centerline so this isolates the
// steering model from track-following; only the heading is measured.
console.log('— the drift steer authority (#440) —')
{
    const wrap = (a) => { while (a > Math.PI) a -= Math.PI * 2; while (a < -Math.PI) a += Math.PI * 2; return a }
    const longRun = (T, pred) => {
        let best = 0; let bi = 0; let cur = 0; let st = 0
        for (let i = 0; i < T.N; i++) { if (pred(T.pts[i])) { if (cur === 0) st = i; cur++ } else { if (cur > best) { best = cur; bi = st } cur = 0 } }
        if (cur > best) { best = cur; bi = st }
        return bi + Math.floor(best / 2)
    }
    const headingAfter = async (id, mode, ticks) => {
        const sim = await loadSim()
        selectCourse(id); selectCourse(id)
        const T = Tmod.TRACK
        const idx = mode === 'straight'
            ? longRun(T, (p) => Math.abs(p.k) < 1 / 5000)
            : longRun(T, (p) => Math.abs(p.k) > 1 / 3300 && Math.abs(p.k) < 1 / 700)
        const g = sim.makeGame(11); g.phase = 'race'
        const Q = g.karts[0]; Q.lapStart = -999
        const p = T.pts[idx]
        Q.a = p.a
        let maxoff = 0; let early = 0; let late = 0; const prev = { a: p.a }
        for (let i = 0; i < ticks; i++) {
            Q.x = p.x; Q.y = p.y; Q.idx = idx; Q.hint = idx; Q.v = 6.5
            Q.offroad = false; Q.wpress = 0; Q.bumpCd = 0
            sim.step(g, { u: true, r: true, drift: true })
            maxoff = Math.max(maxoff, Math.abs(wrap(Q.a - p.a)))
            const d = Math.abs(wrap(Q.a - prev.a)); prev.a = Q.a
            if (i < 33) early += d; else if (i >= ticks - 33) late += d
        }
        return { maxoff: maxoff * 180 / Math.PI, early: early * 180 / Math.PI, late: late * 180 / Math.PI }
    }
    for (const c of COURSES) {
        const quick = (await headingAfter(c.id, 'straight', 33)).maxoff
        const sus = await headingAfter(c.id, 'straight', 165)
        const carve = (await headingAfter(c.id, 'sweeper', 33)).maxoff
        check(`${c.id}: held drift+steer on a straight carves, doesn't spin (#440: <90° in 550ms)`, quick < 90, `Δ${quick.toFixed(0)}° in 33 ticks`)
        check(`${c.id}: a held drift straightens as it charges — late yaw < early yaw (#440 decay)`, sus.late < sus.early * 0.6, `early ${sus.early.toFixed(0)}° late ${sus.late.toFixed(0)}°`)
        check(`${c.id}: a held drift still carves the corner (not neutered)`, carve > 10, `Δ${carve.toFixed(0)}° in 33 ticks`)
    }
}

// #440 polish 3 — the HUD must ride the game's OWN bitmap font, not the
// browser default. `bold Npx monospace` is the same generic face every OS
// draws; docs/ART.md says build the look from the original. font.js is the
// designed 3x5 face; index.jsx routes every canvas glyph through drawText.
const FONTJS = new URL('../src/games/CometDrift/font.js', import.meta.url)
const IDXJS = new URL('../src/games/CometDrift/index.jsx', import.meta.url)
const loadFont = async () => import('../src/games/CometDrift/font.js' + '?f=' + Math.random())
const GLYPHS = ('0123456789'
    + 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'
    + "-=/:.,!<>+ '.").split('')

const fontIntegrity = async () => {
    const { FONT, CW, CH, textW, drawText } = await loadFont()
    const g = (k) => FONT[k]
    const rowsOk = GLYPHS.every((k) => {
        const s = g(k)
        return Array.isArray(s) && s.length === CH && s.every((r) => r.length === CW && /^[01]+$/.test(r))
    })
    check('font: 0-9, A-Z and HUD symbols are defined as 3x5 bitmaps', rowsOk,
        GLYPHS.filter((k) => { const s = g(k); return !(Array.isArray(s) && s.length === CH && s.every((r) => r.length === CW && /^[01]+$/.test(r))) }).join(''))
    const digits = '0123456789'.split('').map((d) => g(d).join('|'))
    check('font: the ten digits are all distinct glyphs', new Set(digits).size === 10)
    const letters = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('').map((c) => g(c).join('|'))
    check('font: the twenty-six letters are all distinct glyphs', new Set(letters).size === 26)
    check('font: textW measures a string (advance = glyph + one-cell gap)', typeof textW === 'function' && textW('123', 2) === (3 * 4 - 1) * 2, `${textW('123', 2)}`)
    check('font: drawText is exported and callable', typeof drawText === 'function')
    // #11450 scout round 1: the shared WATCH attract hint reads `Y — WATCH THE
    // PROVEN ROUTE`; without an em-dash cell the glyph fell through to space and
    // the hint printed with a blank gap mid-word on half of the alternation.
    check('#11450: the font has an em-dash cell, drawn as the mid-row dash (#11450)',
        Array.isArray(g('—')) && g('—').length === CH && g('—').join('|') === g('-').join('|'))
}

const hudUsesOwnFont = () => {
    const src = readFileSync(IDXJS, 'utf8')
    check('index.jsx: no browser-default monospace face anywhere in the canvas', !/monospace/.test(src))
    check('index.jsx: no raw ctx.fillText (every glyph routes through the own font)', !/\.fillText\(/.test(src))
    check('index.jsx: imports drawText from the game font module', /import\s*\{[^}]*\bdrawText\b[^}]*\}\s*from\s*'\.\/font\.js'/.test(src))
    check('index.jsx: the POS/positional HUD draws via drawText', /drawText\(ctx,\s*'POS'/.test(src) && /drawText\(ctx,\s*`\$\{P\.place\}/.test(src))
}

// #11450 scout round 1 — the keystone sign leaves whole. The gantry's beam name
// (sprite rows 16-25) and the arch's keystone name (rows 20-29) were the first
// bands the projection lifted off the top of the frame as the landmark passed
// overhead: half-glyphs stranded on the sky every lap. They ride as their own
// sprite layer now and skip the frame the moment their glyph row would clip.
// Source-level pins: the look lives in the sprite paint, and a mutant that
// re-bakes the name into the gantry/arch sprite signs for itself nowhere else.
const crestSignLaw = () => {
    const src = readFileSync(IDXJS, 'utf8')
    check('#11450: the gantry and arch sprites no longer bake the course name (source pin)',
        !/drawText\(x, name, 150, 26/.test(src) && !/drawText\(x, name, 150, 30/.test(src))
    check('#11450: the crest is its own cached sprite layer, per-landmark baseline kept (source pin)',
        /const crestFor = \(name, landmark\)/.test(src) && /landmark === 'gantry' \? 26 : 30/.test(src))
    check('#11450: the crest rides only where the name shears — gantry and arch (source pin)',
        /COURSE\.landmark === 'gantry' \|\| COURSE\.landmark === 'arch'/.test(src)
        && /crest: true, crestTop: COURSE\.landmark === 'gantry' \? 16 : 20/.test(src))
    check('#11450: the draw loop skips the crest once its glyph row would clip (source pin)',
        /it\.crest && sy - h \+ \(it\.crestTop \* h\) \/ 170 < 0\) continue/.test(src))
    // counter-pin: the dune writes its name on the dune face and the windmill's
    // on its pad — both low in the sprite, never sheared; they stay baked in.
    check('#11450: dune and windmill keep their names baked in (counter-pin)',
        /drawText\(x, name, 128, 71/.test(src) && /drawText\(x, name, 150, 166/.test(src))
}

// #6483 art pass — the wall face is hard strata, not a smooth wash. The pins
// below are source-level on purpose: the look lives in the paint, and a mutant
// that reverts drawWallQuad to the old 4-stop gradient signs for itself nowhere
// else (the geometry laws in strataAt/wallRise stay green either way).
const wallStrataBands = () => {
    const src = readFileSync(IDXJS, 'utf8')
    check('#6483: wall faces paint five hard strata bands, rockShadow at the foot (source pin)',
        /WALL_BANDS = \['rockShadow', 'rockDark', 'rockMid', 'rockLight', 'rimLit'\]/.test(src)
        && /P\[WALL_BANDS\[b\]\]/.test(src))
    // #6940 deepened the shelf alphas (coal 0.4→0.5, sun lip 0.16→0.26) so the
    // ledge read carries at race speed; the pin follows the new law.
    check('#6483: every strata step carries an erosion shelf — coal line + sun lip (source pin)',
        /rgba\(24, 12, 8, 0\.5\)/.test(src) && /rgba\(255, 236, 200, 0\.26\)/.test(src))
    check('#6483: face grain is seeded per quad (wallHash), never per-frame random (source pin)',
        /wallHash\(w\.seed \* 61/.test(src) && /seed: wallHash\(i \* 11/.test(src))
    check('#6483: sub-5px quads keep the smooth gradient (haze owns the far band)',
        /Math\.max\(Math\.abs\(w\.yb0 - w\.yt0\), Math\.abs\(w\.yb1 - w\.yt1\)\) < 5/.test(src))
}

await fontIntegrity()
hudUsesOwnFont()
crestSignLaw()
wallStrataBands()

// #530 item 5 — the sprite height-anchor law and its wiring. spriteFootShift
// (track.js) turns a prop's terrain elevation, relative to the camera's, into a
// bounded screen-space y offset that PLANTS the sprite on the ground instead of
// riding the horizon. The renderer must be the law's only caller and must feed it
// the arch's and rivals' elevations too, and the horizon bob must share the scale.
const spriteAnchorAudit = () => {
    const { spriteFootShift, ELEV_SCREEN } = Tmod
    check('#530 item 5: spriteFootShift is exported and finite', typeof spriteFootShift === 'function' && Number.isFinite(ELEV_SCREEN) && ELEV_SCREEN > 0)
    check('#530 item 5: matching height — foot is exactly on the flat datum (back-compat)', spriteFootShift(50, 50) === 0, `${spriteFootShift(50, 50)}`)
    check('#530 item 5: uphill prop lifts onto the horizon (negative, up-screen)', spriteFootShift(100, 50) < 0, `${spriteFootShift(100, 50).toFixed(2)}`)
    check('#530 item 5: dip prop sinks below it (positive, down-screen)', spriteFootShift(0, 50) > 0, `${spriteFootShift(0, 50).toFixed(2)}`)
    check('#530 item 5: monotone in terrain — higher ground lifts more', spriteFootShift(10, 0) > spriteFootShift(20, 0) && spriteFootShift(20, 0) > spriteFootShift(30, 0))
    check('#530 item 5: monotone in camera height — a high eye lowers props', spriteFootShift(0, 10) < spriteFootShift(0, 20) && spriteFootShift(0, 20) < spriteFootShift(0, 30))
    check('#530 item 5: scale matches the exported px-per-height constant', Math.abs((spriteFootShift(1000, 0) - spriteFootShift(0, 0)) / 1000) === ELEV_SCREEN, `slope ${(Math.abs((spriteFootShift(1000, 0)) / 1000)).toFixed(4)} vs ${ELEV_SCREEN}`)

    const src = readFileSync(IDXJS, 'utf8')
    check('#530 item 5: renderer anchors every sprite foot via the law (single caller)',
        /const sy = HZ \+ CAM_H \* s \+ Math\.max\(-footCap, Math\.min\(footCap, spriteFootShift\(it\.elev, eyeH\)\)\)/.test(src))
    check('#530 item 5: arch and props carry their terrain elevation into the draw list',
        /elev: s0\.h/.test(src) && /elev: sc\.elev/.test(src) && /elev: k\.h/.test(src))
    check('#530 item 5: horizon bob shares the anchor scale (no hardcoded drift)',
        /\(p\.h \|\| 0\) \* ELEV_SCREEN/.test(src) && !/\(p\.h \|\| 0\) \* 0\.035/.test(src))
}
spriteAnchorAudit()

// #440 item 4 — sun azimuth. The disc must be anchored to a fixed world
// azimuth and projected through the SAME pinhole the road and scenery use.
// The old linear map (`wrapA(...) * W * 0.66`) was not the road's
// projection: turn away from the azimuth and the disc vanished while the
// glow band kept bleeding in at the screen edge — westbound straights got
// "glow, no sun". sunLayout (art.js) is the single source; the renderer
// gates disc+glow together through `visible`.
const ARTJS = new URL('../src/games/CometDrift/art.js', import.meta.url)
const loadArt = async () => import('../src/games/CometDrift/art.js' + '?s=' + Math.random())

const sunAudit = async () => {
    const { sunLayout, SUN_AZ } = await loadArt()
    for (const W of [320, 560, 880]) {
        const pp = 540
        const at = (camA) => {
            const s = sunLayout(camA, W, pp, 1, 200, 30)
            const x = s.visible ? s.sunX : W + 4096
            return { x, discHit: x > -s.discR && x < W + s.discR, glowHit: x > -s.glowR && x < W + s.glowR }
        }
        const a0 = at(0); const aL = at(Math.PI * 2)
        check(`sun ${W}px: fixed world azimuth — a full turn of heading returns to the same spot`, Math.abs(a0.x - aL.x) < 1e-9 && a0.discHit === aL.discHit)
        const back = at(SUN_AZ + Math.PI)
        check(`sun ${W}px: facing away from the azimuth — no disc AND no glow band`, !back.discHit && !back.glowHit)
        let bands = 0; let prev = false; let maxStep = 0; let prevX = 0; let stray = 0
        let firstHit = false; let lastHit = false
        for (let i = 0; i < 720; i++) {
            const v = at((i * Math.PI) / 360)
            if (v.discHit && !prev) bands++
            if (v.discHit) { if (prev && Math.abs(v.x - prevX) > maxStep) maxStep = Math.abs(v.x - prevX); prevX = v.x }
            if (!v.discHit && v.glowHit) stray++
            prev = v.discHit
            if (i === 0) firstHit = v.discHit
            lastHit = v.discHit
        }
        if (firstHit && lastHit) bands--
        check(`sun ${W}px: exactly one visible band per lap — the disc glides, never teleports`, bands === 1, `bands ${bands}`)
        check(`sun ${W}px: no glow without the disc at any heading`, stray === 0, `stray ${stray}`)
        check(`sun ${W}px: the sun tracks camera rotation — max ${maxStep.toFixed(1)}px step per 0.5°`, maxStep > 0.2 && maxStep < pp * 0.021)
        let worst = 0
        for (let i = 0; i < 36; i++) {
            const camA = SUN_AZ - 0.28 + (i * 0.56) / 35
            const D = 4000
            const wx = Math.cos(SUN_AZ) * D; const wy = Math.sin(SUN_AZ) * D
            const f = wx * Math.cos(camA) + wy * Math.sin(camA)
            const l = wx * -Math.sin(camA) + wy * Math.cos(camA)
            worst = Math.max(worst, Math.abs(W / 2 + pp * (l / f) - sunLayout(camA, W, pp, 1, 200, 30).sunX))
        }
        check(`sun ${W}px: same projection as road/scenery — sun x == landmark x (worst ${worst.toFixed(2)}px)`, worst < 1)
    }
}

const sunWired = () => {
    const src = readFileSync(IDXJS, 'utf8')
    check('index.jsx: sun position comes only from art.js sunLayout', /sunLayout\(camA, W, pp, u, HZ, sunLift\)/.test(src) && !/SUN_A\b/.test(src))
    check('index.jsx: disc+glow are gated together through sun.visible', /sun\.visible\s*\?\s*sun\.sunX\s*:\s*W\s*\+\s*4096/.test(src))
}

console.log('— sun azimuth, full-lap audit (#440 item 4) —')
await sunAudit()
sunWired()

// #440 item 5 — rival boost was silent: the sim announces EVERY kart's gold
// release but the sfx loop only reacted to COMET's. rivalBoostFx (sim.js) is
// the pure loudness law — quieter than the player, fades with the gap, silent
// past the mute radius, gold louder than blue — and index.jsx must route rival
// boost events through it.
const sfxLaw = async () => {
    const { rivalBoostFx, RIVAL_BOOST } = await import('../src/games/CometDrift/sim.js' + '?sfx=' + Math.random())
    const near = rivalBoostFx(0, 2)
    const mid = rivalBoostFx(350, 2)
    const mute = rivalBoostFx(RIVAL_BOOST.mute, 2)
    check('a rival gold release is audible up close (#440 item 5)', near.vol > 0.03, `vol ${near.vol.toFixed(3)}`)
    check('the distant sweep fades with the gap (#440 item 5)', near.vol > mid.vol * 1.42 && mid.vol > mute.vol && mute.vol <= 0, `near ${near.vol.toFixed(3)} > mid ${mid.vol.toFixed(3)} > mute ${mute.vol.toFixed(3)}`)
    check('a boost one pack-length away still registers (#440 item 5)', rivalBoostFx(150, 2).vol > 0.02 && rivalBoostFx(150, 0).vol > 0.01)
    check('silent past the mute radius (#440 item 5)', rivalBoostFx(RIVAL_BOOST.mute + 40, 2).vol === 0)
    check('gold pops louder than blue at the same gap (#440 item 5)', rivalBoostFx(120, 2).vol > rivalBoostFx(120, 0).vol)
    check('a rival never outruns the player\'s own boost volume (#440 item 5)', near.vol < 0.11, `rival max ${near.vol.toFixed(3)} < player blue 0.11`)
    check('far releases go soft-edged (triangle), near ones square (#440 item 5)', rivalBoostFx(200, 2).far === true && rivalBoostFx(100, 2).far === false)
    selectCourse('sandbank')
    const m = await loadSim()
    const g = m.makeGame(3)
    let rb = 0
    for (let n = 0; n < 60 * 90 && !g.end; n++) {
        m.step(g, m.decide(g))
        for (const ev of g.events) if (ev.e === 'boost' && ev.who !== 'COMET') rb++
        g.events.length = 0
    }
    check('the pack really releases boosts in a race — the sound has a job (#440 item 5)', rb > 0, `${rb} rival releases in seed 3`)
}
const sfxWired = () => {
    const src = readFileSync(IDXJS, 'utf8')
    check('index.jsx: rival boost events route through rivalBoostFx (#440 item 5)', /if \(ev\.e === 'boost' && ev\.who !== 'COMET'\) \{/.test(src) && /distant\.push\(/.test(src) && /rivalBoostFx\(/.test(src))
    check('index.jsx: distant rivals render as the softer triangle sweep (#440 item 5)', /fx\.far \? 'triangle' : 'square'/.test(src))
    check('index.jsx: a near-silent distant release is skipped, not stacked (#440 item 5)', /\.vol < 0\.004/.test(src))
}
console.log('— rival boost is a distant sweep (#440 item 5) —')
await sfxLaw()
sfxWired()

// #440 item 2 — overtakes blinded the chase camera: at contact distance the
// rival buggy sprite grew past half the portrait screen (measured 53–158% of
// screen height at f 30..90, and seed-3 racing really reaches f≈0), hiding
// the road ahead. rivalViewFx (art.js) is the pure readability law: rivals
// covering > dampFrac of screen height darken, past capFrac they shrink;
// far rivals render untouched.
const viewLaw = async () => {
    const { rivalViewFx, RIVAL_VIEW } = await import('../src/games/CometDrift/art.js' + '?view=' + Math.random())
    const PH = 448
    const rawAt = (f, H) => Math.min(H * 1.6, 54 * (540 / f) * 0.9)
    const far = rivalViewFx(rawAt(300, PH), PH)
    check('a far rival renders untouched (#440 item 2)', far.s === 1 && far.alpha === 1, `f300: ${rawAt(300, PH).toFixed(0)}px = ${(rawAt(300, PH) / PH * 100).toFixed(0)}%`)
    const blinding = rawAt(30, PH)
    const d30 = rivalViewFx(blinding, PH)
    check('a blinding close rival shrinks to readable size (#440 item 2: <=56% of screen)', blinding * d30.s <= 0.56 * PH, `raw ${(blinding / PH * 100).toFixed(0)}% → ${(blinding * d30.s / PH * 100).toFixed(0)}%`)
    check('a half-screen rival darkens so the road reads through (#440 item 2)', rivalViewFx(rawAt(60, PH), PH).alpha <= 0.85 && rivalViewFx(rawAt(90, PH), PH).alpha <= 0.92)
    const edge = rivalViewFx(rawAt(150, PH), PH)
    check('damping is continuous at the threshold (#440 item 2)', rivalViewFx(RIVAL_VIEW.dampFrac * PH - 1, PH).s === 1 && edge.alpha > 0.7, `f150 alpha ${edge.alpha.toFixed(2)}`)
    let monoS = true; let monoA = true
    for (let px = 40; px <= PH * 1.6; px += 5) {
        const a = rivalViewFx(px, PH); const b = rivalViewFx(px + 5, PH)
        if (b.s > a.s + 1e-9 || b.alpha > a.alpha + 1e-9) { monoS = false; monoA = false }
    }
    check('damping grows monotonically with coverage (#440 item 2)', monoS && monoA)
    check('a rival never goes invisible (#440 item 2)', RIVAL_VIEW.minAlpha >= 0.5 && rivalViewFx(PH * 1.6, 176).alpha >= RIVAL_VIEW.minAlpha)
    selectCourse('sandbank')
    const m = await loadSim()
    const g = m.makeGame(3)
    let dampTicks = 0; let worstAfter = 0
    for (let n = 0; n < 60 * 90 && !g.end; n++) {
        m.step(g, m.decide(g))
        const P = g.karts[0]; const ca = Math.cos(P.a); const sa = Math.sin(P.a)
        let fmin = Infinity
        for (const K of g.karts.slice(1)) {
            const f = (K.x - P.x) * ca + (K.y - P.y) * sa
            if (f >= 30) fmin = Math.min(fmin, f)
        }
        if (fmin === Infinity) continue
        const raw = rawAt(fmin, PH)
        const fx = rivalViewFx(raw, PH)
        if (fx.s < 1 || fx.alpha < 1) dampTicks++
        worstAfter = Math.max(worstAfter, raw * fx.s / PH)
    }
    check('contact racing really triggers the law — it has a job (#440 item 2)', dampTicks > 60, `${dampTicks} dampened ticks in seed 3`)
    check('throughout the race nothing covers more than 56% of the screen (#440 item 2)', worstAfter <= 0.551, `worst ${(worstAfter * 100).toFixed(1)}%`)
}
const viewWired = () => {
    const src = readFileSync(IDXJS, 'utf8')
    check('index.jsx: rival sprites route through rivalViewFx (#440 item 2)', /const rv = it\.o \? rivalViewFx\(h, H\) : \{ s: 1, alpha: 1 \}/.test(src) && /w \*= rv\.s; h \*= rv\.s/.test(src))
    check('index.jsx: the shadow dims with the damped sprite (#440 item 2)', /ctx\.globalAlpha = 0\.22 \* rv\.alpha/.test(src))
    check('index.jsx: the player kart is NEVER dampened — it stays solid (#440 item 2)', /ctx\.drawImage\(S\.comet\[sf\]\[rf\], -pw \/ 2, -ph, pw, ph\)/.test(src) && !/rv\.(s|alpha)[\s\S]{0,40}S\.comet\[sf\]/.test(src.slice(src.indexOf('const pw = Math.round'))))
    check('index.jsx: scenery has no rival damp — only karts carry .o (#440 item 2)', /it\.o \? rivalViewFx/.test(src) && /items\.push\(\{ x: sc\.x, y: sc\.y, a: 0, img/.test(src))
}
console.log('— overtakes stay readable (#440 item 2) —')
await viewLaw()
viewWired()

// #440 item 6 — the engine bed was one buzz: a Math.round(v) stepped pop
// period (a plastic gear-step at every integer of speed), dead-steady pitch,
// and held drifts / sand runs silent bar the one-shot crashes. engineSfx.js
// is the pure law (engineVoice/driftScrape/sandWhoosh); index.jsx accumulates
// phases and routes them into AudioController.
const SFXJS = new URL('../src/games/CometDrift/engineSfx.js', import.meta.url)
const loadSfx = async () => import('../src/games/CometDrift/engineSfx.js' + '?e=' + Math.random())

const engineLaw = async () => {
    const { ENGINE, SCRAPE, engineVoice, driftScrape, sandWhoosh } = await loadSfx()
    check('engine is silent below a crawl (#440 item 6)', engineVoice(0.4, -1, 0) === null)
    const pop = (v) => engineVoice(v, -1, 7).period
    let stepMax = 0
    for (let v = 0.5; v < 14; v += 0.25) stepMax = Math.max(stepMax, Math.abs(pop(v + 0.25) - pop(v)))
    check('pop period is continuous in speed — no integer gear-step (#440 item 6)', stepMax <= 0.26, `worst Δ ${stepMax.toFixed(2)} per 0.25 v`)
    const f = (v, tier, tick) => engineVoice(v, tier, tick).freq
    const fs = []
    for (let t = 0; t < 240; t++) fs.push(f(8, -1, t) - (ENGINE.floor + 8 * ENGINE.vMul))
    const wobMax = Math.max(...fs.map(Math.abs))
    const spread = Math.max(...fs) - Math.min(...fs)
    check('pitch wobbles — the engine breathes, no dead laser tone (#440 item 6)', new Set(fs).size >= 150 && spread >= 12, `${new Set(fs).size}/240 distinct, spread ${spread.toFixed(1)} Hz`)
    check('wobble stays a wobble — bounded by wob1+wob2 (#440 item 6)', wobMax <= ENGINE.wob1 + ENGINE.wob2 + 1e-9, `peak ±${wobMax.toFixed(2)} Hz`)
    check('boost tiers keep the audible ladder: 34 + 52·tier above base (#440 item 6)',
        Math.abs(f(8, 0, 0) - f(8, -1, 0) - ENGINE.boostBase) < 1e-9
        && Math.abs(f(8, 1, 0) - f(8, 0, 0) - ENGINE.boostTierMul) < 1e-9
        && Math.abs(f(8, 2, 0) - f(8, 1, 0) - ENGINE.boostTierMul) < 1e-9)
    check('no scrape while the wheels are straight (#440 item 6)', driftScrape(0, 9) === null && driftScrape(40, 3) === null)
    let mono = true; let cap = 0
    for (let d = 1; d <= SCRAPE.maxGrip * 2; d++) {
        const a = driftScrape(d, 9); const b = driftScrape(d + 1, 9)
        cap = Math.max(cap, a.vol)
        if (b.vol < a.vol - 1e-12 || b.freq > a.freq + 1e-12) mono = false
    }
    check('held-drift crackle swells and darkens as the tyre charges (#440 item 6)', mono && cap <= 0.034, `vol cap ${cap.toFixed(3)}`)
    check('no whoosh on asphalt, none at a crawl (#440 item 6)', sandWhoosh(false, 9) === null && sandWhoosh(true, 0.5) === null)
    check('sand sits under kerb — whoosh cutoff below the scrape floor (#440 item 6)',
        sandWhoosh(true, 12).freq < driftScrape(SCRAPE.maxGrip, 12).freq, `${sandWhoosh(true, 12).freq} < ${driftScrape(SCRAPE.maxGrip, 12).freq}`)
    check('whoosh swells with speed (#440 item 6)', sandWhoosh(true, 10).vol > sandWhoosh(true, 2).vol)
    selectCourse('sandbank')
    const m = await loadSim()
    const g = m.makeGame(3)
    let sc = 0
    for (let n = 0; n < 60 * 90 && !g.end; n++) { m.step(g, m.decide(g)); if (driftScrape(g.karts[0].driftT, g.karts[0].v)) sc++ }
    check('real racing really holds drifts — the scrape has a job (#440 item 6)', sc > 60, `${sc} scrape ticks in seed 3`)
    const g2 = m.makeGame(3)
    for (let n = 0; n < 600 && !sandWhoosh(g2.karts[0].offroad, g2.karts[0].v); n++) m.step(g2, { u: true, r: true, drift: true })
    check('run wide and it really leaves the road — the whoosh has a job (#440 item 6)', sandWhoosh(g2.karts[0].offroad, g2.karts[0].v) !== null, `v ${g2.karts[0].v.toFixed(1)} offroad ${g2.karts[0].offroad}`)
}
const engineWired = () => {
    const src = readFileSync(IDXJS, 'utf8')
    check('index.jsx: the engine bed routes through engineSfx laws (#440 item 6)', /import\s*\{[^}]*engineVoice[^}]*driftScrape[^}]*sandWhoosh[^}]*\}\s*from\s*'\.\/engineSfx\.js'/.test(src))
    check('index.jsx: engine pop phase comes from the law, not a stepped modulo (#440 item 6)', /engAcc \+= 1 \/ e\.period/.test(src) && !/g\.tick % period/.test(src) && !/15 - Math\.round\(P\.v\)/.test(src))
    check('index.jsx: drift scrape is filtered noise, not raw crackle (#440 item 6)', /playFilteredNoise\(sc\.dur, sc\.vol, sc\.freq\)/.test(src))
    check('index.jsx: sand whoosh is filtered noise too (#440 item 6)', /playFilteredNoise\(ws\.dur, ws\.vol, ws\.freq\)/.test(src))
}
console.log('— the engine bed has a voice (#440 item 6) —')
await engineLaw()
engineWired()

// #511 items 3+5 — every circuit under its own structure, every light with
// its own air. Corkscomb's start line is a wind-carved dune crest (track
// landmark + the pure art.js duneCrest silhouette law), not the Gulch's
// sandstone arch; and the race bed rides a per-palette ambience pad (the
// pure engineSfx law): dawn sits low and cool under the dusk hum.
const duneLaw = async () => {
    const { duneCrest, DUNE } = await import('../src/games/CometDrift/art.js' + '?dune=' + Math.random())
    const S = []
    for (let i = 0; i <= 300; i++) S.push(duneCrest(i / 300))
    check('the dune meets the sand at both legs (#511 item 3)', S[0] < 0.12 && S[300] < 0.12, `${S[0].toFixed(3)}/${S[300].toFixed(3)}`)
    let peak = 0; let peakX = 0
    for (let i = 1; i < 300; i++) if (S[i] > peak) { peak = S[i]; peakX = i / 300 }
    check('one dominant crest, off-centre like a real blow (#511 item 3)',
        peak >= 0.9 && peakX > 0.25 && peakX < 0.55, `peak ${peak.toFixed(2)} @ x ${peakX.toFixed(2)}`)
    let second = 0
    for (let i = 180; i <= 270; i++) second = Math.max(second, S[i])
    check('a second, lower dune behind the crest (#511 item 3)', second >= 0.4 && second <= 0.85, `second ${second.toFixed(2)}`)
    let maxima = 0
    for (let i = 1; i < 300; i++) if (S[i] > S[i - 1] && S[i] >= S[i + 1] && S[i] > 0.08) maxima++
    check('wind ripples break the flanks (#511 item 3)', maxima >= 5, `${maxima} ripple crests`)
    const l = Math.abs(duneCrest(DUNE.mainX) - duneCrest(DUNE.mainX - 0.07)) / 0.07
    const r = Math.abs(duneCrest(DUNE.mainX + 0.08) - duneCrest(DUNE.mainX)) / 0.08
    check('gentle windward shoulder, steeper slipface (#511 item 3)', r > l * 1.8, `windward ${l.toFixed(2)} vs slipface ${r.toFixed(2)}`)
    const fresh = await import(TRACKMOD + '?dl=' + Math.random())
    const marks = fresh.COURSES.map((c) => `${c.id}:${c.landmark}`).join(' ')
    check('every circuit, its own line structure — the pack repeats no arch (#511 item 3, pack #530)',
        new Set(fresh.COURSES.map((c) => c.landmark)).size === fresh.COURSES.length &&
        fresh.COURSES.find((c) => c.id === 'corkscomb').landmark === 'dune' &&
        fresh.COURSES.find((c) => c.id === 'drylake').landmark === 'windmill', marks)
}
const duneWired = () => {
    const src = readFileSync(IDXJS, 'utf8')
    check('index.jsx: the dune landmark renders from the crest law (#511 item 3)',
        /COURSE\.landmark === 'dune'/.test(src) && /const duneFor = \(name\) =>/.test(src) && /duneCrest\(fx\)/.test(src))
    check('index.jsx: the Gulch keeps its sandstone arch and the bowl its gantry (#511 item 3)',
        /COURSE\.landmark === 'gantry'/.test(src) && /quadraticCurveTo\(150, -18, 292, 52\)/.test(src))
    check('index.jsx: the windmill landmark renders for the lake bed (#530 item 3)',
        /COURSE\.landmark === 'windmill'/.test(src) && /const windmillFor = \(name\) =>/.test(src) &&
        /x\.arc\(hub\[0\], hub\[1\], 30, 0, Math\.PI \* 2\)/.test(src))
}
const ambienceLaw = async () => {
    const { AMBIENCE, ambienceFor } = await loadSfx()
    const d = ambienceFor('dusk'); const n = ambienceFor('noon'); const a = ambienceFor('dawn'); const ht = ambienceFor('heat')
    check('every light has an ambience pad (#511 item 5)', !!d && !!n && !!a && !!ht)
    check('dawn is a low, cool pad under the dusk hum (#511 item 5)',
        a.freq < d.freq && a.vol <= d.vol && a.period > d.period,
        `dawn ${a.freq}Hz/${a.vol}/${a.type} vs dusk ${d.freq}Hz/${d.vol}/${d.type}`)
    check('noon shimmers brighter and thinner than dusk (#511 item 5)',
        n.freq > d.freq && n.vol < d.vol, `noon ${n.freq}Hz/${n.vol}`)
    check('heat shimmers highest and faintest of the lights (#530 item 3)',
        ht.freq > n.freq && ht.vol <= n.vol, `heat ${ht.freq}Hz/${ht.vol}/${ht.type}`)
    check('every light, its own pitch — the pads are distinct (#511 item 5, pack #530)',
        new Set([d.freq, n.freq, a.freq, ht.freq]).size === 4)
    check('the pad is a bed, not a rattle — slow periods only (#511 item 5)',
        d.period >= 30 && n.period >= 30 && a.period >= 30 && ht.period >= 30)
    check('an unknown palette defaults to the dusk hum (#511 item 5)', ambienceFor('bogus') === AMBIENCE.dusk)
    const src = readFileSync(IDXJS, 'utf8')
    check('index.jsx: the pad routes through the law, not a hard-coded hum (#511 item 5)',
        /import\s*\{[^}]*ambienceFor[^}]*\}\s*from\s*'\.\/engineSfx\.js'/.test(src) &&
        /ambAcc \+= 1 \/ am\.period/.test(src) &&
        /playTone\(am\.freq, \(am\.period \/ 60\) \* 0\.9, am\.type, am\.vol\)/.test(src))
    check('index.jsx: the ambience bed is quieter than the engine voice (#511 item 5)',
        Math.max(...Object.values(AMBIENCE).map((p) => p.vol)) < 0.028)
}
console.log('— the dunes keep their own gate, the lights their own air (#511) —')
await duneLaw()
duneWired()
await ambienceLaw()

// ---- the attract course selector is tappable (#534) -------------------------
// The phone title has no stick, so the ‹ › chevrons are the only course
// control. Their geometry + hit test live in selector.js (pure, shared by the
// renderer, the pointer handler and this gate): audit that they are a thumb's
// size, symmetric about the name, off-centre, on-screen, never overlapping,
// and that a chevron tap routes to that course while the centre (the name)
// stays the clear start zone.
const SELJS = new URL('../src/games/CometDrift/selector.js', import.meta.url)
const CUPJS = new URL('../src/games/CometDrift/cup.js', import.meta.url)
const loadSelector = (q = '') => import(new URL(q ? `../src/games/CometDrift/selector.js?v=${q}` : SELJS, import.meta.url))
const loadCup = (q = '') => import(q ? `${CUPJS.href}?v=${q}` : CUPJS.href)
const SEL_CASES = [ { W: 384, H: 176 }, { W: 256, H: 176 }, { W: 256, H: 448 } ]
const selectorGate = (SEL) => {
    const { selectorGeom, selectorHit } = SEL
    let geomOk = true, geomWhy = []
    let hitOk = true, hitWhy = []
    for (const { W, H } of SEL_CASES) {
        const g = selectorGeom(W, H, 1)
        const onScreen = g.left[0] - g.hw >= 0 && g.right[0] + g.hw <= W && g.rowY - g.hh >= 0 && g.rowY + g.hh <= H
        const flank = g.left[0] < W / 2 && g.right[0] > W / 2 && g.left[1] === g.rowY && g.right[1] === g.rowY
        const symmetric = Math.abs(g.left[0] + g.right[0] - W) <= 1
        const thumb = g.hw * 2 >= 48 && g.hh * 2 >= 32
        const noOverlap = g.right[0] - g.hw > g.left[0] + g.hw
        if (!(onScreen && flank && symmetric && thumb && noOverlap)) { geomOk = false; geomWhy.push(`${W}x${H}: on=${onScreen} flank=${flank} sym=${symmetric} thumb=${thumb} overlap=${!noOverlap}`) }
        const hitL = selectorHit(g, g.left[0], g.left[1]) === -1
        const hitR = selectorHit(g, g.right[0], g.right[1]) === 1
        const centre = selectorHit(g, Math.round(W / 2), g.rowY) === 0
        const corner = selectorHit(g, 0, 0) === 0
        if (!(hitL && hitR && centre && corner)) { hitOk = false; hitWhy.push(`${W}x${H}: L=${hitL} R=${hitR} centre=${centre} corner=${corner}`) }
    }
    check('attract chevrons: thumb-sized, symmetric, off-centre, on-screen, non-overlapping (#534)', geomOk, geomWhy.join(' | '))
    check('attract chevrons: a chevron tap routes to that course, the centre stays the start zone (#534)', hitOk, hitWhy.join(' | '))
}
console.log('— the attract course selector is tappable (#534) —')
selectorGate(await loadSelector())

// #3903: the attract column has clean lanes — at the widest layout the title
// block ends above the selector ink, the tagline sits between the chevron box
// rules, and the prompt/hint lane starts below them (nothing draws over the
// WATCH pill's home). Mutating any lane ratio back turns this red.
{
    const W = 1280, H = 720
    const hs = Math.min(H / 176, W / 256)
    const dsz = (sz) => Math.max(1, Math.round(sz * hs / 5))
    const g = (await loadSelector()).selectorGeom(W, H, hs)
    const src = readFileSync(IDXJS, 'utf8')
    const titleBottom = Math.round(H * 0.29) + Math.round(24 * hs)
    const nameTop = g.rowY - 5 * dsz(11)
    const tagTop = Math.round(H * 0.62) - 5 * dsz(10)
    const tagBottom = Math.round(H * 0.62)
    const laneTop = Math.round(H * 0.695) - 5 * dsz(10)
    const boxTop = g.rowY - g.hh, boxBottom = g.rowY + g.hh
    const lanesOk = titleBottom + 8 <= nameTop && tagTop > boxTop && tagBottom + 8 <= boxBottom && laneTop >= boxBottom
    check('#3903: attract lanes clear — title < selector < chevron-box rules < message lane',
        lanesOk, `titleBot ${titleBottom} nameTop ${nameTop} tag ${tagTop}-${tagBottom} box ${boxTop}-${boxBottom} laneTop ${laneTop}`)
    check('#3903: the prompt/hint share one lane (one message at a time, bar #6)',
        /sayGo \? 'PRESS ANY KEY \/ TAP' : WATCH_ATTRACT_HINT/.test(src) &&
        /Math\.round\(H \* 0\.695\)/.test(src) && !/H \* 0\.745/.test(src),
        'alternating lane at 0.695H, no static hint row')
    check('#3903: the title screen rides no fake telemetry (HUD suppressed on attract)',
        /if \(st\.screen !== 'attract'\) drawHud\(\)/.test(src))
}

// ---- #9192: the attract's own Y hint keeps its promise — seat the prover ----
// The HD twin's hole (#9186): a bare Y on the title fell through the manual
// start branch and dropped the reader into a blind race while the screen
// printed `Y — WATCH THE PROVEN ROUTE`. The law: seat AFTER the reset —
// resetTo('race') wipes st.plan, so a seat before the start dies silently.
{
    const src = readFileSync(IDXJS, 'utf8')
    check('#9192: Y on the attract seats the prover AFTER the reset (resetTo wipes st.plan — a seat before the start dies silently)',
        src.includes("if (isWatchKey(e)) {\n                    if (cupOn) startCupRace(); else resetTo('race')\n                    st.plan = true"),
        'the attract branch carries the seat law (the #9186 mirror)')
}

// ---- #1737: the COMET CUP — a three-race points grand prix (#419 cups) ----
// The cup rules live in cup.js (pure): the boards are the LIVE place-ordering
// when the player finishes, the table is arcade GP spacing, and the standings
// break ties wins → best finish → name. Node audits the whole mode: table,
// a hand-computed three-race GP, both tiebreaks + the name fallback, the seed
// extension rule and arming-badge geometry, and source pins for the shell wires
// the sim can't see (tally at the flag once, guarded panel continues).
{
    console.log('— the COMET CUP races a points grand prix (#1737) —')
    const { CUP, CUP_RACES, makeCup, tally, standings, leaderName, cupDone } = await loadCup()
    const board = (names) => names.map((name, i) => ({ name, place: i + 1 }))

    check('the cup is three real courses, oldest first (#1737)',
        CUP_RACES === 3 && CUP.courses.every((id) => COURSES.some((c) => c.id === id)) && CUP.courses[0] === 'gulch',
        CUP.courses.join(','))
    check('the points table covers the seven-kart field, win worth more than second (#1737)',
        CUP.points.length === 7 && CUP.points[0] > CUP.points[1] && CUP.points[6] >= 1,
        CUP.points.join('-'))

    // A hand-computed GP: COMET wins Gulch and Corkscomb, BLAZE takes Sandbank.
    // COMET 10+8+10=28 · BLAZE 8+10+6=24 · NOVA 4+6+8=18 · DUSTY 6+4+4=14
    // REX 3+3+3=9 · ZEPPA 2+2+2=6 · GRIZZ 1+1+1=3 (sum 102 = 3 × the table sum).
    const gp = makeCup()
    tally(gp, board(['COMET', 'BLAZE', 'DUSTY', 'NOVA', 'REX', 'ZEPPA', 'GRIZZ']), 'GULCH')
    check('cup completes only after three legs, and not before (#1737)',
        !cupDone(gp) && gp.raceIdx === 1, `raceIdx ${gp.raceIdx}`)
    tally(gp, board(['BLAZE', 'COMET', 'NOVA', 'DUSTY', 'REX', 'ZEPPA', 'GRIZZ']), 'SANDBANK')
    tally(gp, board(['COMET', 'NOVA', 'BLAZE', 'DUSTY', 'REX', 'ZEPPA', 'GRIZZ']), 'CORKSCOMB')
    const gpRow = standings(gp).map((r) => `${r.name}=${r.pts}`).join(' ')
    check('standings after the GP: COMET=28 BLAZE=24 NOVA=18 DUSTY=14 REX=9 ZEPPA=6 GRIZZ=3 (#1737)',
        gpRow === 'COMET=28 BLAZE=24 NOVA=18 DUSTY=14 REX=9 ZEPPA=6 GRIZZ=3', gpRow)
    check('the cup closes after the third flag and names its champion (#1737)',
        cupDone(gp) && gp.raceIdx === 3 && leaderName(gp) === 'COMET', `idx ${gp.raceIdx} lead ${leaderName(gp)}`)

    // Tiebreak 1 — points equal (18), wins decide.
    const t1 = makeCup()
    tally(t1, board(['COMET', 'BLAZE', 'NOVA', 'REX', 'DUSTY', 'ZEPPA', 'GRIZZ']), 'GULCH')
    tally(t1, board(['REX', 'BLAZE', 'GRIZZ', 'COMET', 'DUSTY', 'ZEPPA', 'NOVA']), 'SANDBANK')
    tally(t1, board(['DUSTY', 'ZEPPA', 'NOVA', 'COMET', 'REX', 'BLAZE', 'GRIZZ']), 'CORKSCOMB')
    check('a points tie goes to the most wins (COMET=BLAZE=18, wins 1-0) (#1737)',
        standings(t1)[0].name === 'COMET' && t1.pts.COMET === 18 && t1.pts.BLAZE === 18,
        `${standings(t1)[0].name}`)

    // Tiebreak 2 — points equal (18), wins equal (0), best finish decides.
    // Hand-computed: COMET finishes 2/2/6 = 8+8+2 = 18 (best 2); BLAZE 3/3/3
    // = 6+6+6 = 18 (best 3); every other kart stays ≤16, so the tie is at the
    // top and the best single finish must break it.
    const t2 = makeCup()
    tally(t2, board(['NOVA', 'COMET', 'BLAZE', 'ZEPPA', 'DUSTY', 'GRIZZ', 'REX']), 'GULCH')
    tally(t2, board(['REX', 'COMET', 'BLAZE', 'GRIZZ', 'ZEPPA', 'DUSTY', 'NOVA']), 'SANDBANK')
    tally(t2, board(['GRIZZ', 'ZEPPA', 'BLAZE', 'REX', 'DUSTY', 'COMET', 'NOVA']), 'CORKSCOMB')
    check('points and wins equal: the better single finish takes the cup (COMET best 2, BLAZE best 3) (#1737)',
        standings(t2)[0].name === 'COMET' && t2.pts.COMET === 18 && t2.pts.BLAZE === 18,
        `${standings(t2)[0].name} ${t2.pts.COMET}/${t2.pts.BLAZE}`)

    // Tiebreak 3 — the last resort is the name, so the table is always stable.
    const t3 = makeCup()
    tally(t3, board(['ARK', 'ZEN', 'BRT']), 'A')
    tally(t3, board(['ZEN', 'BRT', 'ARK']), 'B')
    tally(t3, board(['BRT', 'ARK', 'ZEN']), 'C')
    check('total deadlock (24 pts, one win, one best each): standings are name-stable (#1737)',
        standings(t3).map((r) => r.name).join(' ') === 'ARK BRT ZEN',
        standings(t3).map((r) => r.name).join(' '))

    // Determinism: the same three boards always make the same cup.
    const rA = makeCup(); const rB = makeCup()
    for (const b of [['COMET', 'NOVA', 'BLAZE'], ['BLAZE', 'COMET', 'NOVA'], ['NOVA', 'BLAZE', 'COMET']]) {
        tally(rA, board(b), 'X'); tally(rB, board(b), 'X')
    }
    check('the same boards always make the same cup (JSON-identical standings) (#1737)',
        JSON.stringify(standings(rA)) === JSON.stringify(standings(rB)))

    // The arming badge: thumb-sized pill below the panel, clear of the #534
    // chevron boxes, a centre tap hits, and corners fall through to the start.
    const SEL = await loadSelector()
    let cbOk = true; const cbWhy = []
    for (const { W, H } of SEL_CASES) {
        const b = SEL.cupBadgeGeom(W, H, 1)
        const g = SEL.selectorGeom(W, H, 1)
        const onScreen = b.cx - b.hw >= 0 && b.cx + b.hw <= W && b.cy - b.hh >= 0 && b.cy + b.hh <= H
        const thumb = b.hw * 2 >= 48 && b.hh * 2 >= 24
        const below = b.cy - b.hh > g.rowY + g.hh
        const hitC = SEL.cupBadgeHit(b, b.cx, b.cy)
        const missRow = !SEL.cupBadgeHit(b, b.cx, g.rowY)
        const missCorner = !SEL.cupBadgeHit(b, 0, 0)
        if (!(onScreen && thumb && below && hitC && missRow && missCorner)) { cbOk = false; cbWhy.push(`${W}x${H}: on=${onScreen} thumb=${thumb} below=${below} hit=${hitC} missRow=${missRow} missCorner=${missCorner}`) }
    }
    check('the cup badge is a thumb-sized pill below the chevrons, hittable, never stealing the selector row (#1737)',
        cbOk, cbWhy.join(' | '))

    // #8440: square viewports re-lane the badge. The relayout square gate
    // (1 <= aspect < 1.35) always sizes 256x176 at hs=1, where the shared
    // footer band climbs to source row ~142 at the tightest measured window
    // (440x420). The square opts seat the plate between the 0.695H prompt
    // lane (bottom glyph row 121) and that footer line, clear of the chevron
    // row (ends 112); landscape defaults stay byte-identical (gate above).
    const sqB = SEL.cupBadgeGeom(256, 176, 1, { cy: Math.round(176 * 0.75), hh: 10 })
    const sqPromptBottom = Math.round(176 * 0.695) - 1
    const sqChevronBottom = Math.round(176 * 0.545) + 16
    const sqLaneOk = sqB.cy - sqB.hh > sqPromptBottom && sqB.cy + sqB.hh <= 142 &&
        sqB.cy - sqB.hh > sqChevronBottom && sqB.hw * 2 >= 48 && sqB.cx + sqB.hw <= 256
    check('the square badge lane seats between the chevrons, the prompt and the footer band (#8440)', sqLaneOk,
        `plate ${sqB.cy - sqB.hh}..${sqB.cy + sqB.hh - 1}, prompt bottom ${sqPromptBottom}, chevron bottom ${sqChevronBottom}, footer line 142`)

    // Source pins: the shell wires the pure rules into the loop; the sim cannot
    // see any of these, so the file pins are what keep them honest.
    const idxSrc = readFileSync(IDXJS, 'utf8')
    check('the flag tallies the LIVE classification exactly once (#1737)',
        /tally\(cup, g\.karts\.map\(\(k\) => \(\{ name: k\.name, place: k\.place \}\)\)/.test(idxSrc))
    check('the cup routes the flag to break/final and keeps the plain end screen intact (#1737)',
        /cupDone\(cup\) \? 'cupfinal' : 'cupbreak'/.test(idxSrc) && /else \{ st\.screen = 'end' \}/.test(idxSrc))
    check('cup legs extend the seed by the race index; leg 1 keeps the ?seed pin (#1737)',
        /makeGame\(\(cupSeed0 \+ cup\.raceIdx\) >>> 0\)/.test(idxSrc) && /cupSeed0 = \(seedFromQuery\(\) \?\? 0\) >>> 0/.test(idxSrc))
    check('the panels guard their first third-of-a-second on both key and tap (#1737)',
        /st\.screen === 'cupbreak' \|\| st\.screen === 'cupfinal'/.test(idxSrc) && /st\.screen === 'cupbreak' && st\.endT > 20/.test(idxSrc))
    check('the badge and C arm the cup on the title (#1737)',
        /KeyC'\) \{ toggleCup\(\); return \}/.test(idxSrc) && /cupBadgeHit\(badgeGeom\(\), cx, cy\)/.test(idxSrc))
    check('the badge lane and the WATCH dock re-lane on square viewports only (#8440)',
        /sqLanes = aspect >= 1 && aspect < 1\.35/.test(idxSrc) &&
        /const badgeGeom = \(\) => cupBadgeGeom\(W, H, hs, sqLanes \? \{ cy: Math\.round\(H \* 0\.75\), hh: 10 \} : undefined\)/.test(idxSrc) &&
        /const cb = badgeGeom\(\)/.test(idxSrc) &&
        /left: 'calc\(0\.75rem \+ var\(--sal, 0px\)\)', bottom: 'calc\(2rem \+ var\(--sab, 0px\)\)'/.test(idxSrc))
}

// ---- #517: an off-road drift-dump teaches the zig-zag (Jon's call, 'a') ----
// A keyboard drift held one way carves ~v/yaw = 200px, tighter than any corner
// (~865-1500px), so it walks off the asphalt and dumps its charge before tier 1
// (measured: off-road in ~22-30 ticks at cruise 6.0). The tap-tap steer that
// keeps a drift alive through the 9-tick grace was invisible to new players;
// the sim now surfaces it ONCE per race at the first off-road dump that pays
// nothing, and the HUD draws the line. These probes drive the exact repro.
{
    console.log('— the zig-zag lesson fires on a failed keyboard drift (#517) —')
    const m = await loadSim()
    selectCourse('corkscomb')
    const TS = Tmod.TRACK
    const bend = TS.pts.find((p) => Math.abs(p.k) > 1 / 1200)
    check('corkscomb has a bend to fail on (#517)', !!bend)
    const placeKart = (g) => {
        const P = g.karts[0]
        P.x = bend.x; P.y = bend.y; P.a = bend.a; P.idx = bend.i; P.hint = bend.i
        P.v = 6; P.spinT = 0; P.driftT = 0; P.charge = -1; P.driftG = 0
        P.boostT = 0; P.boostTier = -1
        return P
    }
    const heldDump = (g, P) => {
        placeKart(g)
        for (let i = 0; i < 120; i++) m.step(g, { u: true, drift: true, steer: 1 })
    }
    let dumpG = null
    for (const dir of [1, -1]) {
        const g = m.makeGame(7)
        g.phase = 'race'
        const P = placeKart(g)
        for (let i = 0; i < 120 && !g.zigHint; i++) m.step(g, { u: true, drift: true, steer: dir })
        if (g.zigHint) { dumpG = { g, P, dir }; break }
    }
    check('#517: held one-way drift at a bend walks off-road and the sim fires the zig-zag hint', !!dumpG)
    if (dumpG) {
        const { g, P, dir } = dumpG
        check('#517: the dump really left the asphalt and paid nothing (charge below tier 1)',
            Tmod.surfaceAt(P.x, P.y, P.hint).surf !== 'road' || P.offroad,
            `surf ${Tmod.surfaceAt(P.x, P.y, P.hint).surf}`)
        check('#517: the hint is on-screen for ~4 s of world time', g.zigHintT > 120 && g.zigHintT <= 240, `t=${g.zigHintT}`)
        check('#517: the hint routes as a sim event (audio/HUD can hook it)',
            g.events.filter((ev) => ev.e === 'zigHint').length === 1)
        placeKart(g)
        for (let i = 0; i < 120; i++) m.step(g, { u: true, drift: true, steer: dir })
        check('#517: the lesson is taught once per race — a second dump adds no event',
            g.events.filter((ev) => ev.e === 'zigHint').length === 1 && g.zigHint === 1)
        for (let i = 0; i < 241; i++) m.step(g, { u: false })
        check('#517: the hint expires (never permanent HUD clutter)', g.zigHintT === 0)
        const g2 = m.makeGame(11)
        g2.phase = 'race'
        const P2 = placeKart(g2)
        for (let i = 0; i < 40; i++) m.step(g2, { u: true, drift: true, steer: 0 })
        m.step(g2, { u: true })
        check('#517: a drift that never leaves the road teaches nothing', g2.zigHint === 0)
    }
    const idxSrc517 = readFileSync(IDXJS, 'utf8')
    check('index.jsx: the zig-zag line draws via the own font, gated on the countdown (#517)',
        /g\.zigHintT\s*>\s*0/.test(idxSrc517) && /drawText\(ctx,\s*'OFF-ROAD! TAP-TAP THE STEER'/.test(idxSrc517))
    check('index.jsx: zigHintT is exposed to the harness (#517)', /zigHintT:\s*g\.zigHintT/.test(idxSrc517))
    const simSrc517 = readFileSync(SIM, 'utf8')
    check('sim.js: the hint sets once (!g.zigHint) and decays every tick (#517)',
        /!g\.zigHint\b/.test(simSrc517) && /if \(g\.zigHintT > 0\) g\.zigHintT--/.test(simSrc517))
}

// ---- #1696: the sand remembers the race — live terrain deformation --------
// Ruts where the rear tyres run, heaped lips beside them, radial craters at
// cliff bumps — written into the ground bake, never read back by physics.
// Gates: the asphalt law (no texel on the road churns — judged at the texel's
// own centre with the global nearest line, so it holds by construction), the
// rut/crater rigs (mirror the wheel law against the sim's own per-tick poses),
// the depth law (hottest pass wins, never adds), determinism (same seed, same
// drive, byte-identical sand), and the physics-free promise (seed-0 autopilot
// still finishes at the pre-change tick 5773).
{
    console.log('— the sand remembers the race (#1696) —')
    const m = await loadSim()
    selectCourse('sandbank')
    const TS = Tmod.TRACK
    const TEXn = Tmod.TEX
    const TEXSn = Tmod.TEX_S
    const S = m.SAND
    const texKey = (wx, wy) => {
        const tx = Math.round(wx * TEXSn); const ty = Math.round(wy * TEXSn)
        if (tx < 0 || ty < 0 || tx >= TEXn || ty >= TEXn) return null
        return ty * TEXn + tx
    }
    const surfTex = (key) => {
        const tx = key % TEXn; const ty = (key - tx) / TEXn
        return Tmod.surfaceAt((tx + 0.5) / TEXSn, (ty + 0.5) / TEXSn, -1).surf
    }
    // pick the longest near-straight and enter it early
    let si = 0; let run = 0; let bestRun = 0
    for (let i = 0; i < TS.N; i++) { run = Math.abs(TS.pts[i].k) < 2e-4 ? run + 1 : 0; if (run > bestRun) { bestRun = run; si = i } }
    const entry = TS.pts[(si - 6 + TS.N) % TS.N]
    const placeSand = (g, v, lat, lean) => {
        const ca = Math.cos(entry.a); const sa = Math.sin(entry.a)
        const P = g.karts[0]
        P.x = entry.x - sa * lat; P.y = entry.y + ca * lat
        P.a = entry.a + lean; P.idx = entry.i; P.hint = entry.i
        P.v = v; P.spinT = 0; P.driftT = 0; P.charge = -1; P.driftG = 0
        P.boostT = 0; P.boostTier = -1; P.offroad = true; P.surf = 'sand'
        return P
    }
    // mirror of the sim's wheel law against RECORDED poses (physics come from
    // the sim; only the rut geometry is recomputed here)
    const wheelsFrom = (P, hot, store) => {
        const ca = Math.cos(P.a); const sa = Math.sin(P.a)
        const bx = P.x - ca * S.wheelBase; const by = P.y - sa * S.wheelBase
        const px = -sa; const py = ca
        for (const s of [-1, 1]) {
            const wk = texKey(bx + px * s * S.trackW, by + py * s * S.trackW)
            const lk = texKey(bx + px * s * S.lipOff, by + py * s * S.lipOff)
            if (wk !== null && surfTex(wk) !== 'road') store.wheels.push([wk, hot ? S.hot : S.roll])
            if (lk !== null && surfTex(lk) !== 'road') store.lips.push([lk, S.lip])
        }
    }
    const law = (map, key, d) => {
        const prev = map.get(key)
        map.set(key, d > 0 ? Math.max(prev ?? 0, d) : Math.min(prev ?? 0, d))
    }
    const runRig = (seed, v, drift, steer, ticks) => {
        const g = m.makeGame(seed)
        g.phase = 'race'; g.count = 0
        const P = placeSand(g, v, 121, 0)
        const wheels = new Map(); const lips = new Map()
        const centers = []
        const bumpPos = []
        for (let i = 0; i < ticks; i++) {
            m.step(g, drift ? { u: true, drift: true, steer } : { u: true, steer })
            if (P.surf === 'sand' && P.v > S.minV) {
                const w = []; const l = []
                wheelsFrom(P, P.driftT > 0, { wheels: w, lips: l })
                for (const [k, d] of w) law(wheels, k, d)
                for (const [k, d] of l) law(lips, k, d)
                const ck = texKey(P.x, P.y)
                if (ck !== null && surfTex(ck) !== 'road') centers.push(ck)
            }
            if (g.events.some((ev) => ev.e === 'bump' && ev.who === m.PLAYER.name)) bumpPos.push({ x: P.x, y: P.y })
        }
        return { g, P, wheels, lips, centers, bumpPos }
    }
    const runCrater = () => {
        // which way is the cliff from the entry? try both, take the first bump
        for (const dirLabel of ['toward outside', 'toward inside']) {
            const r = runRig(9, 7, false, dirLabel === 'toward outside' ? 0.32 : -0.32, 90)
            if (r.bumpPos.length > 0) return { ...r, dirLabel }
        }
        return null
    }
    const roll = runRig(3, 5, false, 0, 28)
    let missW = 0; let wrongW = 0
    for (const [k, d] of roll.wheels) { const v = roll.g.marks.get(k); if (v === undefined) missW++; else if (v !== d) wrongW++ }
    check('#1696 rut rig: every expected rear-wheel cell is carved at roll depth', roll.wheels.size > 12 && missW === 0 && wrongW === 0,
        `${roll.wheels.size} cells, ${missW} missing, ${wrongW} wrong`)
    let missL = 0; let wrongL = 0
    for (const [k, d] of roll.lips) {
        if (roll.wheels.has(k)) continue // a lip that is also a rut follows the rut
        const v = roll.g.marks.get(k); if (v === undefined) missL++; else if (v !== d) wrongL++
    }
    check('#1696 rut rig: the heaped lip lines the flanking cells (+1 tone, never churned dark)', roll.lips.size > 12 && missL === 0 && wrongL === 0,
        `${roll.lips.size} cells, ${missL} missing, ${wrongL} wrong`)
    let centerHit = 0
    for (const k of roll.centers) if (roll.g.marks.has(k)) centerHit++
    check('#1696 rut rig: the body hovers — the centre line cuts nothing on a plain roll', centerHit === 0, `${centerHit} centre cells carved`)
    check('#1696 depth law: a plain roll never cuts hot anywhere in its region',
        [...roll.wheels.keys(), ...roll.lips.keys()].every((k) => Math.abs(roll.g.marks.get(k) ?? 0) <= S.roll),
        'depth beyond roll found in a drift-free pass')
    const hot = runRig(3, 8, true, -0.25, 26)
    let hotCells = 0
    for (const [k] of hot.wheels) if (hot.g.marks.get(k) === S.hot) hotCells++
    check('#1696 hot rig: a drift entered at speed cuts deeper (depth 2) while it lives', hotCells >= 5, `${hotCells} hot cells`)
    const crater = runCrater()
    check('#1696 crater rig: the scripted run lands a cliff bump', crater !== null, crater ? `${crater.dirLabel}, ${crater.bumpPos.length} bumps` : 'no bump in either direction')
    if (crater) {
        const bp = crater.bumpPos[0]
        // the core lands at the CLAMP point (inside the tick, before the last
        // movement) — audit a small window around the observed contact pose
        const near = (v, lo, hi) => {
            let n = 0
            for (const [k, d] of crater.g.marks) {
                if (d !== v) continue
                const tx = k % TEXn; const ty = (k - tx) / TEXn
                const dx = (tx + 0.5) / TEXSn - bp.x; const dy = (ty + 0.5) / TEXSn - bp.y
                const dd = Math.sqrt(dx * dx + dy * dy)
                if (dd >= lo && dd <= hi) n++
            }
            return n
        }
        check('#1696 crater rig: the impact stamps a core at the contact, deepest in the marks',
            near(S.crater, 0, 8) >= 1, `cores within 8px: ${near(S.crater, 0, 8)}`)
        const ringCells = near(S.ring, 4, 26) + near(S.crater, 4, 26)
        check('#1696 crater rig: the shockwave ring surrounds the contact', ringCells >= 4, `${ringCells} ring cells in the 4..26px window`)
    }
    // determinism: the same seed + drive carves byte-identical sand
    const roll2 = runRig(3, 5, false, 0, 28)
    check('#1696 determinism: same seed, same drive — identical marks, identical hash',
        JSON.stringify([...roll.g.marks]) === JSON.stringify([...roll2.g.marks]) && m.stateHash(roll.g) === m.stateHash(roll2.g))
    // ---- #1718 cliff chips: a FAST bump scars the rock strata too ----------
    // coal chip at the contact + crack dashes at the wall foot (#2388 moved
    // the strata into true geometry — debris now scatters inward, where it
    // actually piles), stamped on the same texel queue; an impact the sand
    // could carry on its own
    // never chips; deterministic; and the #1702 flow decays chip → crack →
    // dents → pristine. A plain-throttle sand run HOVERS at sandTop (measured
    // 3.19..3.40 — acc cancels the sink), so the fast rig rides a live blue
    // boost: cap sandTop + TIERS[0].over = 5.0, and it arrives at the rock
    // above chipV (3.5). No rig trickery — a boosted impact IS the asphalt-
    // speed impact the law is about; plain sand must stay pristine by design.
    const chipRun = (v, lat, boost = false) => {
        for (const dirLabel of ['toward outside', 'toward inside']) {
            const g = m.makeGame(9)
            g.phase = 'race'; g.count = 0
            const P = placeSand(g, v, lat, 0)
            if (boost) { P.boostT = 90; P.boostTier = 0 }
            const steer = dirLabel === 'toward outside' ? 0.32 : -0.32
            const bumpPos = []
            for (let i = 0; i < 90; i++) {
                m.step(g, { u: true, steer })
                if (g.events.some((ev) => ev.e === 'bump' && ev.who === m.PLAYER.name)) bumpPos.push({ x: g.karts[0].x, y: g.karts[0].y })
            }
            if (bumpPos.length > 0) return { g, bumpPos, dirLabel }
        }
        return null
    }
    const imp = chipRun(7, 178, true)
    if (imp) {
        const bp = imp.bumpPos[0]
        const decals = [...imp.g.marks].filter(([, d]) => d >= S.crack)
        const nearD = (v, lo, hi) => decals.filter(([k, d]) => {
            if (d !== v) return false
            const tx = k % TEXn; const ty = (k - tx) / TEXn
            const dx = (tx + 0.5) / TEXSn - bp.x; const dy = (ty + 0.5) / TEXSn - bp.y
            return Math.sqrt(dx * dx + dy * dy) >= lo && Math.sqrt(dx * dx + dy * dy) <= hi
        }).length
        const chipPos = (() => {
            const [k] = decals.find(([, d]) => d === S.chip) || []
            if (k === undefined) return null
            const tx = k % TEXn; const ty = (k - tx) / TEXn
            return { x: (tx + 0.5) / TEXSn, y: (ty + 0.5) / TEXSn }
        })()
        const nearChip = (lo, hi) => {
            if (!chipPos) return 0
            return decals.filter(([k, d]) => {
                if (d !== S.crack) return 0
                const tx = k % TEXn; const ty = (k - tx) / TEXn
                return Math.hypot((tx + 0.5) / TEXSn - chipPos.x, (ty + 0.5) / TEXSn - chipPos.y) >= lo && Math.hypot((tx + 0.5) / TEXSn - chipPos.x, (ty + 0.5) / TEXSn - chipPos.y) <= hi
            }).length
        }
        check('#1718 chip rig: a fast bump stamps a coal chip at the contact',
            decals.length > 0 && nearD(S.chip, 0, 12) >= 1, `chips within 12px: ${nearD(S.chip, 0, 12)} (${decals.length} decals)`)
        check('#2388 chip rig: crack dashes scatter at the wall FOOT around the chip (debris falls inward, not into the now-3D strata)',
            nearChip(2, 30) >= 2, `crack dashes within 30px of the chip: ${nearChip(2, 30)}`)
        check('#1718 chip law: no decal texel sits on asphalt (markCell law)',
            decals.every(([k]) => surfTex(k) !== 'road'), `${decals.filter(([k]) => surfTex(k) === 'road').length} decals on road`)
        const imp2 = chipRun(7, 178, true)
        check('#1718 determinism: the chip scatter is a pose hash — same seed, same drive, identical scars',
            imp2 !== null && JSON.stringify([...imp.g.marks]) === JSON.stringify([...imp2.g.marks]))
        // an impact the sand could carry (<= sandTop) dents but never chips
        const slow = chipRun(2.2, 195)
        check('#1718 chip law: a low-speed bump churns sand but never chips the rock',
            slow !== null && slow.bumpPos.length > 0 && [...slow.g.marks.values()].every((v) => v < S.crack),
            slow ? `bumps ${slow.bumpPos.length}, max depth ${[...slow.g.marks.values()].reduce((a, v) => Math.max(a, v), 0)}` : 'no bump')
        // heal chain: park on the road and let time flow — the decal range must
        // drain (chip loses one step per pulse: 4.5 → crack → dents → gone)
        const Pp = imp.g.karts[0]
        const cpz = TS.pts[entry.i]
        Pp.x = cpz.x; Pp.y = cpz.y; Pp.v = 0; Pp.spinT = 0
        let chipLeft = 0; let crackSeen = 0; let decalLeft = 0
        for (let i = 0; i < 1200; i++) {
            m.step(imp.g, { u: false })
            if (i === S.healT + S.sweep + 5) chipLeft = [...imp.g.marks.values()].filter((v) => v >= S.chip).length
            if (i === S.healT + S.sweep + 5) crackSeen = [...imp.g.marks.values()].filter((v) => v >= S.crack).length
        }
        decalLeft = [...imp.g.marks.values()].filter((v) => v >= S.crack).length
        check('#1718 chip heal: the flow drains chips to cracks within one age-out, cracks gone after five',
            chipLeft === 0 && crackSeen >= 1 && decalLeft === 0,
            `chips@${S.healT + S.sweep + 5}: ${chipLeft}, cracks then: ${crackSeen}, decals@1200: ${decalLeft}`)
    } else {
        check('#1718 chip rig: the short run-up lands a cliff bump', false, 'no bump at lat 178 either direction')
    }
    // ---- #2395 item 6: a grind is not one impact — grit piles at the foot --
    // A pinned kart at asphalt speed sheds stone every GRIT.every ticks until
    // it escapes: the crack-depth count at the wall must GROW through the
    // grind (not just at the first chip), the pile must be pose-hash
    // deterministic (banked replays byte-identical), and a rock crawl under
    // GRIT.v must stay silent like the #1718 slow-bump law demands.
    {
        const crackCount = (g) => [...g.marks.values()].filter((d) => d === S.crack).length
        const grindRun = () => {
            const g = m.makeGame(9)
            g.phase = 'race'; g.count = 0
            const P = placeSand(g, 7, 178, 0)
            P.boostT = 90; P.boostTier = 0
            let early = 0; let pinnedTicks = 0
            for (let i = 0; i < 120; i++) {
                m.step(g, { u: true, steer: 0.32 })
                if ((P.wpress || 0) >= 2) pinnedTicks++
                if (i === 40) early = crackCount(g)
            }
            return { g, early, late: crackCount(g), pinnedTicks }
        }
        const grind = grindRun()
        check('#2395 grind rig: a pinned rock-speed grind PILES grit at the wall foot (grows between the bounces)',
            grind.pinnedTicks >= 8 && grind.late >= grind.early + 4,
            `cracks t40 ${grind.early} → t120 ${grind.late}, pinned ${grind.pinnedTicks} ticks`)
        const grind2 = grindRun()
        check('#2395 grind law: the pile is a pose+tick hash — same seed, same drive, identical debris',
            JSON.stringify([...grind.g.marks]) === JSON.stringify([...grind2.g.marks]))
        const crawl = chipRun(4, 178)
        check('#2395 grit law: a crawl under GRIT.v scuffs but throws no stone (slow-bump law stays pristine)',
            crawl !== null && [...crawl.g.marks.values()].every((v) => v < S.crack),
            crawl ? `bumps ${crawl.bumpPos.length}, max depth ${[...crawl.g.marks.values()].reduce((a, v) => Math.max(a, v), 0)}` : 'no bump')
    }
    // #1702 self-heal rig: drive a hot pass, then leave the kart coasting on
    // asphalt. A live cell must lose one depth step each SAND.healT ticks of
    // age (a lip at depth 1 goes straight to pristine), and a pass that is
    // just re-carved must reset its own clock without churning deeper.
    const healRig = (driveTicks, idleTicks, reDriveAt = -1) => {
        const g = m.makeGame(3)
        g.phase = 'race'; g.count = 0
        const P = placeSand(g, 8, 121, 0)
        for (let i = 0; i < driveTicks; i++) m.step(g, { u: true, drift: true, steer: -0.25 })
        const first = [...g.marks.entries()]
        // park ON the asphalt: idling must not coast into a corner — a bump
        // would crater fresh cells and fake a heal failure.
        const park = () => {
            P.x = entry.x; P.y = entry.y; P.a = entry.a; P.idx = entry.i; P.hint = entry.i
            P.v = 0; P.spinT = 0; P.driftT = 0; P.offroad = false; P.surf = 'road'
        }
        park()
        for (let i = 0; i < idleTicks; i++) {
            m.step(g, {})
            if (reDriveAt >= 0 && i >= reDriveAt) {
                if (i === reDriveAt) placeSand(g, 8, 121, 0)
                m.step(g, { u: true, drift: true, steer: -0.25 })
            } else if (reDriveAt < 0) park()
        }
        const reAt = reDriveAt >= 0 ? first.filter(([k, d]) => g.marks.get(k) === d).length : -1
        return { g, first, reAt }
    }
    const h3 = healRig(24, S.healT * 3 + S.sweep)
    let faded = 0; let stuckDeep = 0
    for (const [k, d] of h3.first) {
        const v = h3.g.marks.get(k) ?? 0
        if (d - v >= Math.min(d, 3)) faded++; else stuckDeep++
    }
    check('#1702 self-heal: a hot pass fades to pristine within 3 healT ticks of idle',
        faded === h3.first.length && stuckDeep === 0, `${faded}/${h3.first.length} fully faded`)
    const h1 = healRig(24, S.healT + S.sweep)
    const h0 = healRig(24, S.sweep)
    let tooSoon = 0
    for (const [k, d] of h0.first) if ((h0.g.marks.get(k) ?? 0) !== d) tooSoon++
    check('#1702 self-heal: fresh marks hold their depth until healT elapses', tooSoon === 0, `${tooSoon} faded early`)
    let oneStep = 0
    for (const [k, d] of h1.first) { const v = h1.g.marks.get(k) ?? 0; if (d > 0 && Math.abs(d - v) !== 1) oneStep++ }
    check('#1702 self-heal: one sweep past healT costs exactly one depth step', oneStep === 0, `${oneStep} off by one`)
    const hr = healRig(24, S.healT + S.sweep, S.healT - S.sweep)
    check('#1702 self-heal: a fresher pass re-arms the clock instead of churning deeper',
        hr.reAt > 0 && [...hr.g.marks.values()].every((v) => v >= S.lip && v <= S.chip),
        `${hr.reAt} held at original depth`)
    // autopilot: with #1702 the audit must sample the WHOLE carve record —
    // markDelta is the complete carve ledger, and at the finish the sand has
    // already flowed flat (the autopilot runs asphalt near the flag: that IS
    // the promise). ever/peak proves fades happened mid-race.
    const gH = m.makeGame(0)
    let gh0 = 0; let sizePeak = 0
    const everSeen = new Set(); let roadEver = 0; let depthBadEver = 0
    const histEver = {}
    while (!gH.end && gh0 < 60000) {
        m.step(gH, m.decide(gH))
        gh0++
        for (const [k, d] of gH.markDelta) {
            if (everSeen.has(k)) continue
            everSeen.add(k)
            if (surfTex(k) === 'road') roadEver++
            if (d !== 0) {
                histEver[d] = (histEver[d] || 0) + 1
                if (d < S.lip || d > S.chip) depthBadEver++
            }
        }
        if (gH.marks.size > sizePeak) sizePeak = gH.marks.size
    }
    check('#1702 the sand flows mid-race: far more cells got carved than survive at the flag',
        everSeen.size > gH.marks.size + 200 && sizePeak > gH.marks.size,
        `ever ${everSeen.size}, peak ${sizePeak}, at flag ${gH.marks.size}`)
    check('#1702 determinism: the heal is tick-driven — same seed, same drive, identical marks + hash',
        (() => {
            const a = m.makeGame(5); const b = m.makeGame(5)
            for (let i = 0; i < 600; i++) { m.step(a, m.decide(a)); m.step(b, m.decide(b)) }
            return JSON.stringify([...a.marks]) === JSON.stringify([...b.marks]) && m.stateHash(a) === m.stateHash(b)
        })())
    // physics-free promise: pre-change main finishes the sandbank seed-0
    // autopilot at tick 9514/win (measured at dd892e3) — this branch must too.
    const g0 = m.makeGame(0)
    let guard0 = 0
    while (!g0.end && guard0 < 60000) m.step(g0, m.decide(g0))
    check('#1696 the deformation is presentation-only: sandbank seed 0 autopilot still finishes at tick 9514',
        g0.tick === 9514 && g0.end === 'win', `tick ${g0.tick} end ${g0.end}`)
    check('#1696 an autopilot race still marks the sand (#1702: while the passes are fresh)',
        everSeen.size > 100 && sizePeak > 100, `ever ${everSeen.size} cells, peak ${sizePeak}`)
    check('#1696 the asphalt law: no texel carved in a whole race sits on the road', roadEver === 0, `${roadEver} violations`)
    let depthBad = depthBadEver
    const hist = histEver
    check('#1696 every cell carved in a whole race sits inside [lip, chip] (#1718 widens the law for coal decals)', depthBad === 0, JSON.stringify(hist))
    check('#1696 a fresh game starts on smooth sand', m.makeGame(11).marks.size === 0)
    // straddle rig: a kart riding the edge line — its LIP shovel reaches onto
    // the asphalt shoulder of the road. The guard must refuse every one.
    const strad = (() => {
        const g = m.makeGame(4)
        g.phase = 'race'; g.count = 0
        placeSand(g, 4.5, 113, 0)
        for (let i = 0; i < 24; i++) m.step(g, { u: true })
        let rc = 0
        for (const k of g.marks.keys()) if (surfTex(k) === 'road') rc++
        return { size: g.marks.size, rc }
    })()
    check('#1696 the edge-line straddle: lips pile up right at the paint but never on it',
        strad.size > 8 && strad.rc === 0, `${strad.size} cells, ${strad.rc} on road`)
    // source pins: the law + the heal + the harness hook
    const simSrcSD = readFileSync(SIM, 'utf8')
    const idxSrcSD = readFileSync(IDXJS, 'utf8')
    check('sim.js: makeGame carries a fresh marks Map and step flushes markDelta every tick',
        /marks:\s*new Map\(\)/.test(simSrcSD) && /g\.markDelta\.length\s*=\s*0/.test(simSrcSD))
    check('sim.js: the asphalt guard judges the texel centre against the global nearest line',
        /surfaceAt\(wx0, wy0, -1\)\.surf === 'road'/.test(simSrcSD))
    check('index.jsx: the bake clones the pristine cache and a new marks Map heals it flat',
        /gnd = new Uint32Array\(gnd0\)/.test(idxSrcSD) && /gnd\.set\(gnd0\)/.test(idxSrcSD))
    check('index.jsx: the loop applies the deform after every sim step, and the harness can see it',
        /step\(g, live \? inp : decide\(g\)\)\s*\n\s*applyDeform\(\)/.test(idxSrcSD) && /marks:\s*g\.marks\.size/.test(idxSrcSD))
    // #1718 item 1 — the sandSpray law: a drift that bites sand gets its picture
    // (the visual twin of sandWhoosh). Node pins the law; the entry-edge wiring and
    // the apron tint are pinned as source, since stepFx is renderer-only DOM code.
    const spray = Tmod.sandSpray
    check('#1718 sandSpray: a held drift on sand at speed sprays',
        spray(30, 'sand', 5) > 0 && spray(1, 'sand', 8) > 0)
    check('#1718 sandSpray: nothing else sprays — straight sand, road/kerb drifts and crawling all read 0',
        spray(0, 'sand', 8) === 0 && spray(30, 'road', 8) === 0 && spray(30, 'kerb', 8) === 0 &&
        spray(30, 'wall', 8) === 0 && spray(30, 'sand', 1) === 0 && spray(0, 'road', 1) === 0)
    check('#1718 sandSpray: intensity rides speed sub-linearly and saturates at 1',
        Math.abs(spray(10, 'sand', 1.0000001) - 0.5) < 1e-6 && spray(10, 'sand', 3) < spray(10, 'sand', 6) &&
        spray(10, 'sand', 8) === 1 && spray(10, 'sand', 99) === 1)
    check('#1718 index.jsx fires the burst only on the law\'s entry edge and draws dust in the course apron tint',
        /sandSpray\(P\.driftT, P\.surf, P\.v\)/.test(idxSrcSD) && /spray > 0 && !sprayPrev/.test(idxSrcSD) &&
        /fillStyle = APRON_C/.test(idxSrcSD))

    // #1718 item 4 — tread in the ruts: a depth>=2 carve is packed soil, not a
    // flat sticker. Node pins the law (two-tone dashes, exact 1/3 density so the
    // mean step is unchanged, diagonal phase, flat below depth 2); applyDeform is
    // renderer-only DOM code, so its wiring is pinned as source, same style as
    // item 1's entry-edge gate above.
    const tread = Tmod.rutTexel
    check('#1718 tread: a depth>=2 rut is two-tone — speckles, not a flat tint',
        typeof tread === 'function' && tread(0, 0, 2) !== tread(1, 0, 2) &&
        [tread(0, 0, 2), tread(1, 0, 2), tread(2, 0, 2)].every((k) => k === 1.8 || k === 0.6))
    check('#1718 tread: dash density is an exact third, so the mean step stays 0.11 per depth',
        (() => {
            let n = 0; let dark = 0; let sum = 0
            for (let ty = 0; ty < 7; ty++) {
                for (let tx = 0; tx < 9; tx++) { n++; const k = tread(tx, ty, 2); sum += k; if (k > 1) dark++ }
            }
            return dark * 3 === n && Math.abs(sum / n - 1) < 1e-12
        })())
    check('#1718 tread: the dashes run diagonal — same phase along the tread direction, at any depth>=2',
        tread(4, 5, 2) === tread(6, 4, 2) && tread(4, 5, 2) === tread(2, 6, 2) &&
        tread(4, 5, 3) === tread(6, 4, 3) && tread(4, 5, 2) === tread(4, 5, 3))
    check('#1718 tread: depth below 2 stays a flat tint — rolls, rings and lips are untouched',
        tread(0, 0, 1) === 1 && tread(7, 13, 1) === 1 && tread(7, 13, -1) === 1 && tread(2, 9, 0) === 1)
    check('#1718 index.jsx folds the tread law into applyDeform on the same texel queue',
        /const f = 1 - 0\.11 \* d \* rutTexel\(tx0, \(key - tx0\) \/ TEX, d\)/.test(idxSrcSD) &&
        /const tx0 = key % TEX/.test(idxSrcSD))
}

{
    console.log('— the road remembers the drift (#5776) —')
    const m = await loadSim()
    selectCourse('sandbank')
    const TS = Tmod.TRACK
    const TEXn = Tmod.TEX
    const TEXSn = Tmod.TEX_S
    const RB = m.RUBBER
    const surfTex = (key) => {
        const tx = key % TEXn; const ty = (key - tx) / TEXn
        return Tmod.surfaceAt((tx + 0.5) / TEXSn, (ty + 0.5) / TEXSn, -1).surf
    }
    // corner-entry rig: the sharpest bend on sandbank, entered 10 points early
    // at speed — the AI holds the drift from entry (#5758 chaining), so every
    // pinned tier gets a long carved run. Rivals are dropped: they drift gold
    // on purpose and would pollute the player-only depth assertions.
    let ci = 0; let ck = 0
    for (let i = 0; i < TS.N; i++) { if (Math.abs(TS.pts[i].k) > ck) { ck = Math.abs(TS.pts[i].k); ci = i } }
    const corner = TS.pts[(ci - 10 + TS.N) % TS.N]
    const driftRun = (seed, ticks, charge) => {
        const g = m.makeGame(seed)
        g.phase = 'race'; g.count = 0; g.karts = [g.karts[0]]
        const P = g.karts[0]
        P.x = corner.x; P.y = corner.y; P.a = corner.a; P.idx = corner.i; P.hint = corner.i; P.v = 7
        for (let i = 0; i < ticks; i++) { P.charge = charge; m.step(g, m.decide(g)) }
        return g
    }
    // (a) the tier law — a pinned charge lays exactly one rut depth. The pin
    // survives the tick: charge < 0 restarts at bendW (<= 1), charge >= 0
    // grows by at most bendW <= 1 — never across the next tier's threshold.
    for (const [charge, want] of [[-1, 1], [55, 2], [110, 3], [170, 4]]) {
        const g = driftRun(5, 120, charge)
        const dep = [...new Set([...g.rubber.values()])].sort()
        check(`#5776 tier law: charge ${charge} lays depth ${want} only`,
            g.rubber.size > 30 && dep.length === 1 && dep[0] === want,
            `size ${g.rubber.size}, depths ${JSON.stringify(dep)}`)
    }
    // (b) rolling lays NOTHING — every kart runs on road all lap; roll rubber
    // would grey the course uniformly and erase the signature.
    {
        const g = m.makeGame(5)
        g.phase = 'race'; g.count = 0; g.karts = [g.karts[0]]
        for (let i = 0; i < 60; i++) m.step(g, { u: true })
        check('#5776 rolling tyres lay no rubber (60 ticks on road)', g.rubber.size === 0, `size ${g.rubber.size}`)
    }
    // (c) a spin drags one scuff at the kart's own pose — depth 1 exactly.
    // Three honest ticks first so k.surf is computed, not assumed.
    {
        const g = m.makeGame(5)
        g.phase = 'race'; g.count = 0; g.karts = [g.karts[0]]
        const k = g.karts[0]
        for (let i = 0; i < 3; i++) m.step(g, { u: true })
        for (let i = 0; i < 10; i++) { k.spinT = 10; k.v = 5; k.charge = -1; m.step(g, {}) }
        const dep = [...new Set([...g.rubber.values()])]
        check('#5776 a spin drags a depth-1 scuff, never a tier rut',
            g.rubber.size > 0 && dep.length === 1 && dep[0] === RB.scuff,
            `size ${g.rubber.size}, depths ${JSON.stringify(dep)}`)
    }
    // (d) hottest pass wins — the unit law: the same texel taken at 1 then 4
    // stays 4, and a cooler 2 re-pass is a no-op (no delta entry). The same
    // pose twice is the only way to guarantee the re-pass lands on one texel.
    {
        const g = m.makeGame(5)
        const k = g.karts[0]
        m.markRubberCell(g, k.x, k.y, 1)
        m.markRubberCell(g, k.x, k.y, 4)
        const key = Math.round(k.y * TEXSn) * TEXn + Math.round(k.x * TEXSn)
        m.markRubberCell(g, k.x, k.y, 2)
        const deltas = g.rubberDelta.filter(([kk]) => kk === key).map(([, d]) => d)
        check('#5776 hottest pass wins: 1 then 4 stays 4, a cooler re-pass writes nothing',
            g.rubber.get(key) === 4 && JSON.stringify(deltas) === '[1,4]',
            `depth ${g.rubber.get(key)}, deltas ${JSON.stringify(deltas)}`)
    }
    // (e) a whole autopilot race (seed 0 — the README's tick pin): rubber
    // lives ONLY on road texels, never shares a texel with the sand channel,
    // and the state hash ignores it (presentation, not physics).
    {
        const g = m.makeGame(0)
        let n = 0
        while (!g.end && n < 60 * 300) { m.step(g, m.decide(g)); n++ }
        let onRoad = 0; let shared = 0
        for (const key of g.rubber.keys()) {
            if (surfTex(key) === 'road') onRoad++
            else if (g.marks.has(key)) shared++
        }
        let marksOnRoad = 0
        for (const key of g.marks.keys()) if (surfTex(key) === 'road') marksOnRoad++
        const h1 = m.stateHash(g)
        const rub = g.rubber; g.rubber = new Map()
        const h2 = m.stateHash(g)
        g.rubber = rub
        check('#5776 a whole race lays rubber only on the road, disjoint from the sand',
            !!g.end && g.rubber.size > 200 && onRoad === g.rubber.size && shared === 0 && marksOnRoad === 0,
            `tick ${n}, rubber ${g.rubber.size}, off-road ${g.rubber.size - onRoad}, shared ${shared}, marks-on-road ${marksOnRoad}`)
        check('#5776 the state hash ignores rubber — it is presentation, not physics', h1 === h2)
    }
    // (f) determinism — the same rig twice lays byte-identical rubber.
    {
        const a = driftRun(7, 90, 110); const b = driftRun(7, 90, 110)
        const j = (g) => JSON.stringify([...g.rubber.entries()].sort((x, y) => x[0] - y[0]))
        check('#5776 the rubber channel is deterministic', j(a) === j(b) && a.rubber.size > 30, `size ${a.rubber.size}`)
    }
    // (g) a fresh game starts smooth, and NOTHING heals the road — the #1702
    // heal law is the dune's law; the asphalt keeps the race for the session.
    {
        check('#5776 a fresh game starts on smooth asphalt', m.makeGame(11).rubber.size === 0)
        const g = driftRun(5, 90, 110)
        const before = new Map(g.rubber)
        const t0 = g.tick
        while (g.tick - t0 < 3 * m.SAND.healT) m.step(g, { u: true })
        let lost = 0; let lightened = 0
        for (const [key, d] of before) {
            const now = g.rubber.get(key)
            if (now === undefined) lost++; else if (now < d) lightened++
        }
        check(`#5776 the road never heals — ${before.size} recorded cells survive 3 heal cycles`,
            lost === 0 && lightened === 0, `lost ${lost}, lightened ${lightened}`)
    }
    // (h) source pins — the channel's wiring in both files.
    {
        const simSrcRB = readFileSync(SIM, 'utf8')
        const idxSrcRB = readFileSync(IDXJS, 'utf8')
        check('sim.js: the rubber write path is the sand guard\'s exact inverse, road-only',
            /export function markRubberCell/.test(simSrcRB) &&
            /surfaceAt\(wx0, wy0, -1\)\.surf !== 'road'\) return/.test(simSrcRB))
        check('sim.js: the drive branch lays scuffs and tier ruts; makeGame carries the channel',
            /markRubberCell\(g, k\.x, k\.y, RUBBER\.scuff\)/.test(simSrcRB) &&
            /Math\.max\(1, tierFor\(k\.charge\) \+ 2\)/.test(simSrcRB) &&
            /rubber: new Map\(\), rubberDelta: \[\]/.test(simSrcRB))
        check('index.jsx: RUBBER is imported and folded over the pristine asphalt with the tread law',
            /SAND, RUBBER \} from '\.\/sim'/.test(idxSrcRB) &&
            /RUBBER\.k \* d \* rutTexel\(tx0, \(key - tx0\) \/ TEX, d\)/.test(idxSrcRB) &&
            /gndRubber !== g\.rubber/.test(idxSrcRB))
        check('index.jsx: snapshot/restore carry the channel and the harness can census it',
            /rubber: \[\.\.\.g\.rubber\]/.test(idxSrcRB) &&
            /g\.rubber = new Map\(rubber \|\| \[\]\)/.test(idxSrcRB) &&
            /rubber: \(\) => \{/.test(idxSrcRB))
    }
}

// ---- #2388: the strata stand up — bake, shell and painter wiring ----------
// The rock annulus must be GONE from the bake (it is geometry now); the
// renderer must merge wall quads into the sprite far→near sort and project
// height the pinhole way; the chip debris must scatter toward the road.
// Source-scan gates (the #502/#1718 precedent — DOM painting is unobservable
// in Node). Wrapped so the --mutate pass can re-run the exact same eyes on
// mutated files.
const IDX_PATH_SC = fileURLToPath(new URL('../src/games/CometDrift/index.jsx', import.meta.url))
const ART_PATH_SC = fileURLToPath(new URL('../src/games/CometDrift/art.js', import.meta.url))
const SIM_PATH_SC = fileURLToPath(new URL('../src/games/CometDrift/sim.js', import.meta.url))
const wallShellGates = (check) => {
    const artSrc = readFileSync(ART_PATH_SC, 'utf8')
    const idxSrc = readFileSync(IDX_PATH_SC, 'utf8')
    const simSrc = readFileSync(SIM_PATH_SC, 'utf8')
    const bakeFn = artSrc.slice(artSrc.indexOf('export function buildGround'), artSrc.indexOf('// ---- sky:'))
    check('#2388 bake paints NO rock: the strata fills + radial cracks left the bake',
        !/fillLaw|cracks\(\s*0|P\.rimLit|lawBand/.test(bakeFn),
        'rock paint found in buildGround' )
    check('#2388 bake keeps the wall\'s cast shade and apron (shadow is still ground)',
        /band\(P\.rockShadow, KERB_R \+ 8\)/.test(bakeFn) && /band\(P\.apronShade, ROAD_R \+ 16\)/.test(bakeFn))
    check('#2388 the renderer merges wall quads into the sprite far→near sort (honest occlusion)',
        /for \(const w of buildWalls\(\)\) items\.push\(w\)/.test(idxSrc) &&
        /if \(it\.kind === 'w'\) \{ drawWallQuad\(it\); continue \}/.test(idxSrc) &&
        /\(a\.kind === 'w' \? 0 : 1\) - \(b\.kind === 'w' \? 0 : 1\)/.test(idxSrc))
    check('#2388 height rides the pinhole: crest y = HZ + (CAM_H − rise)·s',
        /yt0 = HZ \+ \(CAM_H - h0\) \* sA/.test(idxSrc) && /yt1 = HZ \+ \(CAM_H - h1\) \* sB/.test(idxSrc))
    check('#2388 faces paint the strata vertically: dark→mid→light→rim gradient stops',
        /addColorStop\(0, P\.rockDark\)/.test(idxSrc) && /addColorStop\(br\[2\], P\.rimLit\)/.test(idxSrc))
    check('#2388 collision debris scatters inward: chip and dashes fall to the wall foot',
        /markCell\(g, k\.x - nx \* 3, k\.y - ny \* 3, SAND\.chip\)/.test(simSrc) &&
        /const out = -\(5 \+ i \* 3/.test(simSrc))
    // #2395 polish: sun-side faces, adaptive stride, index-pinned cracks,
    // per-course crest over a coal edge, grind grit. Source-scan gates (the
    // #2388 precedent) so --mutate can re-run these eyes on planted files.
    check('#2395 sun-side law paints faces: warm down-sun, cool up-sun, both capped by SUN_TINT',
        /wallSun\(i, s\)/.test(idxSrc) && /SUN_TINT\.maxWarm/.test(idxSrc) && /SUN_TINT\.maxCool/.test(idxSrc) &&
        /rgbaS\(P\.sun,/.test(idxSrc) && /rgbaS\(P\.skyTop,/.test(idxSrc))
    check('#2395 near segments break stride 1 (smooth crest up close), far segments stay stride 2',
        /pr0\.f > 0 && pr0\.f < WALL_STRIDE_NEAR \? 1 : WALL_STRIDE/.test(idxSrc))
    check('#2395 cracks are a per-index pick — the per-frame stride carry is gone (no strobe)',
        /crack: wallCrack\(i, s\)/.test(idxSrc) && !/nextCrack/.test(idxSrc))
    check('#2395 the crest runs its own tint over a coal depth-edge (mesas cannot read through)',
        /rgbaS\(P\.outline, 0\.5\)/.test(idxSrc) && /ctx\.strokeStyle = P\.crest/.test(idxSrc))
    check('#2395 a pinned grind feeds grit at the foot between the bounces (sim-side)',
        /grindGrit\(g, k, nx, ny\)/.test(simSrc) && /\(k\.wpress \|\| 0\) < 2/.test(simSrc) &&
        /g\.tick % GRIT\.every/.test(simSrc))
}
wallShellGates(check)

// ---- #2395 polish laws in Node: sun-side cosine, crack cadence, crest roles
{
    const A = await import('../src/games/CometDrift/art.js')
    const N = (await import('../src/games/CometDrift/track.js')).TRACK.N
    const rgb = (h) => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)]
    const lum = (h) => { const [r, g, b] = rgb(h); return r * 0.299 + g * 0.587 + b * 0.114 }
    let symBad = 0; let warm = 0; let cool = 0
    for (let i = 0; i < N; i++) {
        const sd1 = A.wallSun(i, 1); const sd2 = A.wallSun(i, -1)
        if (Math.abs(sd1 + sd2) > 1e-9) symBad++
        if (sd1 > 0.3) warm++
        if (sd1 < -0.3) cool++
    }
    check('#2395 sun-side law: faces opposite each other are exact opposites of sun-dot',
        symBad === 0, `${symBad} asymmetric points`)
    check('#2395 sun-side law: a full lap shows both a lit and a shaded canyon side',
        warm > N * 0.15 && cool > N * 0.15, `warm ${warm}, cool ${cool} of ${N}`)
    let crackN = 0
    for (let i = 0; i < N; i++) if (A.wallCrack(i, 1)) crackN++
    const dens = crackN / N
    check('#2395 crack law is a pure pick per track index (tick-persistent by construction)',
        dens > 0.1 && dens < 0.5, `density ${(dens * 100).toFixed(1)}%`)
    check('#2395 crack cadence reads as occasional fractures, not a cracked face on every quad',
        dens < 0.5, `cracks on ${crackN} of ${N} segments (~every ${(1 / dens).toFixed(1)} faces, was every face)`)
    const crestBad = []
    for (const id of ['dusk', 'noon', 'dawn', 'heat']) {
        const P = A.paletteFor(id)
        if (!P.crest) crestBad.push(`${id}: no crest role`)
        else if (!(lum(P.crest) > lum(P.rimLit))) crestBad.push(`${id}: crest not brighter than rim`)
    }
    check('#2395 every course carries its own crest tint, hotter than its rim stratum',
        crestBad.length === 0, crestBad.join('; ') || 'dusk/noon/dawn/heat crests pinned')
}

if (process.argv.includes('--mutate')) {
    // #1498 mutants: (1) restore the narrow 132px clamp — the corridor the
    // maps drew escapes *past* the paint at race speed, and the autopilot's
    // wall-bump budget must blow; (2) decouple the painted rim from the law —
    // the rim-coherence gate must go blind-free.
    {
        const { fileURLToPath } = await import('node:url')
        const artPath = fileURLToPath(new URL('../src/games/CometDrift/art.js', import.meta.url))
        const m1498 = async (label, run) => {
            const before = R.fail
            await run()
            if (R.fail > before) console.log(`  MUTANT DIED — ${label}: the #1498 corridor gate is load-bearing`)
            else console.log(`  MUTANT SURVIVED — ${label}: the #1498 corridor gate is BLIND`)
        }
        const simSrcN = readFileSync(SIM, 'utf8')
        const SIMP = fileURLToPath(SIM)
        try {
            plant(SIMP, simSrcN.replace('const lim = wallLatAt(surf.i, side)', 'const lim = Math.min(132, wallLatAt(surf.i, side))'))
            await m1498('the sim clamp is shoved back to the old 132px corridor', async () => {
                const m = await loadSim()
                for (const c of COURSES) {
                    selectCourse(c.id); selectCourse(c.id)
                    let tot = 0
                    for (const seed of [0, 7, 9, 42]) {
                        const g = m.makeGame(seed)
                        let n = 0
                        while (!g.end && n < 60 * 300) { m.step(g, m.decide(g)); n++ }
                        tot += g.events.filter(ev => ev.e === 'bump' && ev.who === m.PLAYER.name).length
                    }
                    check(`${c.id}: narrow-clamp mutant overruns the bump budget (#1498)`, tot > (BUMP_CAP[c.id] ?? 8), `bumps ${tot}`)
                }
            })
        } finally { pull(SIMP) }
        const artSrcN = readFileSync(artPath, 'utf8')
        try {
            plant(artPath, artSrcN.replace('export function strataAt(i, side) {\n    const w = wallLatAt(i, side)', 'export function strataAt(i, side) {\n    const w = WALL_R'))
            await m1498('the painted rim ignores the escape law (constant 132 ring again)', async () => {
                const A = await import('../src/games/CometDrift/art.js' + '?m=' + Math.random())
                for (const c of COURSES) {
                    selectCourse(c.id); selectCourse(c.id)
                    lawGates(c, Tmod, A, check)
                }
            })
        } finally { pull(artPath) }
    }

    // #2388 mutants: (1) zero the rise law — the canyon must be caught lying
    // flat on the escape law; (2) decouple the quads from the sprite sort —
    // the honest-occlusion merge gate must notice rock and karts no longer
    // depth-sort together.
    {
        const { fileURLToPath } = await import('node:url')
        const artPathW = fileURLToPath(new URL('../src/games/CometDrift/art.js', import.meta.url))
        const idxPathW = fileURLToPath(new URL('../src/games/CometDrift/index.jsx', import.meta.url))
        const artSrcW = readFileSync(artPathW, 'utf8')
        const idxSrcW = readFileSync(idxPathW, 'utf8')
        const diedW = async (label, run) => {
            const before = R.fail
            await run()
            if (R.fail > before) console.log(`  MUTANT DIED — ${label}: the #2388 wall gates are load-bearing`)
            else console.log(`  MUTANT SURVIVED — ${label}: the #2388 wall gates are BLIND`)
        }
        try {
            plant(artPathW, artSrcW.replace('(strataAt(i, side)[0] - ROCK_FOOT) * STRATA_K', '0'))
            await diedW('the walls stay flat (rise law zeroed)', async () => {
                const A2 = await import('../src/games/CometDrift/art.js' + '?m=' + Math.random())
                for (const c of COURSES) {
                    selectCourse(c.id); selectCourse(c.id)
                    lawGates(c, Tmod, A2, check)
                }
            })
        } finally { pull(artPathW) }
        try {
            plant(idxPathW, idxSrcW.replace('for (const w of buildWalls()) items.push(w)', ''))
            await diedW('walls drawn outside the sprite sort (merge removed)', async () => wallShellGates(check))
        } finally { pull(idxPathW) }
    }

    // #2395 mutants: (1) never-crack threshold — the cadence gate must see a
    // wall with no fractures at all; (2) strip a crest tint — the crest-role
    // gate must name the course; (3) constant stride — the faceting gate must
    // catch the camera-side chord widening again; (4) grit past every grind —
    // the pile rig must notice the foot going silent mid-grind.
    {
        const { fileURLToPath } = await import('node:url')
        const artPathP = fileURLToPath(new URL('../src/games/CometDrift/art.js', import.meta.url))
        const idxPathP = fileURLToPath(new URL('../src/games/CometDrift/index.jsx', import.meta.url))
        const simPathP = fileURLToPath(new URL('../src/games/CometDrift/sim.js', import.meta.url))
        const diedP = async (label, run) => {
            const before = R.fail
            await run()
            if (R.fail > before) console.log(`  MUTANT DIED — ${label}: the #2395 polish gates are load-bearing`)
            else console.log(`  MUTANT SURVIVED — ${label}: the #2395 polish gates are BLIND`)
        }
        try {
            plant(artPathP, readFileSync(artPathP, 'utf8').replace('export const WALL_CRACK_AT = 0.66', 'export const WALL_CRACK_AT = 1.5'))
            await diedP('fractures are switched off track-wide', async () => {
                const A2 = await import('../src/games/CometDrift/art.js' + '?p=' + Math.random())
                const N2 = (await import('../src/games/CometDrift/track.js' + '?p=' + Math.random())).TRACK.N
                let n = 0
                for (let i = 0; i < N2; i++) if (A2.wallCrack(i, 1)) n++
                check('#2395 crack cadence: the wall keeps a believable fracture rate', n > N2 * 0.1, `cracks on ${n} of ${N2}`)
            })
        } finally { pull(artPathP) }
        try {
            plant(artPathP, readFileSync(artPathP, 'utf8').replace("    crest:     '#e8ac68',\n", ''))
            await diedP('Sunset Gulch loses its crest role', async () => {
                const A2 = await import('../src/games/CometDrift/art.js' + '?p=' + Math.random())
                const P2 = A2.paletteFor('dusk')
                check('#2395 dusk keeps its crest tint', Boolean(P2.crest), P2.crest || 'missing')
            })
        } finally { pull(artPathP) }
        try {
            plant(idxPathP, readFileSync(idxPathP, 'utf8').replace('pr0.f > 0 && pr0.f < WALL_STRIDE_NEAR ? 1 : WALL_STRIDE', 'WALL_STRIDE'))
            await diedP('the near-camera stride-1 break is removed (crest facets return)', async () => wallShellGates(check))
        } finally { pull(idxPathP) }
        try {
            plant(simPathP, readFileSync(simPathP, 'utf8').replace('v: 3.6, every: 4', 'v: 99, every: 4'))
            await diedP('grit speed raised past every grind (the pile never grows)', async () => {
                const Mg = await import('../src/games/CometDrift/sim.js' + '?p=' + Math.random())
                const Tk = await import('../src/games/CometDrift/track.js' + '?p=' + Math.random())
                const e = Tk.TRACK.pts[0]
                const g = Mg.makeGame(9)
                g.phase = 'race'; g.count = 0
                const P = g.karts[0]
                P.x = e.x - Math.sin(e.a) * 178; P.y = e.y + Math.cos(e.a) * 178
                P.a = e.a; P.idx = 0; P.hint = 0
                P.v = 7; P.spinT = 0; P.driftT = 0; P.charge = -1; P.driftG = 0
                P.boostT = 90; P.boostTier = 0; P.offroad = true; P.surf = 'sand'
                // crack-depth cells on a PINNED tick (wpress>=2) are grit: chips
                // fire only on the arrival tick (wpress===1), and no other law
                // writes 3.5 (SAND ring=1, crater=3, chip=4.5).
                let prev = 0; let gritTicks = 0
                for (let i = 0; i < 120; i++) {
                    Mg.step(g, { u: true, steer: 0.32 })
                    const n = [...g.marks.values()].filter((d) => d === 3.5).length
                    if (n > prev && (P.wpress || 0) >= 2) gritTicks++
                    prev = n
                }
                check('#2395 grind rig: stone drops DURING the pin, not just at the arrival (grit ticks)', gritTicks >= 1, `crack-depth deposits on pinned ticks: ${gritTicks}`)
            })
        } finally { pull(simPathP) }
    }

    // #1687 mutant: restore the pre-change rival drift rule — hold every bend
    // the look window sees, bank whatever the corner feeds — and demand the
    // drift-economy gates go red. Tier-points and violet floors are properties
    // of the PLAN, not of the tracks, so the mutant must undercut every course.
    {
        const { fileURLToPath } = await import('node:url')
        const simPath = fileURLToPath(SIM)
        const simSrcC = readFileSync(SIM, 'utf8')
        const diedC = async (label, run) => {
            const before = R.fail
            await run()
            if (R.fail > before) console.log(`  MUTANT DIED — ${label}: the #1687 drift-economy gates are load-bearing`)
            else console.log(`  MUTANT SURVIVED — ${label}: the #1687 drift-economy gates are BLIND`)
        }
        const cornerLuckMut = simSrcC.replace(`        const onRoad = !k.offroad && k.wpress === 0
        if (k.driftT === 0) {
            inp.drift = k.v > 5 && bend && onRoad
        } else {
            // #1690: the target reads the corner actually in the brake
            // window — hairpins invite gold, sweepers pay blue onto the exit.
            // #5758 chain ambition: while a boost is live, front-of-pack skill
            // hunts the LINK chain — the tier target caps at violet (the top
            // tier a re-seat can pay inside the boost life), and a charge too
            // small to bank yet is HELD on-road instead of dumped. The human
            // could already chain; the field never aimed.
            const chaining = k.boostT > 0 && skill >= DRIFT_PLAN.chainSkill
            const tIdx = chaining
                ? Math.min(DRIFT_PLAN.targetIdx(skill, kmax), DRIFT_PLAN.chainTarget)
                : DRIFT_PLAN.targetIdx(skill, kmax)
            // #5769 item 3: the ambition is a CHARGE target with the raise's
            // gradient inside it (sweeper half-climb, hairpin full climb),
            // capped by tIdx exactly as the flat TIERS[tIdx].t comparison was.
            const hungry = k.charge < DRIFT_PLAN.chargeTarget(skill, kmax, tIdx)
            const chain = T.aheadK(k.idx, Math.round((look + 8) * DRIFT_PLAN.chain)) > DRIFT_PLAN.kBend
            const exit = T.aheadK(k.idx, DRIFT_PLAN.exitWin) <= DRIFT_PLAN.kBend
            inp.drift = onRoad && k.driftT < DRIFT_PLAN.hold && (hungry ? chain : (bend && !exit))
            // #5758: never dump a small charge while chaining — hold the runt
            // drift across the straight to the next corner (the charge only
            // grows, it never resets). A drift with zero steering dies in the
            // 9-tick grace, so the bridge taps the steer the #517 way — the
            // zigzag a player uses to keep a drift alive down a straight. The
            // phase rides driftT so the field doesn't wiggle in unison.
            if (!inp.drift && chaining && onRoad && k.driftT < DRIFT_PLAN.hold && k.charge < TIERS[0].t) {
                inp.drift = true
                if (!inp.l && !inp.r) {
                    const tap = (k.driftT >> 2) & 1
                    inp.l = tap === 1
                    inp.r = tap === 0
                }
            }
        }`, '        inp.drift = k.v > 5 && bend')
        check('#1687 corner-luck mutant applied (replace-string matches sim.js)', cornerLuckMut !== simSrcC)
        try {
            plant(simPath, cornerLuckMut)
            await diedC('the field is back to corner-luck (pre-#1687 hold-everything rule)', async () => {
                const m = await loadSim()
                for (const cc of COURSES) {
                    selectCourse(cc.id); selectCourse(cc.id)
                    let pts = 0, vio = 0
                    for (const seed of [0, 7, 9, 42]) {
                        const g = m.makeGame(seed)
                        let n = 0
                        while (!g.end && n < 60 * 300) {
                            m.step(g, m.decide(g))
                            for (const ev of g.events.splice(0)) if (ev.e === 'boost' && ev.who !== m.PLAYER.name) { pts += ev.tier + 1; if (ev.tier === 1) vio++ }
                            n++
                        }
                    }
                    check(`${cc.id}: tier-point floor holds against the corner-luck mutant (#1687)`, pts >= CHAIN_PTS_MIN[cc.id], `pts ${pts}`)
                    check(`${cc.id}: violet floor holds against the corner-luck mutant (#1687)`, vio >= CHAIN_VIO_MIN[cc.id], `violets ${vio}`)
                }
            })
        } finally { pull(simPath) }
    }

    // #1690 mutant one: links OFF — a mid-boost re-seat pays plain base turbo
    // again (no chain event, no extension, no cap lift). The scripted rail
    // must go red: no link fires and the boost never outlives base blue.
    {
        const { fileURLToPath } = await import('node:url')
        const simPathL = fileURLToPath(SIM)
        const simSrcL = readFileSync(SIM, 'utf8')
        const diedL = async (label, run) => {
            const before = R.fail
            await run()
            if (R.fail > before) console.log(`  MUTANT DIED — ${label}: the #1690 LINK gates are load-bearing`)
            else console.log(`  MUTANT SURVIVED — ${label}: the #1690 LINK gates are BLIND`)
        }
        const linksOffMut = simSrcL.replace(`                    if (k.boostT > 0) {
                        // #1690: re-seat while a boost is live — LINK. The chain
                        // extends the boost by ext*base per link and keeps the
                        // higher tier as its cap.
                        k.link = Math.min(k.link + 1, LINK.max)
                        k.boostT = Math.max(base, k.boostT) + Math.round(base * LINK.ext * k.link)
                        k.boostTier = Math.max(k.boostTier, t)
                        g.events.push({ e: 'link', who: k.name, tier: t, n: k.link })
                    } else {
                        k.boostT = base; k.boostTier = t
                    }`, '                    k.boostT = base; k.boostTier = t')
        check('#1690 links-off mutant applied (replace-string matches sim.js)', linksOffMut !== simSrcL)
        try {
            plant(simPathL, linksOffMut)
            await diedL('links OFF — re-seats pay plain base turbo again', async () => {
                const m = await loadSim()
                selectCourse('corkscomb'); selectCourse('corkscomb')
                const g = m.makeGame(5)
                g.phase = 'race'
                const P = g.karts[0]
                P.v = 6; P.lapStart = -999
                const T = Tmod.TRACK
                let bi = 0; let bbest = 0; let bcur = 0; let bstart = 0
                for (let i = 0; i < T.N; i++) {
                    const k = Math.abs(T.pts[i].k)
                    if (k > 1 / 3300 && k < 1 / 700) { if (bcur === 0) bstart = i; bcur++ } else { if (bcur > bbest) { bbest = bcur; bi = bstart } bcur = 0 }
                }
                if (bcur > bbest) { bbest = bcur; bi = bstart }
                const pinIdx = (bi + Math.floor(bbest / 2)) % T.N
                const p = T.pts[pinIdx]
                const pin = () => { P.x = p.x; P.y = p.y; P.a = p.a; P.idx = pinIdx; P.hint = pinIdx }
                const run = (n, drift) => { for (let i = 0; i < n; i++) { pin(); m.step(g, { u: true, r: true, drift }) } }
                run(56, true); run(3, false); run(40, true); run(2, false)
                check('corkscomb: the rail still banks a LINK x1 extended past base (#1690 mutant probe)',
                    g.events.some((ev) => ev.e === 'link' && ev.who === 'COMET') && P.boostT > Math.round(m.TIERS[0].dur * 1.45) && P.link === 1,
                    `boostT ${P.boostT} link ${P.link}`)
            })
        } finally { pull(simPathL) }

        // #1690/#5758/#5789 mutant: full regression — chaining OFF, the target
        // back on static skill, and the #5789 exit release reverted. The
        // never-dump bridge, the corner-reactive raise and the exit discipline
        // all die; the gulch AND drylake violet floors must fall short.
        const cornerBlindMut = simSrcL.replace(`            const chaining = k.boostT > 0 && skill >= DRIFT_PLAN.chainSkill
            const tIdx = chaining
                ? Math.min(DRIFT_PLAN.targetIdx(skill, kmax), DRIFT_PLAN.chainTarget)
                : DRIFT_PLAN.targetIdx(skill, kmax)
            // #5769 item 3: the ambition is a CHARGE target with the raise's
            // gradient inside it (sweeper half-climb, hairpin full climb),
            // capped by tIdx exactly as the flat TIERS[tIdx].t comparison was.
            const hungry = k.charge < DRIFT_PLAN.chargeTarget(skill, kmax, tIdx)`,
            `            const chaining = false
            const hungry = k.charge < DRIFT_PLAN.target(skill)`)
            .replace(`            const exit = T.aheadK(k.idx, DRIFT_PLAN.exitWin) <= DRIFT_PLAN.kBend
            inp.drift = onRoad && k.driftT < DRIFT_PLAN.hold && (hungry ? chain : (bend && !exit))`,
            `            inp.drift = onRoad && k.driftT < DRIFT_PLAN.hold && (hungry ? chain : bend)`)
        check('#1690/#5758/#5789 corner-blind mutant applied (replace-strings match sim.js)', cornerBlindMut !== simSrcL)
        try {
            plant(simPathL, cornerBlindMut)
            await diedL('chaining off + static target + no exit release (full regression)', async () => {
                const m = await loadSim()
                for (const cc of COURSES) {
                    if (!CORNER_VIO_MIN[cc.id]) continue
                    selectCourse(cc.id); selectCourse(cc.id)
                    let vio = 0
                    for (const seed of [0, 7, 9, 42]) {
                        const g = m.makeGame(seed)
                        let n = 0
                        while (!g.end && n < 60 * 300) {
                            m.step(g, m.decide(g))
                            for (const ev of g.events.splice(0)) if (ev.e === 'boost' && ev.who !== m.PLAYER.name && ev.tier === 1) vio++
                            n++
                        }
                    }
                    check(`${cc.id}: corner-reactive violet floor ${CORNER_VIO_MIN[cc.id]} against the full-regression mutant (#1690/#5758/#5789)`,
                        vio >= CORNER_VIO_MIN[cc.id], `violets ${vio}`)
                }
            })
        } finally { pull(simPathL) }
    }

    // #5758 mutant: chainSkill above every rival — nobody hunts the LINK
    // chain, the never-dump bridge never fires, and the bridge rail must go
    // red: the runt charge dumps on the straight and the chain breaks.
    {
        const { fileURLToPath } = await import('node:url')
        const simPathK = fileURLToPath(SIM)
        const simSrcK = readFileSync(SIM, 'utf8')
        const diedK = async (label, run) => {
            const before = R.fail
            await run()
            if (R.fail > before) console.log(`  MUTANT DIED — ${label}: the #5758 chain-ambition gates are load-bearing`)
            else console.log(`  MUTANT SURVIVED — ${label}: the #5758 chain-ambition gates are BLIND`)
        }
        const chainSkillMut = simSrcK.replace('    chainSkill: 0.84,', '    chainSkill: 99,')
        check('#5758 chainSkill mutant applied (replace-string matches sim.js)', chainSkillMut !== simSrcK)
        try {
            plant(simPathK, chainSkillMut)
            await diedK('chainSkill above the whole field (nobody hunts the chain)', async () => {
                for (const cc of COURSES) {
                    selectCourse(cc.id); selectCourse(cc.id)
                    const m = await loadSim()
                    const rail = railBridge(m, Tmod.TRACK)
                    // Affirmative form, same as the base rail law: the check
                    // asserts the law HOLDS, so under the mutant (nobody chains,
                    // the bridge never fires, the runt dumps) it must FAIL and
                    // grow R.fail — a negated assertion would pass under the
                    // mutant and diedK would read the survivor as blind.
                    check(`${cc.id}: chainSkill-99 kills the hunt — the rail law must go red (#5758)`,
                        rail.link === 1 && !rail.dumped && rail.driftT >= 50 && rail.charge < m.TIERS[0].t && rail.boostT > 0,
                        `link ${rail.link} driftT ${rail.driftT} charge ${rail.charge.toFixed(1)} boostT ${rail.boostT} dumped ${rail.dumped}`)
                }
            })
        } finally { pull(simPathK) }
    }

    // #534 mutant: collapse the chevrons onto the centre — no thumb target, no
    // flanking, and the centre is no longer the clear start zone. The selector
    // gate must go red. Re-imports the mutated file via a bust query.
    {
        const selSrc = readFileSync(SELJS, 'utf8')
        const died = async (label, run) => {
            const before = R.fail
            await run()
            if (R.fail > before) console.log(`  MUTANT DIED — ${label}: the #534 selector gate is load-bearing`)
            else console.log(`  MUTANT SURVIVED — ${label}: the #534 selector gate is BLIND`)
        }
        // #1679: this block was dead code since the guard crash — and its three
        // replace-strings no longer matched selector.js (the #794 opts overload
        // rewrote those lines), so the plant was vacuous and the gate reported
        // a false BLIND. Re-anchored to the default branches, plus an explicit
        // applied-guard: drifted replace-strings now fail loudly instead.
        const selMut = selSrc
            .replace('const off = opts.off !== undefined ? Math.round(opts.off) : Math.round(88 * hs)', 'const off = opts.off !== undefined ? Math.round(opts.off) : 0')
            .replace('const hw = opts.hw !== undefined ? Math.max(1, Math.round(opts.hw)) : Math.max(1, Math.round(32 * hs))', 'const hw = opts.hw !== undefined ? Math.max(1, Math.round(opts.hw)) : Math.max(1, Math.round(6 * hs))')
            .replace('const hh = opts.hh !== undefined ? Math.max(1, Math.round(opts.hh)) : Math.max(1, Math.round(20 * hs))', 'const hh = opts.hh !== undefined ? Math.max(1, Math.round(opts.hh)) : Math.max(1, Math.round(6 * hs))')
        check('#534 selector mutant applied (replace-strings match selector.js)', selMut !== selSrc)
        try {
            plant(SELJS, selMut)
            await died('the chevrons shrink onto the centre (no thumb target, no start zone)', async () => selectorGate(await loadSelector(Date.now())))
        } finally { pull(SELJS) }
    }

    // #1737 mutants: devalue the win, freeze the leg counter, and drop the
    // standings sort. Each must redden the smoke (full order + points + done).
    {
        const cupSrc = readFileSync(CUPJS, 'utf8')
        const diedCup = async (label, run) => {
            const before = R.fail
            await run()
            if (R.fail > before) console.log(`  MUTANT DIED — ${label}: the #1737 cup gates are load-bearing`)
            else console.log(`  MUTANT SURVIVED — ${label}: the #1737 cup gates are BLIND`)
        }
        const cupVariants = [
            ['the win is worth 6 not 10 (table devalued)', 'points: [10, 8,', 'points: [6, 8,'],
            ['the leg counter never advances (cup never closes)', 'cup.raceIdx += 1', 'cup.raceIdx += 0'],
            ['standings keep insertion order (the whole sort dies)', 'rows.sort((a, b) => b.pts - a.pts || b.wins - a.wins || a.best - b.best || (a.name < b.name ? -1 : 1))', 'rows.sort(() => 0)'],
        ]
        check('#1737 cup mutants apply (replace-strings match cup.js)',
            cupVariants.every(([, f]) => cupSrc.includes(f)))
        for (let mi = 0; mi < cupVariants.length; mi++) {
            const [label, from, to] = cupVariants[mi]
            try {
                plant(CUPJS, cupSrc.replace(from, to))
                await diedCup(label, async () => {
                    // ms timestamps can collide inside one tick — make the bust unique per mutant
                    const C = await loadCup(`${Date.now()}m${mi}`)
                    const b = (names) => names.map((name, i) => ({ name, place: i + 1 }))
                    const gp = C.makeCup()
                    C.tally(gp, b(['COMET', 'BLAZE', 'DUSTY', 'NOVA', 'REX', 'ZEPPA', 'GRIZZ']), 'GULCH')
                    C.tally(gp, b(['BLAZE', 'COMET', 'NOVA', 'DUSTY', 'REX', 'ZEPPA', 'GRIZZ']), 'SANDBANK')
                    C.tally(gp, b(['COMET', 'NOVA', 'BLAZE', 'DUSTY', 'REX', 'ZEPPA', 'GRIZZ']), 'CORKSCOMB')
                    const order = C.standings(gp).map((r) => r.name).join(' ')
                    const ok = gp.pts.COMET === 28 && gp.pts.BLAZE === 24 && C.cupDone(gp) && gp.raceIdx === 3
                        && order === 'COMET BLAZE NOVA DUSTY REX ZEPPA GRIZZ'
                    check(`cup smoke: 28/24 top, closed, full standings order (#1737 mutate: ${label})`, ok, `pts ${gp.pts.COMET}/${gp.pts.BLAZE} idx ${gp.raceIdx} order ${order}`)
                })
            } finally { pull(CUPJS) }
        }
    }

    // #1696 mutants: kill the carve call, restore additive churn, delete the
    // asphalt guard, delete the crater-at-bump, and hand the renderer a shared
    // (non-healing) bake. Each must blind a SAND gate.
    {
        const { fileURLToPath } = await import('node:url')
        const simPath1696 = fileURLToPath(SIM)
        const simSrc1696 = readFileSync(SIM, 'utf8')
        const idxSrc1696 = readFileSync(IDXJS, 'utf8')
        const diedSD = async (label, run) => {
            const before = R.fail
            await run()
            if (R.fail > before) console.log(`  MUTANT DIED — ${label}: the #1696 SAND gates are load-bearing`)
            else console.log(`  MUTANT SURVIVED — ${label}: the #1696 SAND gates are BLIND`)
        }
        const sandProbe = async () => {
            const mm = await loadSim()
            selectCourse('sandbank')
            const TS = Tmod.TRACK
            let si = 0; let run = 0; let bst = 0
            for (let i = 0; i < TS.N; i++) { run = Math.abs(TS.pts[i].k) < 2e-4 ? run + 1 : 0; if (run > bst) { bst = run; si = i } }
            const entry = TS.pts[(si - 6 + TS.N) % TS.N]
            const g = mm.makeGame(3)
            g.phase = 'race'; g.count = 0
            const P = g.karts[0]
            const ca = Math.cos(entry.a); const sa = Math.sin(entry.a)
            P.x = entry.x - sa * 113; P.y = entry.y + ca * 113; P.a = entry.a; P.idx = entry.i; P.hint = entry.i; P.v = 1.15
            for (let i = 0; i < 24; i++) mm.step(g, { u: true })
            // crawl speed: the path revisits cells, so churn-vs-max is visible
            return { g, mm }
        }
        try {
            plant(simPath1696, simSrc1696.replace('else carveWheels(g, k, k.driftT > 0)', 'else void (k.driftT > 0)'))
            await diedSD('the carve call is dead (the sand forgets every tyre pass)', async () => {
                const { g } = await sandProbe()
                check('#1696 carve-dead: the straddle should still cut ruts — it cuts nothing', g.marks.size > 8, `${g.marks.size} cells`)
            })
        } finally { pull(simPath1696) }
        try {
            plant(simPath1696, simSrc1696.replace('const best = d > 0 ? Math.max(prev ?? 0, d) : Math.min(prev ?? 0, d)', 'const best = (prev ?? 0) + d'))
            await diedSD('depth churns additively (a slow roll digs itself to the moon)', async () => {
                const { g, mm } = await sandProbe()
                let deep = 0
                for (const v of g.marks.values()) if (v > mm.SAND.roll || v < mm.SAND.lip) deep++
                check('#1696 churn probe: the depth law holds on a revisited track (max, not add)', deep === 0, `${deep} law-breaking cells`)
            })
        } finally { pull(simPath1696) }
        try {
            plant(simPath1696, simSrc1696.replace("if (surfaceAt(wx0, wy0, -1).surf === 'road') return", ''))
            await diedSD('the asphalt guard is gone (lips pile onto the painted road)', async () => {
                const { g } = await sandProbe()
                const TEXn = Tmod.TEX; const TEXSn = Tmod.TEX_S
                let rc = 0
                for (const k of g.marks.keys()) {
                    const tx = k % TEXn; const ty = (k - tx) / TEXn
                    if (Tmod.surfaceAt((tx + 0.5) / TEXSn, (ty + 0.5) / TEXSn, -1).surf === 'road') rc++
                }
                check('#1696 guard probe: the asphalt law still holds here (no road churn)', rc === 0, `${rc} road cells churned`)
            })
        } finally { pull(simPath1696) }
        try {
            plant(simPath1696, simSrc1696.replace('k.bumpCd = CFG.bumpCd\n                craterAt(g, k)', 'k.bumpCd = CFG.bumpCd'))
            await diedSD('the cliff bump leaves no scar (crater deleted)', async () => {
                const mm = await loadSim()
                selectCourse('sandbank')
                const TS = Tmod.TRACK
                let si = 0; let run = 0; let bst = 0
                for (let i = 0; i < TS.N; i++) { run = Math.abs(TS.pts[i].k) < 2e-4 ? run + 1 : 0; if (run > bst) { bst = run; si = i } }
                const entry = TS.pts[(si - 6 + TS.N) % TS.N]
                const g = mm.makeGame(9)
                g.phase = 'race'; g.count = 0
                const P = g.karts[0]
                const ca = Math.cos(entry.a); const sa = Math.sin(entry.a)
                P.x = entry.x - sa * 121; P.y = entry.y + ca * 121; P.a = entry.a; P.idx = entry.i; P.hint = entry.i; P.v = 7
                let bumped = false
                for (let i = 0; i < 90; i++) { mm.step(g, { u: true, steer: 0.32 }); if (g.events.some((ev) => ev.e === 'bump' && ev.who === mm.PLAYER.name)) bumped = true }
                const cores = [...g.marks.values()].filter((v) => v >= mm.SAND.crater).length
                check('#1696 crater probe: a bumped kart stamps a core (deepest mark)', bumped && cores > 0, `bumped ${bumped}, cores ${cores}`)
            })
        } finally { pull(simPath1696) }
        try {
            plant(IDXJS, idxSrc1696.replace('gnd = new Uint32Array(gnd0)', 'gnd = gnd0'))
            await diedSD('the renderer paints into the shared cache (fresh races can never heal)', async () => {
                const src = readFileSync(IDXJS, 'utf8')
                check('#1696 heal-dead: the pristine clone line is gone from index.jsx', /gnd = new Uint32Array\(gnd0\)/.test(src), 'missing')
            })
        } finally { pull(IDXJS) }
        // #1718: delete the chip stamp, and disarm the speed law — both must
        // blind a chip gate (the strata stay pristine, and even scuffs chip).
        try {
            plant(simPath1696, simSrc1696.replace('chipAt(g, k, Math.cos(p.a + Math.PI / 2) * side, Math.sin(p.a + Math.PI / 2) * side)\n                k.v *= CFG.bumpV', 'k.v *= CFG.bumpV'))
            await diedSD('the rock never chips (chipAt deleted)', async () => {
                const mm = await loadSim()
                selectCourse('sandbank')
                const TS = Tmod.TRACK
                let si = 0; let run = 0; let bst = 0
                for (let i = 0; i < TS.N; i++) { run = Math.abs(TS.pts[i].k) < 2e-4 ? run + 1 : 0; if (run > bst) { bst = run; si = i } }
                const entry = TS.pts[(si - 6 + TS.N) % TS.N]
                const g = mm.makeGame(9)
                g.phase = 'race'; g.count = 0
                const P = g.karts[0]
                const ca = Math.cos(entry.a); const sa = Math.sin(entry.a)
                P.x = entry.x - sa * 178; P.y = entry.y + ca * 178; P.a = entry.a; P.idx = entry.i; P.hint = entry.i; P.v = 7
                for (let i = 0; i < 90; i++) mm.step(g, { u: true, steer: 0.32 })
                const chips = [...g.marks.values()].filter((v) => v >= mm.SAND.crack).length
                check('#1718 chip-dead probe: a fast bump still scars the rock', chips > 0, `decal cells ${chips}`)
            })
        } finally { pull(simPath1696) }
        try {
            plant(simPath1696, simSrc1696.replace('if (k.wpress !== 1 || k.v < SAND.chipV) return', 'if (!Number.isFinite(k.wpress + k.v)) return'))
            await diedSD('the chip law is disarmed (a crawling grind scars the rock)', async () => {
                const mm = await loadSim()
                selectCourse('sandbank')
                const TS = Tmod.TRACK
                let si = 0; let run = 0; let bst = 0
                for (let i = 0; i < TS.N; i++) { run = Math.abs(TS.pts[i].k) < 2e-4 ? run + 1 : 0; if (run > bst) { bst = run; si = i } }
                const entry = TS.pts[(si - 6 + TS.N) % TS.N]
                const g = mm.makeGame(9)
                g.phase = 'race'; g.count = 0
                const P = g.karts[0]
                const ca = Math.cos(entry.a); const sa = Math.sin(entry.a)
                P.x = entry.x - sa * 195; P.y = entry.y + ca * 195; P.a = entry.a; P.idx = entry.i; P.hint = entry.i; P.v = 2.2
                for (let i = 0; i < 90; i++) mm.step(g, { u: true, steer: 0.32 })
                const deep = [...g.marks.values()].filter((v) => v >= mm.SAND.crack).length
                check('#1718 chipV probe: a slow scuff leaves the strata pristine', deep === 0, `decal cells on a slow scuff: ${deep}`)
            })
        } finally { pull(simPath1696) }
        // #1718 item 4 mutants: (1) flatten the speckle back to a sticker — the
        // density/two-tone law must die; (2) delete the renderer fold — the
        // wiring gate must die.
        const trackPath1718 = fileURLToPath(new URL(TRACKMOD, import.meta.url))
        const trackSrc1718 = readFileSync(trackPath1718, 'utf8')
        try {
            plant(trackPath1718, trackSrc1718.replace('=== 0) ? 1.8 : 0.6', '=== 0) ? 1 : 1'))
            await diedSD('the tread speckle is flattened back to a sticker', async () => {
                const Tn = await import(TRACKMOD + '?c=' + Math.random())
                const t = Tn.rutTexel
                let dark = 0; let n = 0; let sum = 0
                for (let ty = 0; ty < 7; ty++) {
                    for (let tx = 0; tx < 9; tx++) { n++; const k = t(tx, ty, 2); sum += k; if (k > 1) dark++ }
                }
                check('#1718 tread-flat probe: a depth>=2 rut keeps its speckle',
                    dark > 0 && dark * 3 === n && Math.abs(sum / n - 1) < 1e-12, `dark ${dark}/${n}, mean ${(sum / n).toFixed(3)}`)
            })
        } finally { pull(trackPath1718) }
        try {
            plant(IDXJS, idxSrc1696.replace('const f = 1 - 0.11 * d * rutTexel(tx0, (key - tx0) / TEX, d)', 'const f = 1 - 0.11 * d'))
            await diedSD('applyDeform is back to the flat tint (the tread wiring is gone)', async () => {
                const src = readFileSync(IDXJS, 'utf8')
                // pinned to the 0.11 sand-fold literal: #5776 added a second
                // rutTexel fold (RUBBER.k) on the same texel queue, so the bare
                // rutTexel(...) pattern would match the rubber line and let this
                // mutant live.
                check('#1718 tread-dead: applyDeform still folds the tread law into the tint',
                    /const f = 1 - 0\.11 \* d \* rutTexel\(tx0, \(key - tx0\) \/ TEX, d\)/.test(src),
                    'flat tint restored')
            })
        } finally { pull(IDXJS) }
    }

    // #5776 rubber mutants: (1) the carve call is dead — a held drift lays
    // nothing on the road; (2) the road guard is inverted — rubber lands off
    // the asphalt instead of on it. Each must die against a tier-law probe.
    {
        const simPathRB = fileURLToPath(SIM)
        const simSrcRB = readFileSync(SIM, 'utf8')
        const diedRB = async (label, run) => {
            const before = R.fail
            await run()
            if (R.fail > before) console.log(`  MUTANT DIED — ${label}: the #5776 RUBBER gates are load-bearing`)
            else console.log(`  MUTANT SURVIVED — ${label}: the #5776 RUBBER gates are BLIND`)
        }
        // the shared probe rig: the same corner-entry violet drift the gates use
        const violetDrift = (mm) => {
            selectCourse('sandbank')
            const TS = Tmod.TRACK
            let ci = 0; let ck = 0
            for (let i = 0; i < TS.N; i++) { if (Math.abs(TS.pts[i].k) > ck) { ck = Math.abs(TS.pts[i].k); ci = i } }
            const corner = TS.pts[(ci - 10 + TS.N) % TS.N]
            const g = mm.makeGame(5)
            g.phase = 'race'; g.count = 0; g.karts = [g.karts[0]]
            const P = g.karts[0]
            P.x = corner.x; P.y = corner.y; P.a = corner.a; P.idx = corner.i; P.hint = corner.i; P.v = 7
            for (let i = 0; i < 120; i++) { P.charge = 110; mm.step(g, mm.decide(g)) }
            return g
        }
        try {
            plant(simPathRB, simSrcRB.replace('else if (k.driftT > 0) carveRubber(g, k)', 'else if (k.driftT > 0) void (k.driftT > 0)'))
            await diedRB('the held drift lays no rubber (carveRubber deleted)', async () => {
                const mm = await loadSim()
                const g = violetDrift(mm)
                check('#5776 carve-dead probe: a violet drift still lays rubber', g.rubber.size > 30, `size ${g.rubber.size}`)
            })
        } finally { pull(simPathRB) }
        try {
            plant(simPathRB, simSrcRB.replace("if (surfaceAt(wx0, wy0, -1).surf !== 'road') return", "if (surfaceAt(wx0, wy0, -1).surf === 'road') return"))
            await diedRB('the road guard is inverted (rubber lands off the asphalt)', async () => {
                const mm = await loadSim()
                const g = violetDrift(mm)
                const TEXn = Tmod.TEX; const TEXSn = Tmod.TEX_S
                let onRoad = 0
                for (const key of g.rubber.keys()) {
                    const tx = key % TEXn; const ty = (key - tx) / TEXn
                    if (Tmod.surfaceAt((tx + 0.5) / TEXSn, (ty + 0.5) / TEXSn, -1).surf === 'road') onRoad++
                }
                check('#5776 guard-inverted probe: rubber still lives on the road', onRoad > 30, `on-road ${onRoad} of ${g.rubber.size}`)
            })
        } finally { pull(simPathRB) }
    }

    // break the checkpoint gate in sim.js and demand the shortcut probe above
    // goes red. Restore runs whatever happens.
    const path = SIM
    const src = readFileSync(path, 'utf8')
    const shortcut = async () => {
        const m = await loadSim()
        selectCourse('sandbank')
        const TS = Tmod.TRACK
        const g = m.makeGame(3)
        g.phase = 'race'
        const P = g.karts[0]
        const p = TS.pts[TS.N - 8]
        P.x = p.x; P.y = p.y; P.a = p.a; P.idx = TS.N - 8; P.hint = TS.N - 8; P.v = 8; P.cp = 0; P.lap = 0
        for (let i = 0; i < 90; i++) m.step(g, { u: true })
        return P.lap
    }
    try {
        plant(path, src.replace('if (crossed && k.cp === (1 << CHECKPOINTS.length) - 1) {', 'if (crossed) {'))
        const lap = await shortcut()
        if (lap > 0) {
            console.log('  MUTANT DIED — with the gate removed the infield cut banks a lap (lap=%d): the gate is load-bearing and this file went RED on it, by design', lap)
            R.fail++
        } else {
            console.log('  MUTANT SURVIVED — removing the gate changed nothing: cometcheck is BLIND')
        }
    } finally {
        pull(path)
    }

    // #518 mutant: kill the slope term and the downhill/uphill proof above
    // must go blind (same speed both ways) — the gravity gate is load-bearing.
    const slopeProbe = async () => {
        const mm = await import('../src/games/CometDrift/sim.js' + '?m=' + Math.random())
        selectCourse('corkscomb')
        const TS = Tmod.TRACK
        const up = TS.pts.find((p) => p.grade >= 0.045)
        const dn = TS.pts.find((p) => p.grade <= -0.045)
        const runAt = (p) => {
            const gg = mm.makeGame(2)
            gg.phase = 'race'
            const Q = gg.karts[0]
            Q.v = 5; Q.lapStart = -999
            for (let i = 0; i < 40; i++) {
                Q.x = p.x; Q.y = p.y; Q.a = p.a; Q.idx = p.i; Q.hint = p.i
                mm.step(gg, { u: true })
            }
            return Q.v
        }
        return runAt(dn) - runAt(up)
    }
    try {
        plant(path, src.replace('slopeK: 0.42,', 'slopeK: 0,'))
        const gap = await slopeProbe()
        if (gap < 0.6) {
            console.log(`  MUTANT DIED — with slopeK=0 downhill and uphill match again (gap ${gap.toFixed(2)}): the #518 gravity gate is load-bearing`)
            R.fail++
        } else {
            console.log('  MUTANT SURVIVED — removing slopeK changed nothing: the gravity gate is BLIND')
        }
    } finally {
        pull(path)
    }

    // #426 mutant: silence the tier announcements and the announce gate dies.
    try {
        plant(path, src.replace("if (tierNow > prevTier) g.events.push({ e: 'tier', who: k.name, tier: tierNow })", ''))
        const announceProbe = async () => {
            const mm = await loadSim()
            selectCourse('sandbank')
            const gg = mm.makeGame(3)
            let tiers = 0; let n = 0
            while (!gg.end && n < 60 * 300) {
                mm.step(gg, mm.decide(gg)); n++
                tiers += gg.events.splice(0).filter((ev) => ev.e === 'tier').length
            }
            return tiers
        }
        const got = await announceProbe()
        if (got === 0) {
            console.log('  MUTANT DIED — with the tier push removed no crossing is announced (0 events): the #426 announce gate is load-bearing')
            R.fail++
        } else {
            console.log(`  MUTANT SURVIVED — ${got} tier events without the push: the announce gate is BLIND`)
        }
    } finally {
        pull(path)
    }

    // #478 mutant: restore the time-based accrual and the straight gate must die.
    try {
        // #5758 drive-by: the FROM string went stale when the LINK PR grew the
        // accrual term (bendW + linkCarry) — the replace was a silent no-op,
        // the plant vacuous, and the gate reported a false BLIND on every run
        // since (A/B probe: main and branch both bank 17.3 on the straight).
        // Re-anchored to the live line + applied-guard, same pattern as #534.
        const straitMut = src.replace('k.charge = k.charge < 0 ? bendW + (k.boostT > 0 ? k.linkCarry : 0) : k.charge + bendW', 'k.charge = Math.max(k.charge, k.driftT)')
        check('#478 mutant applied (replace-string matches sim.js)', straitMut !== src)
        plant(path, straitMut)
        const straightProbe = async () => {
            const mm = await loadSim()
            selectCourse('gulch')
            const TT = Tmod.TRACK
            let bi = 0; let blen = 0; let bcur = 0; let bstart = 0
            for (let i = 0; i < TT.N * 2; i++) {
                if (Math.abs(TT.pts[i % TT.N].k) <= 2e-4) { if (bcur === 0) bstart = i; bcur++; if (bcur > blen) { blen = bcur; bi = bstart } } else bcur = 0
            }
            const p = TT.pts[(bi + 2) % TT.N]
            const gg = mm.makeGame(7)
            gg.phase = 'race'
            const P = gg.karts[0]
            P.v = 8.2; P.lapStart = -999
            P.x = p.x; P.y = p.y; P.a = p.a; P.idx = (bi + 2) % TT.N; P.hint = P.idx
            let maxC = -1; let ticks = 0
            for (let i = 0; i < 400 && !P.finished; i++) {
                if (((P.idx - bi) + TT.N) % TT.N >= blen) break
                const q = TT.pts[P.idx]
                const lat = (P.x - q.x) * -Math.sin(q.a) + (P.y - q.y) * Math.cos(q.a)
                const s = lat > 8 ? 'l' : lat < -8 ? 'r' : ((i % 24) < 12 ? 'r' : 'l')
                mm.step(gg, { u: true, drift: true, [s]: true })
                ticks++
                maxC = Math.max(maxC, P.charge)
            }
            return { maxC, ticks, cap: Math.min(45, ticks * 0.5) }
        }
        const pr = await straightProbe()
        if (pr.maxC >= pr.cap) {
            console.log(`  MUTANT DIED — time-based accrual farms ${pr.maxC.toFixed(1)} charge in ${pr.ticks} straight ticks (cap ${pr.cap.toFixed(1)}): the #478 straight gate is load-bearing`)
            R.fail++
        } else {
            console.log(`  MUTANT SURVIVED — old accrual banked only ${pr.maxC.toFixed(1)} on the straight: the #478 gate is BLIND`)
        }
    } finally {
        pull(path)
    }

    // #426 mutant: brake lights never light and the brake-read gate must go blind.
    try {
        plant(path, src.replace('k.braking = brk > 0 ? 1 : 0', 'k.braking = 0'))
        const brakeProbe = async () => {
            const mm = await loadSim()
            selectCourse('gulch')
            const gg = mm.makeGame(3)
            let b = 0; let n = 0
            while (!gg.end && n < 60 * 300) {
                mm.step(gg, mm.decide(gg)); n++
                for (const k of gg.karts) b += k.braking
            }
            return b
        }
        const lit = await brakeProbe()
        if (lit === 0) {
            console.log('  MUTANT DIED — with braking pinned off no brake light ever lights: the #426 brake-read gate is load-bearing')
            R.fail++
        } else {
            console.log(`  MUTANT SURVIVED — ${lit} braking ticks with the term pinned off: the brake-read gate is BLIND`)
        }
    } finally {
        pull(path)
    }

    // #440 mutants: the drift-authority gate is load-bearing. Re-plant each
    // regression into sim.js and demand the straight/spin probe goes red.
    const headingMut = async (mode, ticks) => {
        const wrap = (a) => { while (a > Math.PI) a -= Math.PI * 2; while (a < -Math.PI) a += Math.PI * 2; return a }
        const mm = await loadSim()
        selectCourse('gulch'); selectCourse('gulch')
        const TT = Tmod.TRACK
        const flat = mode === 'sweeper'
            ? (p) => Math.abs(p.k) > 1 / 3300 && Math.abs(p.k) < 1 / 700
            : (p) => Math.abs(p.k) < 1 / 5000
        let best = 0; let bi = 0; let cur = 0; let st = 0
        for (let i = 0; i < TT.N; i++) { if (flat(TT.pts[i])) { if (cur === 0) st = i; cur++ } else { if (cur > best) { best = cur; bi = st } cur = 0 } }
        if (cur > best) { best = cur; bi = st }
        const idx = bi + Math.floor(best / 2); const p = TT.pts[idx]
        const gg = mm.makeGame(11); gg.phase = 'race'
        const Q = gg.karts[0]; Q.lapStart = -999; Q.a = p.a
        let mo = 0; let early = 0; let late = 0; const prev = { a: p.a }
        for (let i = 0; i < ticks; i++) {
            Q.x = p.x; Q.y = p.y; Q.idx = idx; Q.hint = idx; Q.v = 6.5
            Q.offroad = false; Q.wpress = 0; Q.bumpCd = 0
            mm.step(gg, { u: true, r: true, drift: true })
            mo = Math.max(mo, Math.abs(wrap(Q.a - p.a)))
            const d = Math.abs(wrap(Q.a - prev.a)); prev.a = Q.a
            if (i < 33) early += d; else if (i >= ticks - 33) late += d
        }
        return { maxoff: mo * 180 / Math.PI, early: early * 180 / Math.PI, late: late * 180 / Math.PI }
    }
    // cap removed → the straight spin returns
    try {
        plant(path, src.replace('driftYawCap: 0.03,', 'driftYawCap: 100,'))
        const q = (await headingMut('straight', 33)).maxoff
        if (q >= 90) { console.log(`  MUTANT DIED — with the yaw cap removed a straight held drift spins again (Δ${q.toFixed(0)}°): the #440 cap gate is load-bearing`); R.fail++ }
        else console.log(`  MUTANT SURVIVED — cap removal still carves ${q.toFixed(0)}°: the cap gate is BLIND`)
    } finally { pull(path) }
    // decay removed → a held drift stops straightening (late yaw = early yaw)
    try {
        plant(path, src.replace('driftDecayT: 90,', 'driftDecayT: 1e9,'))
        const s = await headingMut('straight', 165)
        if (s.late >= s.early * 0.6) { console.log(`  MUTANT DIED — without authority decay a held drift never straightens (early ${s.early.toFixed(0)}° late ${s.late.toFixed(0)}°): the #440 decay gate is load-bearing`); R.fail++ }
        else console.log(`  MUTANT SURVIVED — decay removal still straightens (early ${s.early.toFixed(0)}° late ${s.late.toFixed(0)}°): the decay gate is BLIND`)
    } finally { pull(path) }
    // cap tightened to zero → the drift can no longer carve at all
    try {
        plant(path, src.replace('driftYawCap: 0.03,', 'driftYawCap: 0.0005,'))
        const cv = (await headingMut('straight', 33)).maxoff
        if (cv < 10) { console.log(`  MUTANT DIED — an over-tight cap neuters the drift (Δ${cv.toFixed(0)}° carve): the #440 carve floor is load-bearing`); R.fail++ }
        else console.log(`  MUTANT SURVIVED — over-tight cap still carves Δ${cv.toFixed(0)}°: the carve floor is BLIND`)
    } finally { pull(path) }

    // #440 own-font mutants: re-plant a system-fallback draw / a broken glyph
    // and the gate above MUST go red. R.fail delta > 0 means the mutant died.
    const idxSrc = readFileSync(IDXJS, 'utf8')
    const fontSrc = readFileSync(FONTJS, 'utf8')
    const died = async (label, run) => {
        const before = R.fail
        await run()
        if (R.fail > before) console.log(`  MUTANT DIED — ${label}: the #440 own-font gate is load-bearing`)
        else console.log(`  MUTANT SURVIVED — ${label}: the own-font gate is BLIND`)
    }
    try {
        plant(IDXJS, idxSrc.replace(`drawText(ctx, 'POS', Math.round(5 * hs), Math.round(11 * hs), '#b08460', dsz(8))`, `ctx.font = 'bold 8px monospace'; ctx.fillText('POS', Math.round(5 * hs), Math.round(11 * hs))`))
        await died('a HUD readout falls back to browser monospace fillText', hudUsesOwnFont)
    } finally { pull(IDXJS) }
    try {
        plant(IDXJS, idxSrc.replace(`import { drawText } from './font.js'`, `import { textW as _tw } from './font.js'`))
        await died('index.jsx stops importing its own font', hudUsesOwnFont)
    } finally { pull(IDXJS) }
    try {
        plant(FONTJS, fontSrc.replace(`    '3': ['111', '001', '011', '001', '111'],`, `    '3': ['111', '001', '011', '001'],`))
        await died('a glyph loses a pixel row', fontIntegrity)
    } finally { pull(FONTJS) }
    try {
        plant(FONTJS, fontSrc.replace(`    '8': ['111', '101', '111', '101', '111'],`, `    '8': ['010', '101', '101', '101', '010'],`))
        await died('two digits collapse to the same glyph', fontIntegrity)
    } finally { pull(FONTJS) }
    try {
        plant(FONTJS, fontSrc.replace('return n === 0 ? 0 : n * (CW + 1) - 1', 'return n === 0 ? 0 : n * (CW + 1) + 1'))
        await died('textW stops measuring the trailing gap', fontIntegrity)
    } finally { pull(FONTJS) }

    // #440 item-4 sun mutants: re-plant each regression into art.js/index.jsx
    // and demand the azimuth gate above goes red.
    const sunDied = async (label, run) => {
        const before = R.fail
        await run()
        if (R.fail > before) console.log(`  MUTANT DIED — ${label}: the #440 sun-azimuth gate is load-bearing`)
        else console.log(`  MUTANT SURVIVED — ${label}: the sun-azimuth gate is BLIND`)
    }
    const artSrc = readFileSync(ARTJS, 'utf8')
    try {
        plant(ARTJS, artSrc.replace('const sunX = half + pp * Math.tan(d)', 'const sunX = half + d * W * 0.66'))
        await sunDied('the linear azimuth map returns (westbound glow-band without a disc)', sunAudit)
    } finally { pull(ARTJS) }
    try {
        plant(ARTJS, artSrc.replace('const sunX = half + pp * Math.tan(d)', 'const sunX = half'))
        await sunDied('the sun is nailed to screen centre for the whole lap', sunAudit)
    } finally { pull(ARTJS) }
    try {
        plant(ARTJS, artSrc.replace('wrapAz(SUN_AZ - camA)', 'wrapAz(SUN_AZ - camA * 0.9)'))
        await sunDied('the sun azimuth is no longer fixed in world space', sunAudit)
    } finally { pull(ARTJS) }
    try {
        plant(IDXJS, idxSrc.replace('const sunX = sun.visible ? sun.sunX : W + 4096', 'const sunX = sun.sunX'))
        await sunDied('the renderer drops the visibility gate (glow bleeds without the disc)', sunWired)
    } finally { pull(IDXJS) }

    // #440 item-5 rival-sfx mutants: re-plant the silence / a flat law and
    // demand the distant-sweep gate above goes red.
    const simSfxSrc = readFileSync(SIM, 'utf8')
    const sfxDied = async (label, run) => {
        const before = R.fail
        await run()
        if (R.fail > before) console.log(`  MUTANT DIED — ${label}: the #440 rival-sfx gate is load-bearing`)
        else console.log(`  MUTANT SURVIVED — ${label}: the rival-sfx gate is BLIND`)
    }
    try {
        plant(SIM, simSfxSrc.replace('const prox = Math.max(0, 1 - dist / RIVAL_BOOST.mute)', 'const prox = 1'))
        await sfxDied('every rival boost is full volume regardless of distance', sfxLaw)
    } finally { pull(SIM) }
    try {
        plant(SIM, simSfxSrc.replace('RIVAL_BOOST.maxVol * (0.45 + tier * 0.275) * prox', 'RIVAL_BOOST.maxVol * 0.72 * prox'))
        await sfxDied('gold and blue releases sound identical', sfxLaw)
    } finally { pull(SIM) }
    try {
        plant(SIM, simSfxSrc.replace('maxVol: 0.07', 'maxVol: 0.2'))
        await sfxDied('a rival release is louder than the player\'s own boost', sfxLaw)
    } finally { pull(SIM) }
    try {
        plant(IDXJS, idxSrc.replace("if (ev.e === 'boost' && ev.who !== 'COMET') {", "if (false && ev.e === 'boost' && ev.who !== 'COMET') {"))
        await sfxDied('rival boosts are silent again (the #440 regression)', sfxWired)
    } finally { pull(IDXJS) }
    try {
        plant(SIM, simSfxSrc.replace('mute: 700', 'mute: 1e9'))
        await sfxDied('the mute radius vanishes — a rival across the map still pops', sfxLaw)
    } finally { pull(SIM) }

    // #440 item-2 readability mutants: re-plant the blinding sprite and a
    // flat law and demand the readability gate above goes red.
    const viewDied = async (label, run) => {
        const before = R.fail
        await run()
        if (R.fail > before) console.log(`  MUTANT DIED — ${label}: the #440 readability gate is load-bearing`)
        else console.log(`  MUTANT SURVIVED — ${label}: the readability gate is BLIND`)
    }
    try {
        plant(ARTJS, artSrc.replace('const s = frac > RIVAL_VIEW.capFrac ? RIVAL_VIEW.capFrac / frac : 1', 'const s = 1'))
        await viewDied('the blinding portrait sprite returns (no shrink)', viewLaw)
    } finally { pull(ARTJS) }
    try {
        plant(ARTJS, artSrc.replace('const alpha = Math.max(RIVAL_VIEW.minAlpha, 1 - over * 1.1)', 'const alpha = 1'))
        await viewDied('close rivals stay fully opaque — the road is gone', viewLaw)
    } finally { pull(ARTJS) }
    try {
        plant(ARTJS, artSrc.replace('dampFrac: 0.25', 'dampFrac: 0.02'))
        await viewDied('far rivals ghost too (threshold swallowed the field)', viewLaw)
    } finally { pull(ARTJS) }
    try {
        plant(IDXJS, idxSrc.replace('it.o ? rivalViewFx(h, H) : { s: 1, alpha: 1 }', '{ s: 1, alpha: 1 }'))
        await viewDied('the renderer bypasses the law (the #440 item-2 regression)', viewWired)
    } finally { pull(IDXJS) }

    // #440 item-6 engine-voice mutants: re-plant the plastic gear-step, the
    // dead pitch, the silent drift, the glass-cutting sand and the bypass.
    const sfx6Src = readFileSync(SFXJS, 'utf8')
    const sfx6Died = async (label, run) => {
        const before = R.fail
        await run()
        if (R.fail > before) console.log(`  MUTANT DIED — ${label}: the #440 engine-voice gate is load-bearing`)
        else console.log(`  MUTANT SURVIVED — ${label}: the engine-voice gate is BLIND`)
    }
    try {
        plant(SFXJS, sfx6Src.replace('const period = Math.max(3, 15 - v)', 'const period = Math.max(3, 15 - Math.round(v))'))
        await sfx6Died('the round(v) gear-step is back in the pop rate', engineLaw)
    } finally { pull(SFXJS) }
    try {
        plant(SFXJS, sfx6Src.replace('const wob = ENGINE.wob1 * Math.sin(tick * ENGINE.wobR1) + ENGINE.wob2 * Math.sin(tick * ENGINE.wobR2)', 'const wob = 0'))
        await sfx6Died('pitch is dead-steady again — no wobble', engineLaw)
    } finally { pull(SFXJS) }
    try {
        plant(SFXJS, sfx6Src.replace('if (driftT <= 0 || v <= SCRAPE.minV) return null', 'if (v <= SCRAPE.minV) return null'))
        await sfx6Died('scrape fires on straight wheels (driftT ignored)', engineLaw)
    } finally { pull(SFXJS) }
    try {
        plant(SFXJS, sfx6Src.replace('freq: 300 + 500 * speed', 'freq: 3000 + 500 * speed'))
        await sfx6Died('sand reads brighter than kerb — cutoff swapped above the scrape', engineLaw)
    } finally { pull(SFXJS) }
    try {
        plant(IDXJS, idxSrc.replace('engAcc += 1 / e.period', 'engAcc += 1 / (15 - Math.round(P.v))'))
        await sfx6Died('the engine loop bypasses the law\'s period (the #440 item-6 regression)', engineWired)
    } finally { pull(IDXJS) }

    // #517 zig-zag-hint mutants: re-plant the silence (the pre-#517 game,
    // where the failed-drift player got no lesson), the spam (lesson taught on
    // every dump), and the permanent HUD line. Each must go red above.
    const sim517Src = readFileSync(SIM, 'utf8')
    const zig517 = async () => {
        const mm = await import('../src/games/CometDrift/sim.js' + '?m=' + Math.random())
        selectCourse('corkscomb')
        const TS = Tmod.TRACK
        const bend = TS.pts.find((p) => Math.abs(p.k) > 1 / 1200)
        for (const dir of [1, -1]) {
            const gg = mm.makeGame(7)
            gg.phase = 'race'
            const Q = gg.karts[0]
            let n = 0
            for (let leg = 0; leg < 2; leg++) {
                Q.x = bend.x; Q.y = bend.y; Q.a = bend.a; Q.idx = bend.i; Q.hint = bend.i
                Q.v = 6; Q.spinT = 0; Q.driftT = 0; Q.charge = -1; Q.driftG = 0
                Q.boostT = 0; Q.boostTier = -1
                for (let i = 0; i < 60; i++) mm.step(gg, { u: true, drift: true, steer: dir })
                n = gg.events.filter((ev) => ev.e === 'zigHint').length
            }
            if (n > 0) return { n, hintT: gg.zigHintT }
        }
        return { n: 0, hintT: 0 }
    }
    const zig517Died = async (label, run) => {
        const before = R.fail
        await run()
        if (R.fail > before) console.log(`  MUTANT DIED — ${label}: the #517 zig-zag gate is load-bearing`)
        else console.log(`  MUTANT SURVIVED — ${label}: the #517 zig-zag gate is BLIND`)
    }
    const zigRun = async () => {
        const r = await zig517()
        check(`#517 probe under mutant (events=${r.n}, hintT=${r.hintT})`, r.n === 1 && r.hintT > 120)
    }
    try {
        plant(SIM, sim517Src.replace('g.zigHintT = 240', 'g.zigHintT = 0'))
        await zig517Died('the hint fires but never reaches the screen (silence, the pre-#517 game)', zigRun)
    } finally { pull(SIM) }
    try {
        plant(SIM, sim517Src.replace('!g.zigHint && ', ''))
        await zig517Died('every failed dump re-fires the lesson (no once-per-race guard)', zigRun)
    } finally { pull(SIM) }
    try {
        plant(SIM, sim517Src.replace('if (g.zigHintT > 0) g.zigHintT--', 'if (false) g.zigHintT--'))
        const mm = await import('../src/games/CometDrift/sim.js' + '?m=' + Math.random())
        const gg = mm.makeGame(7)
        gg.zigHint = 1; gg.zigHintT = 240
        for (let i = 0; i < 300; i++) mm.step(gg, { u: false })
        await zig517Died('the hint never expires (permanent HUD clutter)',
            () => check(`#517 expiry under mutant (hintT=${gg.zigHintT})`, gg.zigHintT === 0))
    } finally { pull(SIM) }

    // #511 item-3/-5 mutants: re-plant the shared arch at the Dunes line,
    // flatten and symmetrise the crest law, clone the dawn ambience onto the
    // dusk hum, and bypass the pad law in the renderer. Each must go red.
    const art511Src = readFileSync(ARTJS, 'utf8')
    const TRACKJS = new URL(TRACKMOD, import.meta.url)
    const track511Src = readFileSync(TRACKJS, 'utf8')
    const d511Died = async (label, run) => {
        const before = R.fail
        await run()
        if (R.fail > before) console.log(`  MUTANT DIED — ${label}: the #511 gate is load-bearing`)
        else console.log(`  MUTANT SURVIVED — ${label}: the #511 gate is BLIND`)
    }
    try {
        plant(TRACKJS, track511Src.replace("landmark: 'dune',", "landmark: 'arch',"))
        await d511Died("Corkscomb shares the Gulch's arch again (landmark reverted)", duneLaw)
    } finally { pull(TRACKJS) }
    try {
        plant(ARTJS, art511Src.replace('return Math.max(0, base + rip)', 'return 0.5'))
        await d511Died('the crest law flattens to a berm', duneLaw)
    } finally { pull(ARTJS) }
    try {
        plant(ARTJS, art511Src.replace('windW: 0.18, slipW: 0.12', 'windW: 0.12, slipW: 0.18'))
        await d511Died('the slipface is milder than the windward side (asymmetry flipped)', duneLaw)
    } finally { pull(ARTJS) }
    try {
        plant(SFXJS, sfx6Src.replace("dawn: { freq: 74, type: 'sine', vol: 0.008, period: 52 },", "dawn: { freq: 98, type: 'triangle', vol: 0.011, period: 36 },"))
        await d511Died('dawn is the dusk hum again (one ambience for every light)', ambienceLaw)
    } finally { pull(SFXJS) }
    try {
        plant(IDXJS, idxSrc.replace('ambAcc += 1 / am.period', 'ambAcc += 1 / 36'))
        await d511Died('the pad ignores the law (hard-coded period back in the loop)', ambienceLaw)
    } finally { pull(IDXJS) }

    // #1857 mutants: switch the notch off (level 1.0) and weld it on
    // (window 999 ticks). The tap-soft gate and the hold-full-lock gate are
    // the two halves of the notch — each mutant must kill exactly one.
    {
        const simSrc1857m = readFileSync(SIM, 'utf8')
        const tapLaw = async () => {
            const mm = await loadSim()
            selectCourse('gulch')
            const TS = Tmod.TRACK
            let si = -1; let flat = Infinity
            for (let i = 0; i < TS.N; i++) {
                const p = TS.pts[i]
                const s = Math.abs(p.k) + Math.abs(p.bank)
                if (s < flat) { flat = s; si = i }
            }
            const g = mm.makeGame(7)
            const P = g.karts[0]; const p = TS.pts[si]
            P.x = p.x; P.y = p.y; P.a = p.a; P.idx = si; P.hint = si
            P.v = 6; P.spinT = 0; P.driftT = 0; P.charge = -1; P.driftG = 0
            P.boostT = 0; P.boostTier = -1; P.tapD = 0; P.tapT = 0
            g.phase = 'race'
            const yaws = []
            for (let i = 0; i < 8; i++) { const a0 = P.a; mm.step(g, { u: true, r: true }); yaws.push(Math.abs(P.a - a0)) }
            // literal bands (never the mutated CFG): tick 1 must sit in the
            // nudge band, tick 6 must reach lock.
            const soft = yaws[0] > 0.018 && yaws[0] < 0.036
            const full = yaws[5] > 0.047 && yaws[5] < 0.058
            if (!soft || !full) { R.fail++; console.log(`  (assert: soft=${soft} full=${full} tick0=${yaws[0].toFixed(4)} tick5=${yaws[5].toFixed(4)})`) }
            return soft && full
        }
        const d1857Died = async (label, run) => {
            const before = R.fail
            await run()
            if (R.fail > before) console.log(`  MUTANT DIED — ${label}: the #1857 notch gate is load-bearing`)
            else console.log(`  MUTANT SURVIVED — ${label}: the #1857 notch gate is BLIND`)
        }
        try {
            plant(SIM, simSrc1857m.replace('tapTicks: 5, tapLevel: 0.55,', 'tapTicks: 5, tapLevel: 1,'))
            await d1857Died('the notch is switched off (level back to full lock)', tapLaw)
        } finally { pull(SIM) }
        try {
            plant(SIM, simSrc1857m.replace('tapTicks: 5, tapLevel: 0.55,', 'tapTicks: 999, tapLevel: 0.55,'))
            await d1857Died('the notch is welded on (a hold never reaches full lock)', tapLaw)
        } finally { pull(SIM) }
    }
}

// ---- #502 item 4: banking cue -------------------------------------------------------
// bankAt() runs 0 on straights to 1 in full bank; the 2D bake paints a
// rim-shadow band on the OUTSIDE of banked bends only — Sandbank's bowl
// leans, Sunset Gulch keeps its flat canyon floor.
{
    const art = await import('../src/games/CometDrift/art.js' + '?bank=' + Math.random())
    const { bankRimDefs } = art
    selectCourse('sandbank'); selectCourse('sandbank')
    const N = Tmod.TRACK.N
    let cov = 0; let maxB = 0
    for (let i = 0; i < N; i++) { const b = Tmod.bankAt(i); if (b >= 0.6) cov++; if (b > maxB) maxB = b }
    check('#502 bank: Sandbank bowl reads banked', cov / N >= 0.15 && maxB >= 0.95,
        `coverage ${(cov / N * 100).toFixed(1)}%, peak ${maxB.toFixed(2)}`)
    const dots = bankRimDefs()
    let bad = 0
    for (const d of dots) {
        const n = Tmod.TRACK.nearest(d.x, d.y, d.i)
        // #1498: the rim dots sit on the escape law (the drawn cliff foot),
        // not the old 132px constant ring.
        const want = Math.abs(Tmod.wallLatAt(d.i, d.side) - 5)
        if (Math.sign(n.lat) !== d.side || Math.abs(n.lat) > want + 2 || Math.abs(n.lat) < Tmod.ROAD_R) bad++
    }
    check('#502 bank: rim shadows hug the outside of banked bends', dots.length >= N * 0.1 && bad === 0,
        `${dots.length} dots, ${bad} misplaced`)
    selectCourse('gulch'); selectCourse('gulch')
    const NG = Tmod.TRACK.N
    let gmax = 0
    for (let i = 0; i < NG; i++) gmax = Math.max(gmax, Tmod.bankAt(i))
    check('#502 bank: Sunset Gulch keeps a flat canyon', gmax < 0.6 && bankRimDefs().length === 0,
        `peak ${gmax.toFixed(2)}`)
    selectCourse('gulch')
}

// ---- #502 item 3 + 5: Bus Stop cue (2D) + attract preview -------------------
// The course declares the braking range; art.brakeCueDefs turns it into
// paint (concrete apron + red/white tire bars) on the INSIDE of each kink.
// Item 5: the attract selector carries a mini-map outline preview that must
// never steal a chevron tap.
{
    const art = await import('../src/games/CometDrift/art.js' + '?cue=' + Math.random())
    const sel = await import('../src/games/CometDrift/selector.js' + '?cue=' + Math.random())
    const artSrc = readFileSync(new URL('../src/games/CometDrift/art.js', import.meta.url), 'utf8')
    const idxSrc = readFileSync(new URL('../src/games/CometDrift/index.jsx', import.meta.url), 'utf8')
    const pauseSrc = readFileSync(new URL('../src/components/PauseOverlay.jsx', import.meta.url), 'utf8')
    selectCourse('sandbank'); selectCourse('sandbank')
    const N = Tmod.TRACK.N
    const cue = art.brakeCueDefs()
    let bad = 0
    const signs = new Set()
    for (const d of cue) {
        const nx = d.x + Math.cos(d.a + Math.PI / 2) * d.side * (art.APRON_IN - 4)
        const ny = d.y + Math.sin(d.a + Math.PI / 2) * d.side * (art.APRON_IN - 4)
        const n = Tmod.TRACK.nearest(nx, ny, d.i)
        const a = Math.abs(n.lat)
        const surf = a <= Tmod.ROAD_R ? 'road' : a <= Tmod.KERB_R ? 'kerb' : a <= Tmod.wallLatAt(n.i, Math.sign(n.lat) || 1) ? 'sand' : 'wall'
        if (Math.sign(n.lat) !== d.side || surf !== 'sand') bad++
        signs.add(d.side)
    }
    check('#502 cue: Sandbank paints an inside apron through the Bus Stop',
        cue.length >= N * 0.08 && cue.length <= N * 0.25 && bad === 0,
        `${cue.length}/${N} samples, ${bad} misplaced`)
    check('#502 cue: both kinks get the cue (side flips mid-complex)', signs.size === 2,
        `sides ${[...signs].join('/')}`)
    const fr = Tmod.SANDBANK.brakeCue
    const offRange = cue.filter((d) => { const f = Tmod.TRACK.pts[d.i].s / Tmod.TRACK.len; return f < fr[0] || f > fr[1] }).length
    check('#502 cue: the paint stays inside the declared range', offRange === 0 && cue.length > 0, `${offRange} outside`)
    selectCourse('gulch'); selectCourse('gulch')
    check('#502 cue: the Gulch keeps bare shoulders', art.brakeCueDefs().length === 0)
    check('#502 cue: buildGround pours concrete and stripes tire bars',
        artSrc.includes('brakeCueDefs()') && artSrc.includes('P.concrete') && artSrc.includes('P.barRed') && artSrc.includes('P.barWhite'),
        artSrc.includes('brakeCueDefs()') ? 'paint calls present' : 'no paint loop in art.js')
    selectCourse('corkscomb'); selectCourse('corkscomb')
    check('#502 cue: Corkscomb keeps bare shoulders too', art.brakeCueDefs().length === 0)
    selectCourse('gulch')
    for (const [vw, vh, vs] of [[384, 176, 1], [256, 448, 1], [320, 568, 1.2]]) {
        const gm = sel.selectorGeom(vw, vh, vs)
        const b = sel.previewBox(vw, vh, vs)
        const clear = (c) => b.x > c[0] + gm.hw || b.x + b.w < c[0] - gm.hw || b.y > c[1] + gm.hh || b.y + b.h < c[1] - gm.hh
        check(`#502 preview ${vw}x${vh}: centred, on-canvas, clear of both chevrons`,
            Math.abs(b.x + b.w / 2 - vw / 2) <= 1 && b.x >= 0 && b.y >= 0 && b.x + b.w <= vw && b.y + b.h <= vh &&
            clear(gm.left) && clear(gm.right) && b.w > 20 && b.h > 10,
            `box ${b.w}x${b.h}@${b.x},${b.y}`)
    }
    check('#502 preview: the 2D attract stamps the outline', idxSrc.includes('previewBox(') && idxSrc.includes('minimapPath(pb.w, pb.h)'))
    check('#502 preview: the pause overlay names the chosen circuit (2D)', idxSrc.includes('badge={COURSE.name}'))
    check('#502 preview: PauseOverlay renders the optional badge', pauseSrc.includes('{badge'))
}

// ---- #1857: the keyboard tap notch — the softer middle #431 left out ----
// #431 shaped the STICK pipeline (dead zone + curve + gain + smoothing) and
// left the keyboard raw ±1: every keyboard correction was full lock, so fine
// lines were a flick-fest while the stick had a precision band. The sim now
// notches DIGITAL player steering: a tap held ≤ CFG.tapTicks deflects at
// CFG.tapLevel, a sustained hold reaches full ±1 lock — so the drift ladder
// stays a zigzag game (#517: charge accrues from bend weight, not steer, and
// one-way hold still fails), the analog stick keeps its #431 pipeline, and
// the CPU brains (which emit digital l/r but are not the player) are inert.
{
    console.log('— the keyboard tap notch (#1857) —')
    const m = await loadSim()
    const { CFG } = m
    check('#1857: constants pinned — a tap notches for 5 ticks at 0.55 deflection',
        CFG.tapTicks === 5 && CFG.tapLevel === 0.55, `${CFG.tapTicks}/${CFG.tapLevel}`)
    selectCourse('gulch')
    const TS7 = Tmod.TRACK
    // the flattest measurable point (a Catmull straight never hits exact zero;
    // the flattest Gulch point is k≈1e-4, bank≈0.009 — yaw ≈ steer·CFG.steer
    // within 3% there, plenty to tell 0.55-lock from full lock)
    let si = -1; let flat = Infinity
    for (let i = 0; i < TS7.N; i++) {
        const p = TS7.pts[i]
        const s = Math.abs(p.k) + Math.abs(p.bank)
        if (s < flat) { flat = s; si = i }
    }
    check('#1857: the Gulch has a flat straight to measure on', si >= 0 && flat < 0.02, `i=${si} flat=${flat.toExponential(1)}`)
    const put = (g) => {
        const P = g.karts[0]; const p = TS7.pts[si]
        P.x = p.x; P.y = p.y; P.a = p.a; P.idx = si; P.hint = si
        P.v = 6; P.spinT = 0; P.driftT = 0; P.charge = -1; P.driftG = 0
        P.boostT = 0; P.boostTier = -1; P.tapD = 0; P.tapT = 0
        g.phase = 'race'
        return P
    }
    const yawProfile = (g, P, inp, n) => {
        const out = []
        for (let i = 0; i < n; i++) { const a0 = P.a; m.step(g, inp); out.push(Math.abs(P.a - a0)) }
        return out
    }
    const softBand = (y) => y > 0.018 && y < 0.036 && y < CFG.steer * 0.75
    const fullBand = (y) => y > CFG.steer * 0.9 && y < CFG.steer * 1.12
    const gA = m.makeGame(7); const PA = put(gA)
    const prof = yawProfile(gA, PA, { u: true, r: true }, CFG.tapTicks + 3)
    check('#1857: a digital tap steers SOFT (≈ tapLevel·steer ≈ 0.029, not the 0.053 full lock)',
        softBand(prof[0]) && softBand(prof[CFG.tapTicks - 1]),
        `tick0 ${prof[0].toFixed(4)} (want ~0.0286)`)
    check('#1857: a held steer reaches FULL lock the tick after the notch window',
        fullBand(prof[CFG.tapTicks]) && fullBand(prof[CFG.tapTicks + 2]),
        `tick${CFG.tapTicks} ${prof[CFG.tapTicks].toFixed(4)} (want ~${CFG.steer.toFixed(4)})`)
    check('#1857: the notch boundary really steps (tick 5 soft, tick 6 full)',
        prof[CFG.tapTicks] > prof[CFG.tapTicks - 1] * 1.5,
        `${prof[CFG.tapTicks - 1].toFixed(4)} -> ${prof[CFG.tapTicks].toFixed(4)}`)
    check('#1857: steerVis carries the SHAPED value (the kart leans what it drives)',
        PA.tapT > CFG.tapTicks && Math.abs(PA.steerVis - 1) < 1e-9, `steerVis ${PA.steerVis}`)
    const gB = m.makeGame(7); const PB = put(gB)
    yawProfile(gB, PB, { u: true, r: true }, CFG.tapTicks + 2) // reach full lock right
    const aB = PB.a
    m.step(gB, { u: true, l: true }) // reversal lands back at nudge strength
    check('#1857: reversing direction RE-ARMS the notch (each intent starts soft)',
        Math.abs(Math.abs(PB.a - aB) - prof[0]) < 0.004 && PB.tapT === 1 && PB.tapD === -1,
        `Δ${Math.abs(PB.a - aB).toFixed(4)} tapT ${PB.tapT}`)
    const gC = m.makeGame(7); const PC = put(gC)
    const aC = PC.a
    m.step(gC, { u: true, steer: 1 })
    check('#1857: analog steer bypasses the notch (the #431 stick pipeline is untouched)',
        fullBand(Math.abs(PC.a - aC)) && PC.tapD === 0 && PC.tapT === 0,
        `Δ${Math.abs(PC.a - aC).toFixed(4)}`)
    // #517 preserved through the notch: a one-way HELD keyboard drift at a
    // bend still walks off and dumps below tier 1 — the ladder is still a
    // zigzag game, taught the same way. Digital twin of the #517 repro.
    selectCourse('corkscomb')
    const TS8 = Tmod.TRACK
    const bend7 = TS8.pts.find((p) => Math.abs(p.k) > 1 / 1200)
    let held7 = null
    for (const s of [1, -1]) {
        const g = m.makeGame(7); g.phase = 'race'
        const P = g.karts[0]
        P.x = bend7.x; P.y = bend7.y; P.a = bend7.a; P.idx = bend7.i; P.hint = bend7.i
        P.v = 6; P.spinT = 0; P.driftT = 0; P.charge = -1; P.driftG = 0; P.boostT = 0; P.boostTier = -1
        let offAt = -1
        for (let i = 0; i < 120; i++) {
            m.step(g, { u: true, drift: true, ...(s > 0 ? { r: true } : { l: true }) })
            if (offAt < 0 && P.offroad) offAt = i
            if (g.zigHint) { held7 = { g, P, offAt }; break }
        }
        if (g.zigHint) break
    }
    check('#1857: one-way HELD keyboard drift at a bend still dumps below tier 1 and fires the zig-zag lesson (#517 holds through the notch)',
        !!held7 && held7.P.charge < 0 && held7.P.boostTier === -1,
        held7 ? `off-road at tick ${held7.offAt}, charge ${held7.P.charge}` : 'never dumped')
    selectCourse('gulch')
    // determinism through the new per-kart hold state (tapD/tapT are plain ints)
    const dRun = () => {
        const g = m.makeGame(9); const P = put(g)
        for (let i = 0; i < 40; i++) m.step(g, { u: true, ...(i % 7 < 3 ? { r: true } : { l: true }), drift: true })
        return { h: m.stateHash(g), j: JSON.parse(JSON.stringify({ tapD: P.tapD, tapT: P.tapT })) }
    }
    const d1 = dRun(); const d2 = dRun()
    check('#1857: deterministic through the hold state — same inputs, same hash; JSON-safe',
        d1.h === d2.h && typeof d1.j.tapD === 'number' && typeof d1.j.tapT === 'number', `${d1.h}`)
    // the notch must never touch the field: guarded at the seat, and pinned here
    const simSrc1857 = readFileSync(SIM, 'utf8')
    check('#1857: the notch is isPlayer-gated — CPU digital lines are inert',
        /else if \(k\.isPlayer\) \{[\s\S]{0,700}CFG\.tapTicks/.test(simSrc1857), '')
    const gamesSrc1857 = readFileSync(new URL('../src/config/games.js', import.meta.url), 'utf8')
    check('#1857: the registry teaches the notch (tap = soft nudge, hold = lock)',
        /TAP ←\/→ *(for|=)? ?a soft nudge/i.test(gamesSrc1857), '')
    // the certified line is NOT twitch — decide() stamps, step() honours:
    check('#1857: decide() stamps its intents autopilot (the certified line bypasses the notch)',
        /inp\.autopilot = true/.test(simSrc1857) && /pin\.autopilot && typeof pd\.steer !== 'number'/.test(simSrc1857), '')
}

// ---- #5769 item 5: the attract surfaces the chain hunt ----
// The attract replays the certified autopilot — the same sim the race runs —
// but the hunt was invisible: sfx() early-returns silently with live=false,
// so the link tracker (which rode that path) never set linkAt/linkN, the
// race-mode gold callout is guarded off on the title, and the rival link pops
// rendered behind the panel with no text. The hunt is one of the title's own
// messages ('RE-DRIFT INSIDE A BOOST = LINK x3') — the attract exists to show
// it. The tracker now rides the drain, the race callout is player-only, and
// the title draws a sky-band callout naming the driver that paid it.
{
    console.log('— the attract surfaces the chain hunt (#5769 item 5) —')
    const m = await loadSim()
    const { LINK } = m
    selectCourse('gulch')
    let rivalX3 = 0, playerX3 = 0, playerLinks = 0, rivalLinks = 0
    for (const seed of [0, 7, 9, 42]) {
        const g = m.makeGame(seed)
        let n = 0
        while (!g.end && n < 60 * 300) {
            m.step(g, m.decide(g))
            for (const ev of g.events.splice(0)) {
                if (ev.e !== 'link') continue
                if (ev.who === 'COMET') { playerLinks++; if (ev.n >= LINK.max) playerX3++ }
                else { rivalLinks++; if (ev.n >= LINK.max) rivalX3++ }
            }
            n++
        }
    }
    check('#5769: the field chains x3 in the certified line — 4-seed rival x3 total >= 20 (measured 38)',
        rivalX3 >= 20, `rival x3 ${rivalX3} (links ${rivalLinks})`)
    check('#5769: the player never x3s alone in the certified line (measured 0)',
        playerX3 === 0 && playerLinks > 0, `player links ${playerLinks}, x3 ${playerX3}`)
    // source pins the sim cannot see: the tracker rides the drain, the race
    // callout stays player-only, the attract draws the hunt in the sky band.
    const src = readFileSync(IDXJS, 'utf8')
    check('#5769: the link tracker rides the fix-step drain, not the silent sfx path',
        /linkAt = g\.tick; linkN = ev\.n; linkWho = ev\.who/.test(src) && /sfx\(evs, live\)/.test(src)
        && !/sfx\([^)]*\)\s*\{[^}]*linkAt/.test(src), '')
    check('#5769: the race-mode gold callout stays COMET-only',
        /st\.screen !== 'attract' && linkN > 0 && linkWho === 'COMET'/.test(src), '')
    check('#5769: the attract draws the hunt callout in the sky band, above the panel',
        /if \(linkN > 0 && g\.tick - linkAt < 55\)/.test(src)
        && /drawText\(ctx, label, W \/ 2, Math\.round\(11 \* hs\)/.test(src),
        '')
    check('#5769: no stale callout survives a reset or the attract re-run',
        /linkAt = -99; linkN = 0; linkWho = null/.test(src), '')
}

// ---- #7913: the minimap dock keeps the top arc off the WATCH pill ----
// The GP twin of #7910. The pill is docked chrome: 4.75rem (76px) top + the
// 44px pill (#1656) + the 8px gap the toast keeps over it (#1653) = the map
// must clear y128+sat on every race frame. GP's canvas draws below the 78px
// chrome band (#4404) and is scaled by sc, so the dock is spent through the
// scale at draw time, and the drawn rect IS the contract rect measured by
// __cometTest.hud(). The node pins carry the law + the one-geometry wiring;
// the browser gates below (only when a dev server answers — the CI node lane
// never sees them) measure the LIVE pill DOM rect vs the LIVE map rect, the
// portrait + desktop shapes #7910's gates carried.

const mapdockLaw = () => {
    const src = readFileSync(IDXJS, 'utf8')
    const pd = /const PILL_DOCK = (\d+)/.exec(src)
    check('#7913: the dock law clears the pill band (chrome 78 + dock >= 76 + 44 + 8 = 128)',
        !!pd && 78 + Number(pd[1]) >= 76 + 44 + 8, pd ? `PILL_DOCK = ${pd[1]}` : 'PILL_DOCK not found')
    check('#7913: the drawn minimap rect IS the contract rect (one geometry, measured by __cometTest.hud())',
        src.includes('const MR = miniRect()') && src.includes('hud: () => ({ mini: miniRect()'), '')
    check('#7913: the dock is spent through the canvas scale (source px -> viewport px)',
        /Math\.ceil\(\(PILL_DOCK \+ 2\) \/ sc\)/.test(src), '')
}

// The browser clearance gates: the live pill's DOM rect vs the live map rect.
// Source px -> viewport px through the canvas bounding rect (the canvas is
// scaled + centered, so the contract rect alone is not enough). Returns the
// number of gates it ran (0 = skipped, no dev server).
const browserClearanceGates = async (url) => {
    let devUp = false
    try { const res = await fetch(url, { signal: AbortSignal.timeout(1500) }); devUp = res.ok } catch { /* no server — node lane */ }
    if (!devUp) {
        console.log(`\n#7913 browser clearance gates: SKIPPED — no dev server at ${url} (run \`npm run dev\` and rerun to measure the live pill vs map rect)`)
        return 0
    }
    const { launch } = await import('./lib/harness.mjs')
    const browser = await launch()
    let ran = 0
    try {
        // #9192 browser gate: the attract's green pill promises
        // `Y — WATCH THE PROVEN ROUTE` — a bare Y on the title must start the
        // run AND seat the certified prover (the ▶ button's one-tap law).
        // Pre-fix the key fell through the attract branch into a blind manual
        // race. Isolated on its own page so the gates below keep page one's
        // untouched flow.
        const yPage = await browser.newPage({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1 })
        await yPage.goto(url, { waitUntil: 'load' })
        await yPage.waitForFunction(() => !!window.__cometTest && window.__cometTest.screen() === 'attract', null, { timeout: 30000 })
        await yPage.keyboard.press('KeyY')
        await yPage.waitForTimeout(500)
        const ySeat = await yPage.evaluate(() => ({ screen: window.__cometTest.screen(), watching: window.__cometTest.watching() }))
        check(`#9192: Y on the attract seats the proven route instead of a blind race (screen ${ySeat.screen}, watching ${ySeat.watching})`,
            ySeat.screen === 'race' && ySeat.watching === true)
        await yPage.waitForFunction(() => window.__cometTest.probe().v > 2, null, { timeout: 8000 }).catch(() => {})
        const yV = await yPage.evaluate(() => window.__cometTest.probe().v)
        check(`#9192: the seated prover drives itself off the grid (v ${yV.toFixed(2)})`, yV > 2)
        await yPage.close()
        for (const [label, viewport] of [['desktop', { width: 1280, height: 720 }], ['portrait', { width: 390, height: 844 }]]) {
            const page = await browser.newPage({ viewport, deviceScaleFactor: 1 })
            await page.goto(url, { waitUntil: 'load' })
            await page.waitForFunction(() => !!window.__cometTest, null, { timeout: 30000 })
            await page.keyboard.press('KeyX') // a real key: attract -> race (padOn, the pill comes up)
            await page.waitForSelector('[data-watch-toggle="1"]', { timeout: 10000 })
            await page.waitForTimeout(300)
            const m = await page.evaluate(() => {
                const pill = document.querySelector('[data-watch-toggle="1"]').getBoundingClientRect()
                const c = document.querySelector('canvas[data-fit="source"]')
                const cr = c.getBoundingClientRect()
                const { mini, H } = window.__cometTest.hud()
                return {
                    screen: window.__cometTest.screen(),
                    pillTop: pill.top, pillBottom: pill.bottom,
                    mapTop: cr.top + (mini.y / H) * cr.height,
                    miniY: mini.y, miniH: mini.h, H,
                }
            })
            check(`#7913 ${label}: the minimap clears the WATCH pill (pill bottom ${m.pillBottom.toFixed(0)}px + 8px gap vs map top ${m.mapTop.toFixed(0)}px)`,
                m.screen === 'race' && m.mapTop >= m.pillBottom + 8,
                `map source y=${m.miniY} h=${m.miniH} on H=${m.H}`)
            ran++
            await page.close()
        }
    } finally { await browser.close() }
    return ran
}

mapdockLaw()
if (process.argv.includes('--mutate-mapdock')) {
    // #7913 mapdock mutant: fold the dock back to the row top — the WATCH
    // pill sits on the map's top arc again, exactly the pre-#7913 hole. The
    // law pin AND (when a dev server answers) the browser clearance gates
    // MUST report a FAIL under this run.
    const IDXJS_PATH = fileURLToPath(IDXJS)
    const srcN = readFileSync(IDXJS, 'utf8')
    if (!srcN.includes('const PILL_DOCK = 50')) { console.error('MUTATE_MAPDOCK: dock law not found — probing stale code.'); process.exit(2) }
    plant(IDXJS_PATH, srcN.replace('const PILL_DOCK = 50', 'const PILL_DOCK = 2 /* mapdockmut */'))
    console.log('  ..    mutated: the dock folds back to the row top — the pill covers the map; the law pin + browser gates MUST report a FAIL')
    // delivery proof (#7910's): the browser gates only mean something if the
    // dev server hands the BROWSER the broken dock law.
    const COMET_URL = process.env.COMET_URL || `http://localhost:${process.env.DEV_PORT || 5173}/retrogames/comet-drift`
    let devUp = false
    try { const res = await fetch(COMET_URL, { signal: AbortSignal.timeout(1500) }); devUp = res.ok } catch { /* node lane */ }
    if (devUp) {
        const modUrl = COMET_URL.split('?')[0].replace('/comet-drift', '') + '/src/games/CometDrift/index.jsx'
        let served = ''
        const servedMut = () => /PILL_DOCK\s*=\s*2\b/.test(served)
        for (let i = 0; i < 20 && !servedMut(); i++) {
            try { served = await (await fetch(modUrl)).text() } catch { served = '' }
            if (!servedMut()) await new Promise((r) => setTimeout(r, 1000))
        }
        if (!servedMut()) {
            console.error(`MUTATE_MAPDOCK: ${modUrl} served module never carried the mutation for 20s — the browser gates would measure clean code. Restart the dev server and rerun.`)
            process.exit(2)
        }
        console.log('  ..    dev server confirmed: the browser will be handed the mutated dock law')
    }
    const before = R.fail
    try {
        mapdockLaw()
        await browserClearanceGates(COMET_URL)
    } finally {
        pull(IDXJS_PATH)
        console.log('  ..    mapdock mutation restored')
    }
    if (R.fail > before) console.log('  MUTANT DIED — #7913: the dock law pin is load-bearing')
    else console.log('  MUTANT SURVIVED — #7913: the dock law pin is BLIND')
} else {
    await browserClearanceGates(process.env.COMET_URL || `http://localhost:${process.env.DEV_PORT || 5173}/retrogames/comet-drift`)
}

console.log(`\n${R.fail === 0 ? 'GREEN' : 'RED — ' + R.fail + ' failed'}`)
process.exit(R.fail === 0 ? 0 : 1)
