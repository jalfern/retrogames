// grindarcdrive — #3941 slice 67, the paint CURVATURE proven IN THE PAGE.
// grindcheck WORDS67 pins the arc table against the live saddle; what Node
// cannot see is the cabinet's ribbon: arcWordGeometry actually fanning the
// plate's rows (slice 70: resampled to fifteen), so the word bends along the
// line AND its drawn edge stays smooth. This drive reads the posed geometry
// through __grindTest.deckPaint (arc rows + local row midpoints + boundary
// edge) and checks:
//   1) seed 7's 25 arc values in the page == the table EXACTLY, and the
//      LAND word's rows drift one way while the RAIL's drift the other —
//      real bend in page geometry, mirrored by sign;
//   2) fresh leases arm crisp with the fan already bent (op ≈ 1, visible);
//   3) teach-until-ridden survives the bend: riding the face wipes S, and
//      a board dropped on the LAND station wipes K where physics pays;
//   4) an unfinished flip still kills, and the restart re-arms the same
//      bent plates — zero page errors throughout.
// Two PNGs for the human eye: the carved LAND from just off the deck, and
// the eastward-bent RAIL on the pipe exit.
import { launch, openGame, Report, requireDevServer } from './lib/harness.mjs'
import { deckWordsAt, parkHeight, SESSIONS, ARC_D } from '../src/games/GrindCity/park.js'

const BASE = process.env.GRIND_URL || `http://localhost:${process.env.DEV_PORT || 5173}/retrogames/grind-city`
const r = new Report('grindarcdrive')
await requireDevServer(BASE)
const browser = await launch()
const page = await openGame(browser, { url: `${BASE}?seed=7`, hook: '__grindTest', wait: 400 })
let pageErrors = 0
page.on('pageerror', () => { pageErrors++ })
const paint = () => page.evaluate(() => window.__grindTest.deckPaint())
const state = () => page.evaluate(() => window.__grindTest.state())

// ribbon midpoints, pure math mirror of art.arcWordGeometry: joint-walk with
// the row yaws, midpoints = (P_k + P_k+1)/2. Slice 70: the cabinet feeds the
// ribbon through resampleDevs first, so the mirror does too — and it is an
// INDEPENDENT re-timing (written from the slice-70 spec, not imported), so
// agreement between page and mirror is a real proof, not a tautology.
const resample70 = (devs) => {
    const HH = 0.45, N = 15
    const STEP = (2 * HH) / N
    const q = (ARC_D[ARC_D.length - 1] - ARC_D[0]) / (ARC_D.length - 1)
    const out = []
    for (let k = 0; k < N; k++) {
        const v = -HH + (k + 0.5) * STEP
        const t = Math.min(Math.max((v - ARC_D[0]) / q, 0), ARC_D.length - 1)
        const i = Math.min(Math.floor(t), ARC_D.length - 2)
        out.push(devs[i] + (devs[i + 1] - devs[i]) * (t - i))
    }
    return out
}
const mid67 = (devs) => {
    const STEP = 0.9 / devs.length
    const P = [[0, -0.45]]
    for (let i = 0; i < devs.length; i++) P.push([P[i][0] + Math.sin(devs[i]) * STEP, P[i][1] + Math.cos(devs[i]) * STEP])
    return P.slice(0, -1).map((p, k) => [(p[0] + P[k + 1][0]) / 2, (p[1] + P[k + 1][1]) / 2])
}

const W7 = deckWordsAt(7)
await page.keyboard.press('Space')
await page.waitForTimeout(250)
let p7 = await paint()
r.check('seed 7 arms crisp AND the arc rows in the page == the table EXACTLY (all 25 numbers, 4 dp)',
    p7.length === 5 && p7.every((d, j) => d.vis && d.op > 0.9 && d.word === W7[j].word
        && d.arc && d.arc.length === 5 && d.arc.every((a, k) => Math.abs(a - W7[j].arc[k]) < 1e-4)),
    p7.map((d) => `${d.word}@${d.op}`).join(' '))

const devOf = (W) => W.arc.map((a) => a - W.yaw)
let geoOK = true, drift = []
for (let j = 0; j < 5; j++) {
    const exp = mid67(resample70(devOf(W7[j])))
    const got = p7[j].rows
    if (!got || got.length !== 15) { geoOK = false; continue }
    for (let k = 0; k < 15; k++) {
        if (Math.hypot(got[k][0] - exp[k][0], got[k][1] - exp[k][1]) > 0.02) geoOK = false
    }
    drift.push(W7[j].word + ':' + (got[14][0] - got[0][0]).toFixed(3))
}
r.check('#3941 slice 70 the plates are bent 15-row RIBBONS in page geometry: every row midpoint sits on the resampled mirror within 2 cm, the carved LAND drifts one way across the plate (< −0.08 m) while the RAIL drifts the other (> +0.08 m), and the straight words do not drift at all (|Δ| ≤ 0.005)',
    geoOK && drift.length === 5
    && (() => {
        const g = (wd) => p7[W7.findIndex((W) => W.word === wd)].rows
        return g('LAND')[14][0] - g('LAND')[0][0] < -0.08
            && g('RAIL')[14][0] - g('RAIL')[0][0] > 0.08
            && ['TIP', 'FLOOR', 'DOOR'].every((wd) => Math.abs(g(wd)[14][0] - g(wd)[0][0]) <= 0.005)
    })(),
    drift.join(' '))

// #3941 slice 70 — SMOOTH THE RIBBON, measured ON THE PAGE: the drawn
// boundary polyline (hook `edge`, the plate's own x/z corners) must turn at
// most 0.032 rad (1.8°) at ANY joint and sag at most 2.0 mm off its
// neighbour-chords. The shipped 5-row plate measured 5.25°/9.12 mm — ≈2 px
// dog-leg at 5 m on a DPR-2 phone; the 15-row ribbon must land sub-pixel
// (expected 1.63°/1.19 mm ≈ 0.28 px). Same law against the OLD 5-row
// mirror inline, so the improvement is pinned, not asserted.
const kinkSag70 = (pts) => {
    let kink = 0, sag = 0
    for (let i = 1; i < pts.length - 1; i++) {
        const v1 = [pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]]
        const v2 = [pts[i + 1][0] - pts[i][0], pts[i + 1][1] - pts[i][1]]
        kink = Math.max(kink, Math.abs(Math.atan2(v1[0] * v2[1] - v1[1] * v2[0], v1[0] * v2[0] + v1[1] * v2[1])))
        const dx = pts[i + 1][0] - pts[i - 1][0], dy = pts[i + 1][1] - pts[i - 1][1]
        const L = Math.hypot(dx, dy); if (L > 1e-9) sag = Math.max(sag, Math.abs((pts[i][0] - pts[i - 1][0]) * dy - (pts[i][1] - pts[i - 1][1]) * dx) / L)
    }
    return { kink, sag }
}
const edgeMirror = (devs) => {
    const HW = 1.2, HH = 0.45
    const STEP = (2 * HH) / devs.length
    const dJ = [devs[0]]
    for (let i = 1; i < devs.length; i++) dJ.push((devs[i - 1] + devs[i]) / 2)
    dJ.push(devs[devs.length - 1])
    const P = [[0, -HH]]
    for (let i = 0; i < devs.length; i++) P.push([P[i][0] + Math.sin(devs[i]) * STEP, P[i][1] + Math.cos(devs[i]) * STEP])
    const pts = []
    for (let i = 0; i <= devs.length; i++) pts.push([P[i][0] - Math.cos(dJ[i]) * HW, P[i][1] + Math.sin(dJ[i]) * HW])
    return pts
}
let pageK = 0, pageS = 0, edgeOK = true
for (const d of p7) {
    if (!d.edge || d.edge.length !== 16) { edgeOK = false; continue }
    const ks = kinkSag70(d.edge)
    pageK = Math.max(pageK, ks.kink); pageS = Math.max(pageS, ks.sag)
}
let oldK = 0
for (let j = 0; j < 5; j++) oldK = Math.max(oldK, kinkSag70(edgeMirror(devOf(W7[j]))).kink)
r.check('#3941 slice 70 the DRAWN edge is smooth on the page: over all five armed plates (16-point right boundary each) no boundary vertex turns more than 0.032 rad (1.8°) and none sags more than 2.0 mm off its neighbour-chord — while the mirror of the SHIPPED 5-row shape measures > 0.05 rad (the dog-leg the resample was bought to kill)',
    edgeOK && pageK <= 0.032 && pageS <= 0.002 && oldK > 0.05,
    `page kink=${(pageK * 180 / Math.PI).toFixed(2)}° sag=${(pageS * 1000).toFixed(2)}mm old-mirror kink=${(oldK * 180 / Math.PI).toFixed(2)}°`)

// #3941 slice 68→69 — page geometry of the hug: seatWordGeometry must
// actually have baked park.wordSeatDy into the plates. The hook measures each
// plate's own vertices against the DRAWN mesh (meshHeightAt + CLEAR) in the
// live scene — the surface the player sees, not the analytic ideal. Slice 68's
// analytic target left up to 66 mm of float at LIP and buried FLOOR 4 mm
// inside a facet; every vertex must now sit ≤ 3 mm above the triangulation.
const resids = p7.map((d) => `${d.word}:${d.resid}`)
r.check('#3941 slice 69 the hug is page geometry: every vertex of every armed plate sits within 3 mm of the DRAWN mesh (meshHeightAt + CLEAR) on the live page (all five resids ≤ 0.003) — the seat park promises is the seat art bakes, against the surface the player actually sees',
    p7.every((d) => typeof d.resid === 'number' && d.resid >= 0 && d.resid <= 0.003),
    resids.join(' '))

// ride the face for real (keys), then drop a board on the LAND station: the
// bent word K wipes exactly where physics pays.
await page.keyboard.down('ArrowUp')
await page.waitForTimeout(2500)
await page.keyboard.up('ArrowUp')
await page.waitForFunction(() => window.__grindTest.deckPaint()[0].op < 0.5, { timeout: 15000 })
    .then(() => r.check('riding the drop-in wipes the opened word (teach-until-ridden survives the bend)', true))
    .catch(() => r.check('riding the drop-in wipes the opened word (teach-until-ridden survives the bend)', false))
const L = SESSIONS[1].s[1] // THE TIP's LAND station (letter K)
await page.evaluate((p) => window.__grindTest.teleport({ x: p.x, z: p.z, y: p.y, air: false }),
    { x: L.x, z: L.z, y: parkHeight(L.x, L.z) })
await page.waitForFunction(() => {
    const d = window.__grindTest.deckPaint()[1]
    return d.op < 0.5
}, { timeout: 6000 })
    .then(() => r.check('the carved LAND word sits ON the station the bank loop pays, and wipes when ridden', true))
    .catch(() => r.check('the carved LAND word sits ON the station the bank loop pays, and wipes when ridden', false))
const st7 = await state()
r.check('the run is live and scoring after the bends', st7.phase === 'play' && Object.keys(st7.letters).length >= 2,
    `letters=${Object.keys(st7.letters).length}`)

// die for real (unfinished flip into concrete, the slice-16 slam) and restart:
// the fresh lease re-arms the SAME bent plates (same seed, same table).
let died = false, msg = null
for (let attempt = 0; attempt < 4 && !died; attempt++) {
    await page.evaluate(() => window.__grindTest.teleport({ x: 5, z: 7, y: -2.2, speed: 6, heading: 0, letters: { S: true, K: true, A: true, T: true, E: true }, gapDone: false }))
    await page.evaluate(() => { const g = window.__grindTest; g.press('Space'); setTimeout(() => g.release('Space'), 70) })
    await page.waitForFunction(() => window.__grindTest.state().air === true, null, { timeout: 4000 }).catch(() => {})
    await page.waitForFunction(() => { const s = window.__grindTest.state(); return s.air && s.vy <= -3 && s.y <= -1.55 }, null, { timeout: 4000 }).catch(() => {})
    await page.evaluate(() => { const g = window.__grindTest; g.press('ShiftLeft'); setTimeout(() => g.release('ShiftLeft'), 70) })
    died = await page.waitForFunction(() => {
        const s = window.__grindTest.state()
        return s.phase !== 'play' || (s.msg && /BAILED|SAVE/.test(s.msg))
    }, null, { timeout: 3000 }).then(() => true).catch(() => false)
    msg = await page.evaluate(() => window.__grindTest.state().msg)
}
r.check('an unfinished flip eats concrete — the run dies short (slam or kit-save, named)', died, `msg=${JSON.stringify(msg)}`)
await page.evaluate(() => window.__grindTest.start())
await page.waitForFunction(() => window.__grindTest.state().phase === 'play', null, { timeout: 8000 })
await page.waitForTimeout(250)
const pR = await paint()
r.check('restart is a fresh slate with the fan still bent: letters cleared, plates re-armed crisp at the table arcs',
    Object.keys((await state()).letters || {}).length <= 1 && pR.every((d, j) => d.op > 0.9
        && d.arc && d.arc.every((a, k) => Math.abs(a - W7[j].arc[k]) < 1e-4)),
    pR.map((d) => `${d.word}@${d.op}`).join(' '))

r.check('zero page errors across the whole drive', pageErrors === 0, `${pageErrors}`)

// showcase plates for the human eye: reload seed 7 so every word is crisp
// again, park the rider a readable stone's throw from the carved words (the
// bank radius is ~1 m, well short of these poses) and let the chase cam
// settle. LAND reads north-flowing with its rows fanning left with the
// landing carve; RAIL reads east out of the pipe with its rows fanning right.
await page.goto(`${BASE}?seed=7`, { waitUntil: 'load' })
await page.waitForFunction(() => !!window.__grindTest, { timeout: 15000 })
await page.keyboard.press('Space')
await page.waitForTimeout(400)
const SHOTS = [
    { name: 'land', x: L.x, z: L.z - 3.5, heading: Math.PI / 2 },
    { name: 'rail', x: -30.5, z: -2.7, heading: 0 },
]
for (const sh of SHOTS) {
    await page.evaluate((p) => window.__grindTest.teleport({ x: p.x, z: p.z, y: p.y, air: false, heading: p.heading }),
        { ...sh, y: parkHeight(sh.x, sh.z) })
    await page.waitForTimeout(1500)
    await page.screenshot({ path: `/tmp/forge/grindarc-${sh.name}.png` })
}
r.exit(browser)
