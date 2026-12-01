// grindposedrive — the cruise→pose wind-in, PROVEN IN PIXELS (#4080 item 6, A/B arm by #4327).
// Two subjects, one page, one seed:
//   A) the attract's own RAIL loop (?style=4, zero input, seed-honest) latches
//      the plaza rail and rides a held Feeble — the leg #4281/#4335 calibrated
//      at CI shape, kept verbatim: light (buffer alive), settles (no drift),
//      and three PNGs (onset / mid / settled) land in /tmp/forge.
//   B) #4327 — the pop-catcher's missing half. The anchor-between law on the
//      attract crop was grid-luck at 4 fps: real eases land midMin 0.3–1.4,
//      a snap lands 0–1.8 (issue #4281 evidence), so no threshold in that
//      domain separates. Instead the sensor runs BOTH arms itself: after the
//      attract ride, a real Space press starts a ?seed=7 run and a DEV drive
//      drops the skater onto the plaza rail (same point, same speed) — six
//      no-grab latches, then the shipped `wind` mutant becomes a runtime knob
//      (art.js setPosePop via __grindTest.windpop) and four more latches pop.
//      Per latch: normalize the redness/variance deviation from the settled
//      level over the eased window by that latch's own cruise→pose shift.
//      An ease spends the window travelling (≈0.3–0.6 of the shift at ANY
//      sampling phase — the window covers the rise itself); a pop sits on the
//      settled level from the first frame (≈ noise). Medians over latches kill
//      grid luck; the pop arm measures the mutant bar nightly, so CI shape
//      calibrates the separation itself — no Mac-only constant carries it.
// ?windx=4 stays: it stretches ONLY the presentation ease (never the sim,
// never the clocks) so the wind-in spans visible frames on a saturated box.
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
const EASE_CYCLES = 6
const POP_CYCLES = 4
const BAR = Number(process.env.POSEBAR || 0.22)   // normalized-transient bar, per latch
await requireDevServer(BASE)
const { POSE_WIND } = await import('../src/games/GrindCity/art.js')
const EASE = POSE_WIND * WINDX
const browser = await launch()
const page = await openGame(browser, { url: BASE + `?windx=${WINDX}&style=4&seed=7`, hook: '__grindTest', wait: 500, viewport: VIEW, dsf: DSF })
if (THR > 1) await throttleCPU(page, THR)
const r = new Report('grindposedrive')
const errors = []
page.on('pageerror', (e) => errors.push(String(e)))

// The plaza rail: a=(−14,−6)→b=(−4,2) @ y 0.72 (park.js). t=0.45 sits off both
// tips; dropping from 1.42 m straight above the rail line latches within two
// ticks (fall 0.5 m, window ±0.42 m, along-speed ≥1.6 ✓) — the DEV drop-in
// convention (#3289), no approach skating burned. 3.5 m/s keeps the ride ~2 s:
// a settle window (~2 s) twice the attract ride's CI ceiling.
await page.evaluate((easeTicks) => {
    window.__px = []
    window.__shots = {}
    const cv = document.querySelector('canvas')
    const C = document.createElement('canvas'); C.width = 16; C.height = 12
    const g = C.getContext('2d', { willReadFrequently: true })
    const gf = FF()
    function FF() { const c = document.createElement('canvas'); c.width = 12; c.height = 9; return c }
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
    // ── #4327 drive machine (phase B) ─────────────────────────────────────
    // state machine over sim ticks; only fires while __driveOn (node starts a
    // real run with Space, then arms it). Pop toggles between cycles — never
    // mid-latch — so every segment belongs wholly to one arm.
    window.__driveOn = false
    window.__d2 = false
    let dCyc = 0, dSub = 'idle', dSubK = 0, lastExitK = -100
    const DROP = { x: -9.5, z: -2.4, y: 1.42, heading: 0.675, speed: 3.5, vy: 0 }
    const drive = (s) => {
        if (!window.__driveOn) return
        const k = s.tick
        if (dSub === 'idle') {
            if (s.screen === 'play' && s.phase === 'play' && !s.a && !s.g && k - lastExitK > 34) {
                window.__grindTest.teleport(DROP); dSub = 'drop'; dSubK = k
            }
        } else if (dSub === 'drop') {
            if (s.g) {
                dSub = 'ride'; dSubK = k
                if (dCyc >= EASE_CYCLES) window.__grindTest.windpop(true)   // armed BEFORE the latch
            } else if (k - dSubK > 40) { dSub = 'idle'; lastExitK = k - 20 }
        } else if (dSub === 'ride') {
            if (!s.g) {
                dSub = 'idle'; lastExitK = k; dCyc++
                if (dCyc >= EASE_CYCLES + POP_CYCLES) window.__d2 = true
            }
        }
        window.__dcyc = dCyc
    }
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
        const rec = { k: s.tick, a: !!s.air, pk, g: !!s.grinding, L: Math.round(L * 10) / 10,
            S: Math.round(S * 10) / 10, R, M, d: window.__driveOn ? 1 : 0, p: window.__grindTest.windpop() ? 1 : 0,
            t: Math.round(performance.now()) }
        window.__px.push(rec)
        // shots ride the subject segment: the grind latch (rail pose winds in)
        if (rec.g && !window.__driveOn) {
            if (!window.__shots.onset) {
                window.__shots.onset = cv.toDataURL('image/png')
                shotMidAt = rec.k + Math.round(easeTicks * 0.5)
            } else if (!window.__shots.mid && rec.k >= shotMidAt) {
                window.__shots.mid = cv.toDataURL('image/png')
            } else if (window.__shots.mid && !window.__shots.settled && rec.k >= shotMidAt + easeTicks + 30) {
                window.__shots.settled = cv.toDataURL('image/png')
            }
        }
        // subject ride (phase A) done → node may start the run and arm phase B
        if (rec.g) rideEndK = rec.k
        if (rideEndK && !rec.g && rec.k - rideEndK > 60) { rodeRail = true }
        if (rodeRail && rec.k - rideEndK > 120 && !window.__phaseAdone) window.__phaseAdone = true
        drive(s)
        if (!window.__d2) requestAnimationFrame(step)
    }
    requestAnimationFrame(step)
}, Math.round(EASE * 60))

let waited = 0
while (waited < WAIT_CAP) {   // the RAIL loop latches ~22 s world (~90 frames in); headroom for a starved box
    if (await page.evaluate(() => !!window.__phaseAdone)) break
    await page.waitForTimeout(500)
    waited += 500
}
// Phase B: a real Space starts the seed=7 run, then the DEV drive runs the
// latches. The recorder never stopped, so both phases share one pixel clock.
await page.keyboard.press('Space')
try { await page.waitForFunction(() => window.__grindTest.state().screen === 'play', null, { timeout: 8000 }) } catch { /* law below reports it */ }
await page.evaluate(() => { window.__driveOn = true })
let waitedB = 0
const WAIT_CAP_B = (THR > 1 ? 300 : 200) * 1000
while (waitedB < WAIT_CAP_B) {
    if (await page.evaluate(() => !!window.__d2)) break
    await page.waitForTimeout(500)
    waitedB += 500
}
const px = await page.evaluate(() => window.__px)
const shots = await page.evaluate(() => window.__shots)
const dcyc = await page.evaluate(() => window.__dcyc || 0)

// segments: continuous grinds, split by phase (d) and arm (p).
const segments = (want) => {
    const out = []
    for (let i = 0; i < px.length; i++) {
        if (px[i].g && want(px[i])) {
            let j = i
            while (j + 1 < px.length && px[j + 1].g && want(px[j + 1])) j++
            out.push(px.slice(i, j + 1))
            i = j
        }
    }
    return out
}
const easeSegs = segments((s) => s.d === 1 && s.p === 0)
const popSegs = segments((s) => s.d === 1 && s.p === 1)
const attractSegs = segments((s) => s.d === 0)
const best = attractSegs.length ? attractSegs.reduce((a, b) => (b.length > a.length ? b : a)) : []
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
const medOf = (arr, f) => arr.map(f).slice().sort((a, b) => a - b)[Math.floor(arr.length / 2)]
// ── #4327 — per-latch normalized transient ────────────────────────────────
// For each drive latch: the eased window is the first EASE seconds after the
// first sample past the pre-latch cruise frames. A pop lands the pose on the
// first frame, so every window frame sits at the settled level (deviation ≈
// sampling noise); an ease spends the window travelling toward it (deviation
// ≈ a phase-dependent share of the full cruise→pose shift, ≥ ~0.25 of it at
// ANY grid phase — even the worst, where the first sample is a quarter-second
// into a 0.56 s wind). Both channels, per-latch medians: redness (the shirt)
// and luminance variance (the silhouette re-shaping), combined by max because
// one honest channel is enough for the transient to be real.
const latchStats = (seg) => {
    if (seg.length < 2) return null
    const gs = seg[0]
    const lastK = seg[seg.length - 1].k
    const st = seg.filter((s) => (s.k - gs.k) / 60 >= EASE + 0.12 && s.k <= lastK - 9)
    if (st.length < 2) return null
    const medR = medOf(st, (s) => s.R), medSV = medOf(st, (s) => s.S)
    const pr = px.filter((s) => s.k < gs.k && !s.g && !s.a && s.d === 1).slice(-4)
    if (pr.length < 2) return null
    const preR = medOf(pr, (s) => s.R), preS = medOf(pr, (s) => s.S)
    const from = pr[pr.length - 1].k + 1
    const win = seg.filter((s) => s.k >= from && s.k <= gs.k + Math.round(EASE * 60))
    if (!win.length) return null
    const tR = win.reduce((a, s) => a + Math.abs(s.R - medR), 0) / win.length / Math.max(0.5, Math.abs(medR - preR))
    const tS = win.reduce((a, s) => a + Math.abs(s.S - medSV), 0) / win.length / Math.max(0.5, Math.abs(medSV - preS))
    return { n: seg.length, ns: st.length, nR: Math.abs(medR - preR), tR: Math.round(tR * 100) / 100, tS: Math.round(tS * 100) / 100, TN: Math.round(Math.max(tR, tS) * 100) / 100 }
}
const easeStats = easeSegs.map(latchStats).filter(Boolean)
const popStats = popSegs.map(latchStats).filter(Boolean)
const medTNe = easeStats.length ? medOf(easeStats, (x) => x.TN) : -1
const medTNp = popStats.length ? medOf(popStats, (x) => x.TN) : -1
const medNR = easeStats.length ? medOf(easeStats, (x) => x.nR) : 0
const fps = px.length > 1 ? (px.length - 1) / ((px[px.length - 1].t - px[0].t) / 1000) : 0
const fpsB = (() => {
    const d = px.filter((s) => s.d === 1)
    return d.length > 1 ? (d.length - 1) / ((d[d.length - 1].t - d[0].t) / 1000) : 0
})()
const DRIFT_HOLD = Math.max(1.2, maxMid * 0.5)
const drift = settle.length >= 3
    ? Math.abs(
        settle.slice(-Math.ceil(settle.length / 3)).reduce((a, s) => a + s.R, 0) / Math.ceil(settle.length / 3)
        - settle.slice(0, Math.ceil(settle.length / 3)).reduce((a, s) => a + s.R, 0) / Math.ceil(settle.length / 3)
    ) : 999
const evidence = `pose=${grabId || 'NONE'} span=${best.length}f segs=${attractSegs.length} fps=${fps.toFixed(1)} ν=${nu.toFixed(1)} midΔ=${maxMid.toFixed(1)} endΔ=${endShift.toFixed(1)} settleR=${settleRange.toFixed(1)} n=${settle.length} ease=${EASE.toFixed(2)}s windx=${WINDX} view=${VIEW.width}x${VIEW.height}@${DSF}${THR > 1 ? ' cpu×' + THR : ''}`
const abEv = `cyc=${dcyc} ease=${easeStats.length}/${EASE_CYCLES} pop=${popStats.length}/${POP_CYCLES} fpsB=${fpsB.toFixed(1)}`
const tns = (arr) => arr.map((x) => x.TN).join(',')
console.log('posepx', px.length, 'frames;', evidence)
console.log('poseAB', abEv, `medTN_ease=${medTNe} medTN_pop=${medTNp} bar=${BAR} shiftR=${medNR.toFixed(1)}`,
    `[e:${tns(easeStats)}|p:${tns(popStats)}]`)

const litOk = best.length > 0 && best.every((s) => s.M > 16)
r.check('the crop senses light, not the black of a dead draw buffer (the pixel arm is alive)', litOk,
    `maxChannel ${best.length ? Math.max(...best.map((s) => s.M)) : 0} over ${best.length} pose frames`)

// Settles (attract subject, verbatim from #4080/#4281/#4335): after the wind
// and the Feeble hold + release wind-back, crop content holds — a leak keeps
// TRAVELLING (systematic trend at the ease's own amplitude); a held pose
// merely wobbles around its settle point, so thirds-means stay together.
// n floor 3 = the physical ceiling at the sim's 250 ms catch-up cap (#4335):
// ~0.9 s of window × 4 samples/sim-s = 3.6 samples on the CI box.
r.check('…and settles: crop content holds on the library pose for the rest of the rail ride — no ease drift (wobble is symmetric, a leak is a trend)',
    settle.length >= 3 && drift <= DRIFT_HOLD,
    `${evidence} drift=${drift.toFixed(1)} hold=${DRIFT_HOLD.toFixed(1)}`)

// #4327 — the A/B separation, replacing the anchor-between clause #4281 proved
// was grid-luck at 4–8 fps (real midMin 0.3–1.4 vs pop 0–1.8). Density is a
// precondition: six ease latches + four pop latches is ~26 s of world on any
// box that renders at all; a sampler that starves below it fails honestly
// instead of blessing coin flips. Pop arm ≤ bar/2 and separation ≥ max(0.6·bar,
// 1.5× the pop floor) means the SAME sensor on the SAME seed puts the two arms
// a measured, phase-independent distance apart — the mutant bar, run nightly.
r.check(`pop vs ease separates at this shape: six eased latches transients ≥ ${BAR} of their own cruise→pose shift, while the armed pop arm holds ≤ ${BAR / 2} (noise floor) and the medians sit ≥ max(${Math.round(BAR * 0.6 * 100) / 100}, 1.5×pop) apart — the wind-in cannot be a pop without collapsing the separation`,
    easeStats.length >= EASE_CYCLES && popStats.length >= POP_CYCLES
    && medTNe >= BAR && medTNp >= 0 && medTNp <= BAR / 2
    && medTNe - medTNp >= Math.max(BAR * 0.6, 1.5 * medTNp),
    `${evidence} ${abEv} medTN_ease=${medTNe} medTN_pop=${medTNp} bar=${BAR} shiftR=${medNR.toFixed(1)} sep=${(medTNe - medTNp).toFixed(2)} [e:${tns(easeStats)}|p:${tns(popStats)}]`)

let saved = 0
for (const [name, url] of Object.entries(shots)) {
    try { writeFileSync(`/tmp/forge/pose-${name}-b.png`, Buffer.from(url.split(',')[1], 'base64')); saved++ } catch { /* evidence only */ }
}
r.check('the cruise→pose evidence PNGs (onset / mid / settled) landed in /tmp/forge', saved === 3, `${saved}/3 ${evidence}`)

r.check('zero page errors', errors.length === 0, errors.slice(0, 3).join(' | '))
r.exit(browser)
