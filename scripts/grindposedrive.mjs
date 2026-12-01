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
const EASE_CYCLES = 10   // scheduled; the laws require ≥ 7 clean eased latches
const POP_CYCLES = 6     // scheduled; the laws require ≥ 4 clean pop latches
const EASE_OK_N = 7
const POP_OK_N = 4
const BAR = Number(process.env.POSEBAR || 0.2)   // bulge-to-shift bar
await requireDevServer(BASE)
const { POSE_WIND } = await import('../src/games/GrindCity/art.js')
const EASE = POSE_WIND * WINDX
const browser = await launch()
const page = await openGame(browser, { url: BASE + `?windx=${WINDX}&style=4&seed=7`, hook: '__grindTest', wait: 500, viewport: VIEW, dsf: DSF })
if (THR > 1) await throttleCPU(page, THR)
const r = new Report('grindposedrive')
const errors = []
page.on('pageerror', (e) => errors.push(String(e)))

// The plaza rail: a=(−14,−6)→b=(−4,2) @ y 0.72 (park.js). The DEV teleport
// puts the skater on the deck (its hook clears air, and the ground follower
// owns y), so the drive olliees like a player: drop at x=−11 heading 0, and
// Space fires at x≥−10.4 — the ~0.57 s hang peaks near x≈−9.3, two metres off
// both rail tips, where the perpendicular gap to the rail line is ≤0.3 m and
// vy≈0 puts the apex inside the ±0.42 m latch window (#3289 convention: the
// verbs still fire through real keys). 3.2 m/s keeps along-speed ≥1.6 and
// stretches the ride to ~2.6 s — a settle window (~1.9 s) twice the attract
// ride's CI ceiling.
await page.evaluate(([easeTicks, ECYC, PCYC]) => {
    window.__px = []
    window.__shots = {}
    const cv = document.querySelector('canvas')
    const C = document.createElement('canvas'); C.width = 16; C.height = 12
    const g = C.getContext('2d', { willReadFrequently: true })
    // #4327 tight torso crop for the A/B trace: the shirt owns the frame, the
    // letter A / spark pile / skyline stay outside it. Phase A's calibrated
    // laws (#4281/#4335) stay on the wide box above — the wide crop's scene
    // noise is what the issue's spreads were.
    const T2 = document.createElement('canvas'); T2.width = 16; T2.height = 12
    const gt = T2.getContext('2d', { willReadFrequently: true })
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
    // ── #4327 drive machine (phase B) ─────────────────────────────────────
    // state machine over sim ticks; only fires while __driveOn (node starts a
    // real run with Space, then arms it). Pop toggles at the cycle EDGE —
    // never mid-latch — so every segment belongs wholly to one arm.
    window.__driveOn = false
    window.__d2 = false
    window.__kb = 0
    let dCyc = 0, dSub = 'idle', dSubK = 0, spaceK = -1
    // Scheduling is blind (tick-clock), success is measured: a grind can open
    // and close BETWEEN polls on a saturated box, so the machine must never
    // depend on seeing a latch live. Each cycle: teleport onto the approach,
    // ollie on the x trigger (real key), press Feeble a fixed 40 ticks after
    // the ollie, and count the cycle when its time is up — whatever the
    // recorder captured decides the laws. 5 m/s keeps the ride long enough
    // (≈2.3 s) for a held-grab settle window, and the cycle fits in 4.2 s.
    const CYCLE_T = 250
    const drive = (s) => {
        if (!window.__driveOn) return
        const k = s.tick
        const GT = window.__grindTest
        if (dSub === 'idle') {
            if (s.screen === 'play' && s.phase === 'play' && k - dSubK > 40) {
                if (dCyc >= ECYC) GT.windpop(true)   // arm BEFORE this cycle's latch
                GT.teleport({ x: -11, z: -2, y: 0.05, heading: 0, speed: 5, vy: 0 })
                dSub = 'roll'; dSubK = k
            }
        } else if (dSub === 'roll') {
            if (s.g) { dSub = 'ride'; dSubK = k }                       // early latch: already on
            else if (!s.a && s.x >= -10.6 && k - dSubK > 4) { GT.press('Space'); spaceK = k; dSub = 'air' }
            else if (k - dSubK > 60) { dSub = 'idle'; dSubK = k - 6 }  // never left the deck
        } else if (dSub === 'air') {
            GT.release('Space')
            if (s.g) dSub = 'ride'
            else if (k - spaceK > 30) dSub = 'ride'                      // rolled through, watch for a late latch
        } else if (dSub === 'ride') {
            // #4327 stage 2: stamp the Feeble press in BOTH domains. The wind
            // clock (art.js) is WALL time, and the pk label's first visible
            // frame jitters ±1-2 rAF frames around the latch — so the A/B
            // windows must be wall-ms anchored at the commanded press, not
            // sim-ticks anchored at label visibility.
            if (spaceK > 0 && k - spaceK >= 40) { GT.press('KeyB'); window.__kb = Math.round(performance.now()); spaceK = -1 }   // Feeble, fixed offset from the ollie
            if (k - dSubK >= CYCLE_T - 60) { GT.release('KeyB'); GT.release('Space'); dSub = 'idle'; dSubK = k - 60; dCyc++
                if (dCyc >= ECYC + PCYC) window.__d2 = true }
        }
        window.__dcyc = dCyc
    }
    const step = () => {
        const s = window.__grindTest.state()
        const W = cv.width, H = cv.height
        // skater sits at ~(0.50, 0.47) under the chase cam — the #4281 box
        // (#4335-calibrated); the A/B trace-diff cancels the scene, no
        // re-cropping needed.
        const sx = Math.round(W * 0.43), sy = Math.round(H * 0.37)
        const sw = Math.round(W * 0.14), sh = Math.round(H * 0.20)
        g.drawImage(cv, sx, sy, sw, sh, 0, 0, 16, 12)
        gf.drawImage(cv, 0, 0, W, H, 0, 0, 12, 9)
        gt.drawImage(cv, Math.round(W * 0.475), Math.round(H * 0.415), Math.round(W * 0.05), Math.round(H * 0.075), 0, 0, 16, 12)
        const [L, S, M, R] = stats(g, 16, 12)
        const Rt = Math.round(stats(gt, 16, 12)[3] * 10) / 10
        const pk = s.airGrab || s.railGrab || null
        const rec = { k: s.tick, a: !!s.air, pk, g: !!s.grinding, x: s.x, L: Math.round(L * 10) / 10,
            S: Math.round(S * 10) / 10, R, Rt, M, d: window.__driveOn ? 1 : 0, p: window.__grindTest.windpop() ? 1 : 0,
            wa: window.__kb, t: Math.round(performance.now()) }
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
}, [Math.round(EASE * 60), EASE_CYCLES, POP_CYCLES])

let waited = 0
while (waited < WAIT_CAP) {   // the RAIL loop latches ~22 s world (~90 frames in); headroom for a starved box
    if (await page.evaluate(() => !!window.__phaseAdone)) break
    await page.waitForTimeout(500)
    waited += 500
}
// Phase B (#4327 A/B drive leg) is opt-in: POSEAB=1 (or --ab). The trace
// machinery is sound and the knob bites (grindcheck proves it), but the
// bulge-vs-jitter margin is still box-dependent — it must go green on the CI
// shape (dispatched nightly, #4313 recipe) before its r.check joins nightly,
// or this gate would freeze main exactly like #4281 did. Until then the leg
// runs diagnostic-only where it's asked for, and every run prints its numbers
// to the issue so CI-shape calibration data accumulates.
const AB = process.env.POSEAB === '1' || process.argv.includes('--ab')
if (AB) {
await page.keyboard.press('Space')
try { await page.waitForFunction(() => window.__grindTest.state().screen === 'play', null, { timeout: 8000 }) } catch { /* law below reports it */ }
await page.evaluate(() => { window.__driveOn = true })
let waitedB = 0
const WAIT_CAP_B = (THR > 1 ? 560 : 380) * 1000   // ~70 s world at CI's ~22 ticks/s ≈ 320 s wall + margin
while (waitedB < WAIT_CAP_B) {
    if (await page.evaluate(() => !!window.__d2)) break
    await page.waitForTimeout(500)
    waitedB += 500
}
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
// ── #4327 — trace-difference pop-catcher (the second channel is the pop arm) ──
// Scene dominates the raw crop: gold sparks swarm the rail mid-grind, the
// letter A and the parallax skyline slide through the frame, and redness
// drifts ±5 units per second — several times the wind-in's own amplitude
// (#4281's spreads were this effect: no single-arm threshold can hold). But
// the drive is deterministic: same seed, same schedule, every cycle latches at
// the same rail point and reaches 40 ticks after the ollie — so the SCENE is
// a common-mode signal at equal press-offset τ in both arms. Median the
// per-cycle frames into a per-arm trace R(τ) anchored at the grab press (first
// pk), subtract the arms: sparks, letters, drift, even the grind wobble all
// cancel, and what remains is the pose difference alone. A pop snaps the pose
// on the press edge → the two traces coincide everywhere (|sep| ≈ noise). An
// ease lags its arm by the wind-in curve → a bulge ≥ ~0.3 of the full shift
// sits inside τ∈[8, EASE], and ZERO after it. The zero-window clause also
// watches the cancellation itself: on a box where the scene fails to cancel,
// it goes red honestly instead of blessing luck. The pop-arm mutant bar is
// therefore measured nightly, at CI shape, on the shipped binary.
const ET = Math.round(EASE * 60)
// Render-grid jitter means cycles share almost no EXACT tick offsets — bin τ
// into 10-tick buckets (the wind is 34 ticks; 3-4 buckets across it keeps the
// shape) and median frames + cycles per bucket.
const TB = 10
const alignSegs = (segs) => {
    const out = []
    for (const sg of segs) {
        const fpk = (sg.find((s) => s.pk) || {}).k
        if (fpk == null) continue
        const m = new Map()
        for (const s of sg) { const τ = s.k - fpk; if (τ >= -40 && τ <= ET + 40) m.set(Math.round(τ / TB), s.Rt) }
        if (m.size >= 8) out.push(m)   // cycles that actually cover the window
    }
    return out
}
const alignE = alignSegs(easeSegs)
const alignP = alignSegs(popSegs)
const BMIN = -4, BMAX = Math.round(ET / TB) + 4
const traceOf = (arr) => {
    const t = new Map()
    for (let b = BMIN; b <= BMAX; b++) {
        const v = arr.map((m) => m.get(b)).filter((x) => x != null)
        if (v.length >= 2) t.set(b, medOf(v, (x) => x))
    }
    return t
}
const trE = traceOf(alignE), trP = traceOf(alignP)
const sepAt = (b) => (trE.has(b) && trP.has(b) ? trE.get(b) - trP.get(b) : null)
const medBin = (from, to) => {
    const v = []
    for (let b = from; b <= to; b++) { const d = sepAt(b); if (d != null) v.push(d) }
    return v.length >= 2 ? medOf(v, (x) => x) : null
}
const zero = medBin(Math.round((ET + 12) / TB), Math.round((ET + 40) / TB))   // both arms settled: scene residue
const windup = medBin(1, Math.round((ET - 4) / TB))                            // inside the eased stretch
// Empirical per-bin jitter: scatter of the settle-side separations around the
// zero level (pre-press bins too — both arms hold there). Every margin below
// is stated against THIS box's own noise, not a Mac-tuned constant.
const nzBins = []
for (let b = BMIN + 1; b <= -1; b++) nzBins.push(b)
for (let b = Math.round((ET + 12) / TB); b <= BMAX; b++) nzBins.push(b)
const nz = (() => {
    const v = nzBins.map(sepAt).filter((x) => x != null && zero != null).map((d) => Math.abs(d - zero))
    return v.length >= 3 ? medOf(v, (x) => x) : 999
})()
// Reference shift: the reach level-change measured across the press edge —
// the pop arm snaps it, the ease arm crawls it; both arms see the same scene
// at the same τ, so both measurements are valid and the median of whichever
// pair exists is the most stable one.
const lvl = (t, from, to) => { const v = []; for (let b = from; b <= to; b++) if (t.has(b)) v.push(t.get(b)); return v.length >= 2 ? medOf(v, (x) => x) : null }
const shiftOf = (t) => { const a = lvl(t, Math.round((ET + 12) / TB), BMAX), z = lvl(t, -3, -1); return a != null && z != null ? a - z : null }
const shifts = [shiftOf(trP), shiftOf(trE)].filter((x) => x != null)
const shiftRef = shifts.length ? medOf(shifts, (x) => x) : 0
const sepTrace = (() => { const s = []; for (let b = BMIN; b <= BMAX; b++) { const d = sepAt(b); if (d != null) s.push(b + ':' + (Math.round(d * 10) / 10)) } return s.join(' ') })()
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
const abEv = `cyc=${dcyc} ease=${alignE.length}/${EASE_CYCLES} pop=${alignP.length}/${POP_CYCLES} fpsB=${fpsB.toFixed(1)}`
const num = (x) => (x == null ? '-' : Math.round(x * 10) / 10)
console.log('posepx', px.length, 'frames;', evidence)
console.log('poseAB', abEv, `windup=${num(windup)} zero=${num(zero)} nz=${num(nz)} shiftRef=${num(shiftRef)} bulge=${num(windup != null && zero != null ? Math.abs(windup - zero) : null)} bar=${BAR}`,
    `sep[τ]=${sepTrace}`)

// ── #4327 stage 2 — press-anchored WALL-ms traces, every channel ─────────
// The wind clock is wall time (art.js advances the ease by real dtw), and the
// grab label's first visible frame jitters ±1–2 rAF frames around the latch —
// two reasons the tick-anchored windows above smear the 10-unit scene
// level-change across the press (the local runs' −3..−8 pre-bins). Anchoring
// at the drive-COMMANDED Feeble press (window.__kb, both arms identical
// schedule) in WALL ms makes the windows physical: the ease spans
// POSE_WIND·WSCALE ≈ 560 ms on every box, the latch follows the press within
// a frame, and approach/settle windows are honest on any sampler.
// Diagnostic dump — every channel's per-arm median trace, sep, and the four
// statistics; the CI-shape calibration run picks the channel and bars, and a
// follow-up promotes the winning channel's clause to binding.
const medN = (v) => (v.length ? medOf(v, (x) => x) : null)
const TBW = 80
const CH = { L: (s) => s.L, S: (s) => s.S, R: (s) => s.R, Rt: (s) => s.Rt, M: (s) => s.M }
const WA_MIN = -4, WA_MAX = 13   // −320…1040 ms around the press
const alignW = (segs) => {
    const out = []
    for (const sg of segs) {
        const m = {}
        for (const ch of Object.keys(CH)) m[ch] = new Map()
        let n = 0
        for (const s of sg) {
            if (!s.wa) continue
            const b = Math.round((s.t - s.wa) / TBW)
            if (b < WA_MIN || b > WA_MAX) continue
            for (const ch of Object.keys(CH)) m[ch].set(b, CH[ch](s))
            n++
        }
        if (n >= 8) out.push(m)
    }
    return out
}
const awE = alignW(easeSegs), awP = alignW(popSegs)
const trW = (arr, ch) => {
    const t = new Map()
    for (let b = WA_MIN; b <= WA_MAX; b++) {
        const v = arr.map((m) => m[ch].get(b)).filter((x) => x != null)
        if (v.length >= 2) t.set(b, medOf(v, (x) => x))
    }
    return t
}
const fmtT = (t) => [...t.entries()].map(([b, v]) => b + ':' + (Math.round(v * 10) / 10)).join(' ')
const windB = [1, 2, 3, 4, 5, 6, 7, 8]   // 80–640 ms ≈ inside the 560 ms ease
const zeroB = [9, 10, 11, 12]           // ≥720 ms: both arms settled
const apprB = [-4, -3, -2, -1]         // pre-press approach — must read ≈ zero
console.log('poseABw', `alignE=${awE.length} alignP=${awP.length} bin=${TBW}ms`)
for (const ch of Object.keys(CH)) {
    const te = trW(awE, ch), tp = trW(awP, ch)
    const sp = (b) => (te.has(b) && tp.has(b) ? te.get(b) - tp.get(b) : null)
    const wu = medN(windB.map(sp).filter((x) => x != null))
    const z = medN(zeroB.map(sp).filter((x) => x != null))
    const nzv = [...apprB, ...zeroB].map(sp).filter((x) => x != null && z != null).map((d) => Math.abs(d - z))
    const nzc = nzv.length >= 3 ? medOf(nzv, (x) => x) : null
    const lv = (t, bs) => medN(bs.map((b) => t.get(b)).filter((x) => x != null))
    const sh = medN([lv(te, zeroB) != null && lv(te, apprB) != null ? lv(te, zeroB) - lv(te, apprB) : null,
        lv(tp, zeroB) != null && lv(tp, apprB) != null ? lv(tp, zeroB) - lv(tp, apprB) : null])
    console.log('poseABc', ch.padEnd(2), 'E=[' + fmtT(te) + '] P=[' + fmtT(tp) + ']')
    console.log('poseAB2', ch.padEnd(2), `windup=${num(wu)} zero=${num(z)} nz=${num(nzc)} shift=${num(sh)} bulge=${num(wu != null && z != null ? Math.abs(wu - z) : null)}`)
}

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

// #4327 — the A/B trace separation, replacing the anchor-between clause
// #4281 proved was grid-luck at 4–8 fps (real midMin 0.3–1.4 vs pop 0–1.8).
// Density is a precondition (five eased + three pop full-window cycles is
// ~40 s of world; a starved sampler fails honestly, never blesses luck). The
// clauses: (1) a real level shift exists; (2) the two traces coincide after
// the wind — the scene really cancelled (if this clause is red, the box's
// frame schedule diverged and the run must be read, not trusted); (3) inside
// the eased stretch the traces sit ≥ BAR·shift apart — the ease arm lags the
// pop arm by the wind-in curve, and NO amount of grid luck can close that
// window, because the comparison is against a pop that already lives on this
// box's own frame grid. The mutant bar, measured nightly at CI shape.
if (AB) r.check(`pop vs ease separate by press-anchored trace difference: the wind-in bulge ≥ max(${BAR}·shift, 4·jitter) inside the eased stretch, both arms settle to one trace (|zero| ≤ max(0.25·shift, 4·jitter)) — box-calibrated, self-proving: a real ease bulges ≥ 2× the settle jitter it cannot hide in`,
    alignE.length >= EASE_OK_N && alignP.length >= POP_OK_N
    && Math.abs(shiftRef) >= 2
    && windup != null && zero != null && nz < 100
    && Math.abs(windup - zero) >= Math.max(BAR * Math.abs(shiftRef), 4 * nz)
    && Math.abs(zero) <= Math.max(0.25 * Math.abs(shiftRef), 4 * nz),
    `${evidence} ${abEv} windup=${num(windup)} zero=${num(zero)} nz=${num(nz)} shiftRef=${num(shiftRef)} bulge=${num(windup != null && zero != null ? Math.abs(windup - zero) : null)} bar=${BAR} sep[τ]=${sepTrace}`)

let saved = 0
for (const [name, url] of Object.entries(shots)) {
    try { writeFileSync(`/tmp/forge/pose-${name}-b.png`, Buffer.from(url.split(',')[1], 'base64')); saved++ } catch { /* evidence only */ }
}
r.check('the cruise→pose evidence PNGs (onset / mid / settled) landed in /tmp/forge', saved === 3, `${saved}/3 ${evidence}`)

r.check('zero page errors', errors.length === 0, errors.slice(0, 3).join(' | '))
r.exit(browser)
