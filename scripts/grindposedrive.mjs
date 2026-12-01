// grindposedrive — #4080 item 6: the cruise→pose wind-in, PROVEN IN PIXELS.
// Slice 12 law-proved the ease per channel (poseSkater's numbers) but mid-ease
// frames were never capturable — a screenshot costs ~0.5 s and the ease is
// POSE_WIND (0.14 s). The better capture path has two halves:
//   1) sense canvas pixels INSIDE the page at rAF rate (the renderer carries
//      preserveDrawingBuffer — without it every readback is black, the js-dos
//      lesson), and
//   2) ?windx=4 — the DEV knob that stretches ONLY the presentation ease
//      (never the sim, never the clocks) so the wind-in spans visible frames
//      even on a saturated CI box.
// The subject is the attract's own RAIL loop (?style=4, zero input, seed-
// honest): the local dives to the plaza rail and rides a held Feeble — the
// pose-key change at the latch winds cruise→grind into the rig, and the ~4 s
// slide leaves a settle window no terrain can eat. Claims, against a skater-
// centred crop's redness (the rider's shirt is the crop's one loud colour):
//   light   — the crop reads light, not the black of a dead buffer,
//   ease    — crop content keeps re-shaping through the stretched wind after
//             the grab registers (a pop would already sit at the pose),
//   settles — then holds steady for the rest of the ride (a leak keeps moving),
// plus an air-grab ease bonus if a pop lands a grab on the way.
// Three PNGs (onset / mid / settled) land in /tmp/forge as the human pass.
// Windows are WORLD seconds (tick-anchored, never setTimeout floors); a
// starved sampler fails with its fps on the record, never blesses silence.
import { launch, openGame, Report, requireDevServer, opt, throttleCPU } from './lib/harness.mjs'
import { writeFileSync } from 'node:fs'

const BASE = process.env.GRIND_URL || `http://localhost:${process.env.DEV_PORT || 5173}/retrogames/grind-city`
const WINDX = 4   // capture scale: ease 0.14s → 0.56s, visible even at ~8 fps
// #4281 — the CI box renders GrindCity in software GL. Opened desktop-shaped
// (900×760 @ deviceScaleFactor 2 = 2.7 MP/frame) it starves to ~0.5 fps and
// the pixel arm never catches the wind-in. Heist's convention on that box:
// LITE = 640×426 at dsf 1 (~0.27 MP — a tenth of the raster), and the
// --throttle knob reproduces a saturated runner's frame pacing on a dev box.
const LITE = process.env.HEIST_LITE ? process.env.HEIST_LITE !== '0'
    : process.env.CI === 'true' || process.argv.includes('--lite')
const THR = Number(opt(process.argv, '--throttle', 1)) || 1
const VIEW = LITE ? { width: 640, height: 426 } : { width: 900, height: 760 }
const DSF = LITE ? 1 : 2
// A throttled repro box reaches the rail in slow motion; give it wall-room to
// finish the subject ride. Unthrottled (CI included) keeps the old ceiling.
const WAIT_CAP = THR > 1 ? 300000 : 170000
await requireDevServer(BASE)
const { POSE_WIND } = await import('../src/games/GrindCity/art.js')
const EASE = POSE_WIND * WINDX
const browser = await launch()
const page = await openGame(browser, { url: BASE + `?windx=${WINDX}&style=4`, hook: '__grindTest', wait: 500, viewport: VIEW, dsf: DSF })
if (THR > 1) await throttleCPU(page, THR)
const r = new Report('grindposedrive')
const errors = []
page.on('pageerror', (e) => errors.push(String(e)))

await page.evaluate((easeTicks) => {
    window.__px = []
    window.__shots = {}
    const cv = document.querySelector('canvas')
    const C = document.createElement('canvas'); C.width = 16; C.height = 12
    const g = C.getContext('2d', { willReadFrequently: true })
    const FF = document.createElement('canvas'); FF.width = 12; FF.height = 9
    const gf = FF.getContext('2d', { willReadFrequently: true })
    const stats = (ctx, w, h) => {
        const d = ctx.getImageData(0, 0, w, h).data
        let s = 0, m = 0, q = 0, rd = 0
        const n = d.length / 4
        for (let i = 0; i < d.length; i += 4) {
            const L = (d[i] + d[i + 1] + d[i + 2]) / 3
            s += L; q += L * L
            rd += d[i] - (d[i + 1] + d[i + 2]) / 2   // redness: the rider's shirt
            const mx = Math.max(d[i], d[i + 1], d[i + 2]); if (mx > m) m = mx
        }
        const mean = s / n
        return [mean, Math.sqrt(Math.max(0, q / n - mean * mean)), m, Math.round(rd / n * 10) / 10]
    }
    let shotMidAt = 0          // tick the mid shot was owed
    let rideEndK = 0
    let rodeRail = false       // a grind segment completed — the subject ride
    const step = () => {
        const s = window.__grindTest.state()
        const W = cv.width, H = cv.height
        // skater sits at ~(0.50, 0.47) under the chase cam — tight box
        const sx = Math.round(W * 0.43), sy = Math.round(H * 0.37)
        const sw = Math.round(W * 0.14), sh = Math.round(H * 0.20)
        g.drawImage(cv, sx, sy, sw, sh, 0, 0, 16, 12)
        gf.drawImage(cv, 0, 0, W, H, 0, 0, 12, 9)
        const [L, S, M, R] = stats(g, 16, 12)
        const pk = s.airGrab || s.railGrab || null
        const rec = { k: s.tick, a: !!s.air, pk, g: !!s.grinding, L: Math.round(L * 10) / 10, S: Math.round(S * 10) / 10, R, M, t: Math.round(performance.now()) }
        window.__px.push(rec)
        // shots ride the subject segment: the grind latch (rail pose winds in)
        if (rec.g) {
            if (!window.__shots.onset) {
                window.__shots.onset = cv.toDataURL('image/png')
                shotMidAt = rec.k + Math.round(easeTicks * 0.5)
            } else if (!window.__shots.mid && rec.k >= shotMidAt) {
                window.__shots.mid = cv.toDataURL('image/png')
            } else if (window.__shots.mid && !window.__shots.settled && rec.k >= shotMidAt + easeTicks + 30) {
                window.__shots.settled = cv.toDataURL('image/png')
            }
        }
        // stop once the RAIL ride (the subject) has finished and the camera settled
        if (rec.g) rideEndK = rec.k
        if (rideEndK && !rec.g && rec.k - rideEndK > 60) { rodeRail = true }
        if (rodeRail && rec.k - rideEndK > 120) { window.__pxdone = true; return }
        requestAnimationFrame(step)
    }
    requestAnimationFrame(step)
}, Math.round(EASE * 60))

let waited = 0
while (waited < WAIT_CAP) {   // the RAIL loop latches ~22 s world (~90 frames in); headroom for a starved box
    if (await page.evaluate(() => !!window.__pxdone)) break
    await page.waitForTimeout(500)
    waited += 500
}
const px = await page.evaluate(() => window.__px)
const shots = await page.evaluate(() => window.__shots)

// segments of the subject: continuous grind (the rail ride — ~4 s, a settle
// window no terrain can eat). The pose-key base→grind wind-in is the ease
// under test; the sub-latch Feeble hold (~27 ticks) and its release wind-back
// are excluded from the settle window (they are further legal pose changes,
// not leaks).
const segs = []
for (let i = 0; i < px.length; i++) {
    if (px[i].g) {
        let j = i
        while (j + 1 < px.length && px[j + 1].g) j++
        segs.push(px.slice(i, j + 1))
        i = j
    }
}
const best = segs.length ? segs.reduce((a, b) => (b.length > a.length ? b : a)) : []
const g0 = best.length ? best[0] : null
const grabId = best.length ? (best.find((s) => s.pk) || {}).pk || 'rail' : null
const endK = best.length ? best[best.length - 1].k : 0
// rolling noise floor: redness jitter of the cruise pose before the latch
const first = px.findIndex((s) => s.g)
const pre = px.filter((s, i) => i < first && !s.a && !s.g).slice(-14)
const nd = pre.slice(1).map((s, i) => Math.abs(s.R - pre[i].R)).sort((a, b) => a - b)
const nu = nd.length >= 6 ? nd[Math.floor(nd.length / 2)] : 2
const rel = (s) => (s.k - g0.k) / 60
const mid = best.filter((s) => rel(s) > EASE * 0.1 && rel(s) <= EASE * 0.9)
// settle: after the wind completes AND after the Feeble hold + its release
// wind-back (the last pk frame + EASE + margin), stop before the release
const lastPk = best.filter((s) => s.pk).pop()
const settleFrom = Math.max(EASE + 0.12, lastPk ? (lastPk.k - g0.k) / 60 + EASE + 0.25 : 0)
const settle = best.filter((s) => rel(s) >= settleFrom && s.k <= endK - 9)
const maxMid = mid.length ? Math.max(...mid.map((s) => Math.abs(s.R - g0.R))) : 0
const endShift = settle.length ? Math.abs(settle[settle.length - 1].R - g0.R) : 0
const settleRange = settle.length ? Math.max(...settle.map((s) => s.R)) - Math.min(...settle.map((s) => s.R)) : 999
// pop-catcher (#4281 re-tune): the old test asked the frame NEAREST HALF-WIND
// to sit away from both anchors — at the CI box's sparse sampling the grid
// lands wherever the catch-up cap puts it, and the shirt's redness is not
// monotone through the morph (it dips toward cruise while the knees wind, and
// the plaza's brick carries the crop on some seeds). Two honest nets replace
// it. (1) cruise vs settle must read apart by more than noise: a pop that the
// state-chain sees at the latch collapses totShift — except that the pixel
// chain lags state by ≤1 frame, so totShift alone can be fooled by a stale
// cruise-looking edge frame. (2) So the wind window is judged against the RAIL
// LEVEL (median just after the ease completes; settle itself carries a second
// offset — the Feeble releases before settle and the pose winds again): a pop
// parks every live mid frame at that level, while a real ease spends its mid
// window climbing toward it (the morph runs late — knees and lean before the
// shirt). Median over the live frames — one stale edge or one dip cannot flip
// it either way, and the CI grid always has ≥2 live frames in the window.
const settleMed = settle.length
    ? settle.slice().sort((a, b) => a.R - b.R)[Math.floor(settle.length / 2)].R
    : g0 ? g0.R : 0
const totShift = g0 ? Math.abs(settleMed - g0.R) : 0
const popFloor = Math.max(1.5, 2 * nu)
// net (2): the live mid window must still sit below the rail level it climbs to.
const midLive = mid.filter((s) => rel(s) >= EASE * 0.3)
const post = best.filter((s) => rel(s) > EASE && rel(s) <= EASE + 0.35)
const railRef = post.length >= 2
    ? post.slice().sort((a, b) => a.R - b.R)[Math.floor(post.length / 2)].R
    : settleMed
const railTot = g0 ? Math.abs(railRef - g0.R) : 0
const midAway = midLive.length
    ? midLive.map((s) => Math.abs(s.R - railRef)).sort((a, b) => a - b)[Math.floor(midLive.length / 2)]
    : 0
const awayFloor = Math.max(0.35 * railTot, 1.0 + nu)
const easeOk = maxMid > Math.max(2.0, 2.0 * nu) && totShift >= popFloor && midAway >= awayFloor
// drift test: a leak keeps TRAVELLING (systematic trend at the ease's own
// amplitude); a held pose merely wobbles around its settle point — the rail's
// balance wobble is symmetric, so thirds-means stay together.
const drift = settle.length >= 3
    ? Math.abs(
        settle.slice(-Math.ceil(settle.length / 3)).reduce((a, s) => a + s.R, 0) / Math.ceil(settle.length / 3)
        - settle.slice(0, Math.ceil(settle.length / 3)).reduce((a, s) => a + s.R, 0) / Math.ceil(settle.length / 3)
    ) : 999
const fps = px.length > 1 ? (px.length - 1) / ((px[px.length - 1].t - px[0].t) / 1000) : 0
// Warm-window fps (#4281): the whole-run average includes the first-paint
// stall (SwiftShader compiles the city's shaders on frame one), which is not
// the pace the sampler rides at. Report both; floor the span on the warm one.
const warm = px.filter((s) => s.k >= 60)
const fpsWarm = warm.length > 2 ? (warm.length - 1) / ((warm[warm.length - 1].t - warm[0].t) / 1000) : fps
// Span floor = what the laws consume at this box's granularity: mid ≥ 2,
// settle ≥ 4, onset + 2 transition frames = 8 — plus the ease's own frame
// cover. The old absolute 12 assumed ≥ 3 fps of REAL time; under the sim's
// 250 ms catch-up cap a saturated box renders at most 4 frames per sim
// second, so 12 was unreachable on the CI box regardless of windx (raising
// windx past ~4 would starve the settle window instead — the ride is ~2.5 s
// of sim time total).
const DRIFT_HOLD = Math.max(1.2, maxMid * 0.5)
const evidence = `pose=${grabId || 'NONE'} span=${best.length}f segs=${segs.length} fps=${fps.toFixed(1)} fpsWarm=${fpsWarm.toFixed(1)} ν=${nu.toFixed(1)} midΔ=${maxMid.toFixed(1)} endΔ=${endShift.toFixed(1)} settleR=${settleRange.toFixed(1)} n=${settle.length} ease=${EASE.toFixed(2)}s windx=${WINDX} view=${VIEW.width}x${VIEW.height}@${DSF}${THR > 1 ? ' cpu×' + THR : ''}`
console.log('posepx', px.length, 'frames;', evidence)

const litOk = best.length > 0 && best.every((s) => s.M > 16)
r.check('the crop senses light, not the black of a dead draw buffer (the pixel arm is alive)', litOk,
    `maxChannel ${best.length ? Math.max(...best.map((s) => s.M)) : 0} over ${best.length} pose frames`)

r.check(`the wind-in is real in pixels: mid-wind frames transient hard off the cruise pose (floor max(2.0,2ν)), cruise vs settle read apart by ≥ max(1.5,2ν), and the live wind window is still climbing (median distance from the rail level ≥ max(0.35·rail, 1+ν)) — a pop lands on the rail pose at the latch and fails one net or the other at any frame rate; ease=${EASE.toFixed(2)}s at windx=${WINDX})`,
    best.length >= Math.max(8, Math.ceil(fpsWarm * EASE)) && mid.length >= 2 && easeOk,
    `${evidence} tot=${totShift.toFixed(1)} popFloor=${popFloor.toFixed(1)} midAway=${midAway.toFixed(1)}/${awayFloor.toFixed(1)} railTot=${railTot.toFixed(1)}`)

r.check('…and settles: crop content holds on the library pose for the rest of the rail ride — no ease drift (wobble is symmetric, a leak is a trend)',
    settle.length >= 4 && drift <= DRIFT_HOLD,
    `${evidence} drift=${drift.toFixed(1)} hold=${DRIFT_HOLD.toFixed(1)}`)

let saved = 0
for (const [name, url] of Object.entries(shots)) {
    try { writeFileSync(`/tmp/forge/pose-${name}-b.png`, Buffer.from(url.split(',')[1], 'base64')); saved++ } catch { /* evidence only */ }
}
r.check('the cruise→pose evidence PNGs (onset / mid / settled) landed in /tmp/forge', saved === 3, `${saved}/3 ${evidence}`)

r.check('zero page errors', errors.length === 0, errors.slice(0, 3).join(' | '))
r.exit(browser)
