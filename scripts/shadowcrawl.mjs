// shadowcrawl — #3941 slice 105: the skate's shadow, audited IN MOTION.
// The QA pass (#4659) judged shadow quality from stills; its honest gap said
// "shadow-edge crawl under skate is judged from stills only (no motion audit)".
// Stills can't see crawl: texel-snap flicker is temporal — the shadow geometry
// is identical frame to frame, its EDGE pixels flip as the 512 map re-quantizes
// against a moving camera. This script measures exactly that, at the tier where
// the risk lives (?lite=1: dpr 1, MSAA off, 512 map):
//
//   1. run straight downhill (no steering) so the camera tracks a steady flow;
//   2. each drawn pair, find the horizontal shift dx that best aligns the
//      region (the ground's apparent flow speed) and keep the residual diff;
//   3. split the aligned residual by the darkness of the ALIGNED pixel:
//      shadow pixels (lum < DARK) vs the sunlit ground. Crawl is dark-edge
//      flicker, so it shows as dark residual OUTRUNNING light residual;
//   4. report the aligned residual split by darkness plus the shadow-AREA
//      wobble as motion telemetry — an honest measurement, not yet a law:
//      the desk audit found the dark channel is dominated by the rider's own
//      silhouette bobbing on the camera spring (see SC1's INFO line), so a
//      crawl verdict needs a projected-feet hook to isolate the shadow.
//
// Advisory by design (rule 6): a measured audit with recorded numbers, run at
// the desk with `npm run shadowcrawl`; its laws today cover the audit itself
// (clean GL readback, cruise-length sample, zero errors), not the crawl.
import { launch, openGame, Report, requireDevServer } from './lib/harness.mjs'

const BASE = process.env.GRIND_URL || `http://localhost:${process.env.DEV_PORT || 5173}/retrogames/grind-city`
const URL = BASE + (BASE.includes('?') ? '&' : '?') + 'lite=1'
await requireDevServer(URL)
const browser = await launch()
const page = await openGame(browser, { url: URL, hook: '__grindTest', wait: 400 })
const r = new Report('shadowcrawl')
const errors = []
page.on('pageerror', (e) => errors.push(String(e)))

// Start a run (real key) and let the rider fall: rAF drives, no contract step.
await page.keyboard.press('Space')
await page.waitForFunction(() => window.__grindTest.state().phase === 'play', null, { timeout: 8000 })
await page.evaluate(() => { window.__grindTest.teleport({ x: 5, z: 7, y: -2.2, speed: 9, heading: 0, letters: {}, gapDone: false }) })

const FRAMES = +(process.env.SC_FRAMES || 80)
const DARK = +(process.env.SC_DARK || 90)
const ratio = await page.evaluate(({ N, DARK }) => new Promise((resolve) => {
    // the DEV contract wraps canvas() into frame() (dataURL) — too heavy per
    // frame; the live GL context comes off the page's canvas element instead.
    const c = document.querySelector('canvas')
    const gl = c.getContext('webgl2') || c.getContext('webgl')
    if (!gl) { resolve({ err: 'no-gl' }); return }
    const W = Math.floor(c.width * 0.24), H = Math.floor(c.height * 0.26)
    const RX = Math.floor(c.width * 0.38), RY = Math.floor(c.height * 0.52)
    const SEE = 8
    const grab = () => {
        const b = new Uint8Array(W * H * 4)
        gl.readPixels(RX, c.height - RY - H, W, H, gl.RGBA, gl.UNSIGNED_BYTE, b)   // GL origin is bottom-left
        return b
    }
    const lumOf = (b, i) => 0.2126 * b[i] + 0.7152 * b[i + 1] + 0.0722 * b[i + 2]
    const ratioSum = (a, bb, dx) => {
        let dark = 0, light = 0, darkN = 0
        for (let y = 0; y < H; y += 2) {
            for (let x = 0; x < W; x += 2) {
                const xb = x + dx
                if (xb < 0 || xb >= W) continue
                const ia = (y * W + x) * 4, ib = (y * W + xb) * 4
                const d = Math.abs(lumOf(a, ia) - lumOf(bb, ib))
                if (lumOf(bb, ib) < DARK) { dark += d; darkN++ } else { light += d }
            }
        }
        const nD = darkN / 4 || 1, nL = ((W * H) / 4 - darkN / 4) || 1
        return { dark: dark / nD, light: light / nL, share: darkN / (W * H) }
    }
    const samples = []
    let prev = grab(), stall = 0
    const t0 = performance.now()
    const step = () => {
        // cruise-gate: while the run lives AND the rider rolls, the region is
        // pure ground+shadow; a dying run dims the canvas (the over-card veil)
        // and would flood the dark channel with UI, not texels.
        const st = window.__grindTest.state()
        const cur = st.phase === 'play' && st.speed > 3 ? grab() : null
        if (prev && cur) {
            let best = null, bestS = Infinity
            for (let dx = -SEE; dx <= SEE; dx++) {
                const s = ratioSum(prev, cur, dx)
                const tot = s.dark + s.light
                if (tot < bestS) { bestS = tot; best = s }
            }
            samples.push(best)
        }
        prev = cur
        stall = cur ? 0 : stall + 1
        if (samples.length < N && stall < 90 && performance.now() - t0 < 20000) requestAnimationFrame(step)
        else {
            const sorted = samples.map((s) => s.share).sort((a, b) => a - b)
            resolve({
                n: samples.length,
                darkRes: samples.reduce((a, s) => a + s.dark, 0) / samples.length,
                lightRes: samples.reduce((a, s) => a + s.light, 0) / samples.length,
                shareP95: sorted[Math.floor(sorted.length * 0.95)] || 0,
                shareP05: sorted[Math.floor(sorted.length * 0.05)] || 0,
                speed: window.__grindTest.state().speed,
            })
        }
    }
    requestAnimationFrame(step)
}), { N: FRAMES, DARK })

if (ratio.err) {
    r.check('SC0 shadow region sampled in motion', false, ratio.err)
} else {
    const crawRatio = ratio.darkRes / Math.max(ratio.lightRes, 0.01)
    const shareWob = ratio.shareP95 - ratio.shareP05
    // MEASUREMENT, not (yet) a law. Desk audit 2026-12-04, lite tier, several
    // runs: darkRes 15-18 vs lightRes 1.2-2.2 (ratio 8-12), area wobble ~0.03.
    // The dark channel is DOMINATED by the rider's own silhouette: the camera
    // spring bobs it vertically every frame, and a translation-aligned residual
    // reads that bob as change. A clean shadow-only reading needs a rider
    // screen-position hook (projected feet) to mask or lock onto — the next
    // step for this tool, and why the #4659 motion-gap below stays open.
    console.log(`  INFO  shadow-region motion telemetry: darkRes=${ratio.darkRes.toFixed(2)} lightRes=${ratio.lightRes.toFixed(2)} ratio=${crawRatio.toFixed(2)} darkShare wobble=${shareWob.toFixed(4)} n=${ratio.n} — dominated by rider-silhouette bob, not yet a crawl verdict (needs a projected-feet hook)`)
    r.check('SC1 the audit collected a cruise-length sample (n>=40 aligned pairs)',
        ratio.n >= 40, `n=${ratio.n}`)
}
r.check('SC3 zero page errors across the audit', errors.length === 0, errors.slice(0, 3).join(' | '))
r.exit(browser)
