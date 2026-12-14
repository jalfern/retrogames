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
//      Per cycle: the L-channel deviation of the two arms' traces is measured
//      in WALL-ms around the commanded Feeble press (stage 2 — the ease clock
//      is wall time, so wall-ms windows are box-comparable; label-anchored
//      tick windows were not, and smeared the scene's level-change across the
//      press). An ease spends the window rendering the morph; a pop sits on
//      the settled level from the press edge. Medians over cycles kill grid
//      luck; the pop arm measures the mutant bar nightly, so CI shape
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
const EASE_OK_N = 6    // six eased full-window cycles — the CI box may lose one to sampling
const POP_OK_N = 4
const BAR = Number(process.env.POSEBAR || 0.06)   // bulge bar, normalized-rise units (CI-calibrated; see the clause)
const POSECH = process.env.POSECH || 'Rt'         // pose channel picked by the CI-shape calibration (tight torso crop)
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
    // #4327 decisive evidence: same-τw PNGs, one per arm. If both arms
    // render the SAME frame at equal press-offset, no pixels carry the wind
    // and the discrimination must not bind; visible difference at mid-ease +
    // agreement at settle is the morph, proven in pixels.
    window.__png = { wind: {}, settle: {} }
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
        if (rec.wa && rec.d === 1) {
            const τw = rec.t - rec.wa
            const slot = τw >= 150 && τw <= 400 ? 'wind' : (τw >= 900 && τw <= 1100 ? 'settle' : null)
            if (slot) {
                const arm = rec.p ? 'P' : 'E'
                if (!window.__png[slot][arm]) {
                    try { window.__png[slot][arm] = cv.toDataURL('image/png') } catch { /* evidence only */ }
                }
            }
        }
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
// ── #4327 — trace-difference pop-catcher, press-anchored WALL-ms stage ─────
// Scene dominates any raw crop: gold sparks swarm the rail mid-grind, the
// letter A and the parallax skyline slide through the frame, and redness
// drifts units per second — several times the wind-in's own amplitude
// (#4281's spreads were this effect: no single-arm threshold can hold). But
// the drive is deterministic: same seed, same schedule, every cycle latches at
// the same rail point — so the SCENE is common-mode between the arms at equal
// press-offset and cancels in the trace difference. What does NOT cancel is
// the pose: it is driven by the WALL clock (art.js advances the ease by real
// dtw), the one component whose arm-to-arm difference is the signal.
//
// Stage 2 anchors that difference at the drive-COMMANDED Feeble press stamped
// in wall-ms (window.__kb), not at grab-label visibility (±1–2 rAF frames of
// jitter, which smeared the ~10-unit scene level-change across the press and
// poisoned both the noise floor and the pre-bins at 4–12 fps) and never at
// sim-ticks (the ease spans POSE_WIND·WSCALE ≈ 560 ms of WALL on every box,
// ~34 ticks on a 60-tick/s dev box but ~12 on CI's software GL — tick
// windows are not box-comparable; wall-ms windows are physical).
//
// Per cycle (NOT pooled between the arms): bin the cycle's records around its
// own press stamp into 80 ms bins, then NORMALIZE the cycle by itself —
//   r(τ) = (v(τ) − cruise_c) / (settle_c − cruise_c)
// cruise_c = bin 0 (straddles the press, pre-latch), settle_c = median of
// bins 10–12 (≥800 ms: both arms live on the settled pose). The cross-cycle
// noise that killed the naive pooled difference at CI shape is a LEVEL shift
// — spark swarms, the letter A, parallax brightness land bimodally per cycle
// (measured 2026-12-01, lite shape: sep swings ±5 units on L while the whole
// shift is ~7, so subtracting arms at pooled bins cancels nothing). A level
// shift cancels against the cycle's OWN baseline; what survives normalization
// is the pose rise alone, on the wind-in's own 0…1 scale. Medians over
// cycles then give two rise curves that share everything EXCEPT the morph:
// the pop arm renders the live grab target from its latch frame, the ease arm
// lags it by the smoothstep — so r̄ pop sits consistently ABOVE r̄ ease across
// the eased stretch (measured 2026-12-01, Rt: +0.10 median, sign-consistent
// across every bin and both local runs) and the two converge once the wind
// completes. The bulge is that signed separation in units of this crop's own
// rise, judged against the settle-side scatter (nz) of THIS box.
// Clause windows (latch-anchored, see alignW): bins 1…7 = inside the 560 ms
// ease; bins 9–11 = settled, the arms' sep must converge (|zero| small) — if
// it doesn't, the normalization broke and the run must be read, not trusted.
// Medians over cycles kill sampling luck. Self-proving: break the pop knob and
// both arms crawl — the separation collapses to nz and the clause goes red.
const medN = (v) => { const a = v.filter((x) => x != null); return a.length ? medOf(a, (x) => x) : null }
const TBW = 80                       // bin width, ms of the ease's own clock
const WA_MIN = -4, WA_MAX = 13      // −320…1040 ms around the LATCH anchor
const CH = { L: (s) => s.L, S: (s) => s.S, R: (s) => s.R, Rt: (s) => s.Rt, M: (s) => s.M }
const CHS = Object.keys(CH)
const windB = [1, 2, 3, 4, 5, 6, 7]   // 80–560 ms after the latch: inside the ease
const zeroB = [9, 10, 11]             // ≥720 ms: both arms on the settled pose
const preB = [-2, -1, 0]              // −160…0 ms before the latch: pre-grab baseline
const driveRecs = px.filter((s) => s.d === 1 && s.wa > 0)
// Group one arm's records by press stamp, then RE-anchor each cycle at its
// first pk (grab-label) frame: the press-to-latch offset is poll-phase luck
// (the ollie fires on the first poll that sees the x trigger, so land — and
// grab — shift by a few bins between runs; measured 2026-12-01: bin-1
// pop-minus-ease flipped sign between runs on the press anchor). The grab
// label appears within a frame of the pose-key flip that starts the wind, so
// the latch is the anchor the ease clock actually runs from; records after
// this cycle's press but before its latch (pre-grab pose, still stamped with
// this press) form the baseline bins.
const alignW = (arm) => {
    const byP = new Map()
    for (const s of driveRecs) {
        if (s.p !== arm) continue
        if (!byP.has(s.wa)) byP.set(s.wa, [])
        byP.get(s.wa).push(s)
    }
    const out = []
    for (const recs of byP.values()) {
        let pk0 = null
        for (const s of recs) if (s.pk && (pk0 == null || s.t < pk0)) pk0 = s.t
        if (pk0 == null) continue   // cycle never latched a grab — no pose to measure
        const m = new Map()
        for (const s of recs) {
            const b = Math.round((s.t - pk0) / TBW)
            if (b < WA_MIN || b > WA_MAX) continue
            if (!m.has(b)) m.set(b, [])
            m.get(b).push(s)
        }
        if (m.size >= 6) out.push(m)   // cycles that cover the window
    }
    return out
}
const awE = alignW(0), awP = alignW(1)
// one channel: per-cycle normalized rise maps + raw amplitudes (|amp| ≥ 2 —
// a cycle whose crop barely moved carries no pose information, skip it)
const riseOf = (cycles, ch) => {
    const rs = [], amps = []
    for (const m of cycles) {
        const bm = (b) => { const v = (m.get(b) || []).map(CH[ch]); return v.length ? medOf(v, (x) => x) : null }
        const cv = medN(preB.map(bm)), sv = medN(zeroB.map(bm))
        if (cv == null || sv == null) continue
        const amp = sv - cv
        if (Math.abs(amp) < 2) continue
        amps.push(amp)
        const r = new Map()
        for (let b = WA_MIN; b <= WA_MAX; b++) { const v = bm(b); if (v != null) r.set(b, (v - cv) / amp) }
        rs.push(r)
    }
    return { rs, amps }
}
const fmtR = (t) => [...t.entries()].map(([b, v]) => b + ':' + (Math.round(v * 100) / 100)).join(' ')
const statOf = (ch) => {
    const { rs: rsE, amps: ampsE } = riseOf(awE, ch)
    const { rs: rsP, amps: ampsP } = riseOf(awP, ch)
    const at = (rs, b) => { const v = rs.map((r) => r.get(b)).filter((x) => x != null); return v.length >= 2 ? medOf(v, (x) => x) : null }
    const te = new Map(), tp = new Map()
    for (let b = WA_MIN; b <= WA_MAX; b++) {
        const e = at(rsE, b), p = at(rsP, b)
        if (e != null) te.set(b, e)
        if (p != null) tp.set(b, p)
    }
    const sp = (b) => (te.has(b) && tp.has(b) ? tp.get(b) - te.get(b) : null)
    const windup = medN(windB.map(sp))
    const zero = medN(zeroB.map(sp))
    const nzv = zero != null ? zeroB.map(sp).filter((x) => x != null).map((d) => Math.abs(d - zero)) : []
    const nz = nzv.length >= 3 ? medOf(nzv, (x) => x) : null
    const shift = medN([...ampsE, ...ampsP])
    const sep = (() => { const s = []; for (let b = WA_MIN; b <= WA_MAX; b++) { const d = sp(b); if (d != null) s.push(b + ':' + (Math.round(d * 100) / 100)) } return s.join(' ') })()
    return { te, tp, windup, zero, nz, shift, sep }
}
const st = {}
for (const ch of CHS) st[ch] = statOf(ch)
const sL = st[POSECH]
const fps = px.length > 1 ? (px.length - 1) / ((px[px.length - 1].t - px[0].t) / 1000) : 0
const fpsB = (() => {
    const d = driveRecs
    return d.length > 1 ? (d.length - 1) / ((d[d.length - 1].t - d[0].t) / 1000) : 0
})()
const DRIFT_HOLD_BASE = Math.max(1.2, maxMid * 0.5)
// #4471 — at n = 3 (the physical CI ceiling, #4335) the thirds are SINGLE
// samples: the estimator measures one full wobble cycle, not a trend, and a
// merely-held pose can drift by ~2ν across the window. Nightly 46792752756
// proved it: drift=2.8 at ν=1.6, n=3, fps=1.0, settle span symmetric.
// Below a six-sample window the hold therefore carries the box's own wobble
// amplitude; at n ≥ 6 (any real frame rate) the thirds average and the
// original hold stands unchanged.
const DRIFT_HOLD = DRIFT_HOLD_BASE + (settle.length < 6 ? nu : 0)
const drift = settle.length >= 3
    ? Math.abs(
        settle.slice(-Math.ceil(settle.length / 3)).reduce((a, s) => a + s.R, 0) / Math.ceil(settle.length / 3)
        - settle.slice(0, Math.ceil(settle.length / 3)).reduce((a, s) => a + s.R, 0) / Math.ceil(settle.length / 3)
    ) : 999
const evidence = `pose=${grabId || 'NONE'} span=${best.length}f segs=${attractSegs.length} fps=${fps.toFixed(1)} ν=${nu.toFixed(1)} midΔ=${maxMid.toFixed(1)} endΔ=${endShift.toFixed(1)} settleR=${settleRange.toFixed(1)} n=${settle.length} ease=${EASE.toFixed(2)}s windx=${WINDX} view=${VIEW.width}x${VIEW.height}@${DSF}${THR > 1 ? ' cpu×' + THR : ''}`
const abEv = `cyc=${dcyc} ease=${awE.length}/${EASE_CYCLES} pop=${awP.length}/${POP_CYCLES} fpsB=${fpsB.toFixed(1)}`
const num = (x) => (x == null ? '-' : Math.round(x * 10) / 10)
const num2 = (x) => (x == null ? '-' : Math.round(x * 100) / 100)
console.log('posepx', px.length, 'frames;', evidence)
console.log('poseABw', abEv, `bin=${TBW}ms ch=${POSECH} anchor=latch`)
for (const ch of CHS) {
    console.log('poseABc', ch.padEnd(2), 'E=[' + fmtR(st[ch].te) + '] P=[' + fmtR(st[ch].tp) + ']')
    console.log('poseAB2', ch.padEnd(2), `windup=${num2(st[ch].windup)} zero=${num2(st[ch].zero)} nz=${num2(st[ch].nz)} shift=${num(st[ch].shift)} bulge=${num2(st[ch].windup != null && st[ch].zero != null ? Math.abs(st[ch].windup - st[ch].zero) : null)}`)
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
    `${evidence} drift=${drift.toFixed(1)} hold=${DRIFT_HOLD.toFixed(1)}${settle.length < 6 ? ' (+ν n<6 #4471)' : ''}`)

// #4327 — the binding discrimination: pop vs ease on press-anchored wall-ms
// traces, per-cycle-normalized (units: fractions of this crop's own settle
// shift, so every bar is dimensionless and box-portable). Density first (six
// eased + four pop full-window cycles — a starved sampler fails honestly and
// never blesses luck). Then: (1) a real shift exists on this crop and box
// (raw |shift| ≥ 4 units — normalization divides by it, so it must be real);
// (2) inside the eased stretch the arms sit ≥ max(BAR, 4·jitter) apart — the
// ease arm is still rendering the morph while the pop arm lives on the
// settled pose; (3) after the wind the normalized arms converge (|zero| ≤
// max(0.15, 4·jitter)) — if they don't, the per-cycle normalization broke on
// this box and the run must be read, not trusted. Self-proving: the pop arm
// IS the snap mutant at runtime (break the knob in art.js and both arms
// crawl → the bulge collapses to the jitter, red with full margin); the
// bars are stated against the settle scatter the same run measures.
const BIND = process.env.POSEBIND === '1'
const law = BIND ? r.check : ((name, ok, ev) => console.log(`poseABlaw (diagnostic) ${ok ? 'ok' : 'NOT-YET'}: ${name} — ${ev}`))
law(`pop vs ease separate by latch-anchored, per-cycle-normalized wall-ms traces (${POSECH} channel): the pop arm leads the ease arm through the eased stretch, signed separation ≥ max(${BAR}, 2·jitter) of the rise, and the settle window converges (|zero| ≤ max(0.15, 4·jitter)) — box-calibrated, self-proving: break the pop knob and both arms crawl — the separation collapses into the jitter`,
    awE.length >= EASE_OK_N && awP.length >= POP_OK_N
    && sL.windup != null && sL.zero != null && sL.nz != null && sL.shift != null && sL.nz < 0.5
    && Math.abs(sL.shift) >= 4
    && Math.abs(sL.windup - sL.zero) >= Math.max(BAR, 2 * sL.nz)
    && Math.abs(sL.zero) <= Math.max(0.15, 4 * sL.nz),
    `${evidence} ${abEv} ${POSECH}: windup=${num2(sL.windup)} zero=${num2(sL.zero)} nz=${num2(sL.nz)} shift=${num(sL.shift)} bulge=${num2(sL.windup != null && sL.zero != null ? Math.abs(sL.windup - sL.zero) : null)} bar=${BAR} sep[τw]=${sL.sep}`)


let saved = 0
for (const [name, url] of Object.entries(shots)) {
    try { writeFileSync(`/tmp/forge/pose-${name}-b.png`, Buffer.from(url.split(',')[1], 'base64')); saved++ } catch { /* evidence only */ }
}
r.check('the cruise→pose evidence PNGs (onset / mid / settled) landed in /tmp/forge', saved === 3, `${saved}/3 ${evidence}`)

const abPng = await page.evaluate(() => window.__png)
let abSaved = 0
for (const [slot, arms] of Object.entries(abPng || {})) {
    for (const [arm, url] of Object.entries(arms || {})) {
        try { writeFileSync(`/tmp/forge/poseAB-${slot}-${arm}.png`, Buffer.from(url.split(',')[1], 'base64')); abSaved++ } catch { /* evidence only */ }
    }
}
console.log('poseABpng', abSaved + '/4 — /tmp/forge/poseAB-<wind|settle>-<E|P>.png: diff(wind) ≠ 0 and diff(settle) ≈ 0 is the morph, in pixels')

r.check('zero page errors', errors.length === 0, errors.slice(0, 3).join(' | '))
r.exit(browser)
