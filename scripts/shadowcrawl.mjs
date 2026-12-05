// shadowcrawl — #3941 slices 105–106: the skate's shadow, audited IN MOTION.
// The QA pass (#4659) judged shadow quality from stills; its honest gap said
// "shadow-edge crawl under skate is judged from stills only (no motion audit)".
// Stills can't see crawl: texel-snap flicker is temporal — the shadow geometry
// is identical frame to frame, its EDGE pixels flip as the 512 map re-quantizes
// against a moving camera. This script measures exactly that, at the tier where
// the risk lives (?lite=1: dpr 1, MSAA off, 512 map):
//
//   1. run straight down a flat lane (no steering) so the camera tracks a
//      steady flow;
//   2. each drawn pair, find the shift (dx,dy) that best aligns the region
//      (the ground's apparent flow speed) and keep the residual diff;
//   3. split the aligned residual by the darkness of the ALIGNED pixel:
//      shadow pixels (lum < DARK) vs the sunlit ground. Crawl is dark-edge
//      flicker, so it shows as dark residual OUTRUNNING light residual;
//   4. slice 106: the game now says WHERE the rider is — the DEV contract's
//      feet() view (deck contact, helmet crown, lateral half-width, all
//      projected through the live camera). Each frame seats a rider-column
//      mask from it, and the masked pair is measured TWICE: unmasked (slice
//      105's reading) and masked (ground + shadow only). Desk work also
//      CORRECTED two of 105's premises at the drain site, then re-found the
//      tool's domain on the flat plaza (see SITE): the dark mass there was
//      mostly shaded concrete (DARK=90 swept it in), and translation cannot
//      align steep 3-D flow at all (residual ran 13–35 everywhere).
//
// Laws (slice 106 final set): SC1 sample length, FH1 hook sanity (red-proved
// by reverting the lateral axis in feet() — hw collapses toward the vanishing
// point), FH3 shadow-field band (red-proved by masking the shadow away —
// shareMed hits 0), SC3 zero page errors. FH2 "column runs cold" was retired
// by its own proof — see its note below; column temperature is INFO.
//
// Advisory by design (rule 6): a measured audit with recorded numbers, run at
// the desk with `npm run shadowcrawl`. FH3's ceilings are calibrated at the
// desk with an honest margin — the verdict is a band to catch regressions
// (a reintroduced texel crawl would blow past the ceiling, a dead shadow
// past the floor), not a promise of zero.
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
// SITE (slice 106 correction): the FLAT PLAZA lane z=12 heading +x, x −2→10
// — one foot of open concrete with every feature clear of the corridor (the
// south wall ends at x −4, the roof starts at z 14, the trench and secret bowl
// at z ≤ 10.5). Slice 105 audited the trench floor, and the desk numbers say
// why that was the wrong domain: aligned residual ran 13–35 EVERYWHERE there
// (dark 35 / light 13) — steep 3-D flow no translation can align, so every
// split read the flow, not the shadow.
await page.evaluate(() => { window.__grindTest.teleport({ x: -2, z: 12, y: 0, speed: 9, heading: 0, letters: {}, gapDone: false }) })

const FRAMES = +(process.env.SC_FRAMES || 80)
// DARK sits between true shadow (plaza measures ~40–60 at the lite tier) and
// shaded concrete (~70–90) or sunlit ground (>90). Slice 105 ran 90 — which
// swept the whole shaded plaza into the "dark" channel and reported the
// scene, not the shadow. Desk findings, flat site: true dark pixels are a
// thin band (the rider's cast shadow + seams), the rider silhouette is BRIGHT
// (orange hoodie, skin), and speed-9 flow on flat ground is alignable.
const DARK = +(process.env.SC_DARK || 60)
const MAX_RATIO = +(process.env.SC_MAX_RATIO || 4.0)   // FH3 ceilings, calibrated at the desk below
const MAX_WOB = +(process.env.SC_MAX_WOB || 0.05)      // (flat-lane field: ratio 2.85–3.03, wob 0.008,
const MIN_SHARE = +(process.env.SC_MIN_SHARE || 0.002)  //  shareMed ~0.006, col/ground 0.43–0.44)
const ratio = await page.evaluate(({ N, DARK }) => new Promise((resolve) => {
    // the DEV contract wraps canvas() into frame() (dataURL) — too heavy per
    // frame; the live GL context comes off the page's canvas element instead.
    const c = document.querySelector('canvas')
    const gl = c.getContext('webgl2') || c.getContext('webgl')
    if (!gl) { resolve({ err: 'no-gl' }); return }
    // Region: lower-centre, wide enough to hold the rider column, its cast
    // shadow and open ground around both. v105 sat at y 0.52–0.78 with the
    // OLD drain site's feet (~0.52 screen height) at its top edge; at the
    // flat lane the feet project lower (~0.62H, crown ~0.52H), so 0.44–0.78
    // keeps crown, feet and a strip of ground below the deck inside.
    const W = Math.floor(c.width * 0.32), H = Math.floor(c.height * 0.34)
    const RX = Math.floor(c.width * 0.30), RY = Math.floor(c.height * 0.44)
    const grab = () => {
        const b = new Uint8Array(W * H * 4)
        gl.readPixels(RX, c.height - RY - H, W, H, gl.RGBA, gl.UNSIGNED_BYTE, b)   // GL origin is bottom-left
        return b
    }
    const lumOf = (b, i) => 0.2126 * b[i] + 0.7152 * b[i + 1] + 0.0722 * b[i + 2]
    // mask: rider-column rect in readback coords ({x, y0, y1}, y grows UP out
    // of the region bottom) or null. Pixels inside leave BOTH channels.
    // dy: vertical alignment shift — slice 106 lets the feet hook feed the
    // camera's vertical motion to the aligner (slice 105 searched x only, so
    // every pitch/bob frame read as residual everywhere).
    const ratioSum = (a, bb, dx, dy, mask) => {
        let dark = 0, light = 0, darkN = 0, allN = 0
        for (let y = 0; y < H; y += 2) {
            const yb = y + dy
            if (yb < 0 || yb >= H) continue
            for (let x = 0; x < W; x += 2) {
                if (mask && Math.abs(x - mask.x) <= mask.hw && y >= mask.y0 && y <= mask.y1) continue
                const xb = x + dx
                if (xb < 0 || xb >= W) continue
                allN++
                const ia = (y * W + x) * 4, ib = (yb * W + xb) * 4
                const d = Math.abs(lumOf(a, ia) - lumOf(bb, ib))
                if (lumOf(bb, ib) < DARK) { dark += d; darkN++ } else { light += d }
            }
        }
        const nD = darkN / 4 || 1, nL = (allN / 4 - darkN / 4) || 1
        return { dark: dark / nD, light: light / nL, share: allN ? darkN / allN : 0 }
    }
    // ratioSum variant over ONLY the rider column (inside the mask) — the
    // before-mask view of the masked pixels, for the load-bearing law FH2.
    const colSum = (a, bb, dx, dy, mask) => {
        let dSum = 0, n = 0
        for (let y = 0; y < H; y += 2) {
            const yb = y + dy
            if (yb < 0 || yb >= H) continue
            for (let x = 0; x < W; x += 2) {
                if (!(Math.abs(x - mask.x) <= mask.hw && y >= mask.y0 && y <= mask.y1)) continue
                const xb = x + dx
                if (xb < 0 || xb >= W) continue
                dSum += Math.abs(lumOf(a, (y * W + x) * 4) - lumOf(bb, (yb * W + xb) * 4)); n++
            }
        }
        return { res: n ? dSum / n : 0, n }
    }
    const med = (arr) => { const s = [...arr].sort((a, b) => a - b); return s.length ? s[Math.floor(s.length / 2)] : 0 }
    const samples = [], masked = [], cols = []
    const hook = { ok: 0, bad: 0, span: [], hw: [] }
    const hi = { ok: 0, bad: 0 }
    let prev = grab(), prevMask = null, stall = 0, settle = 0
    const t0 = performance.now()
    const step = () => {
        // cruise-gate: while the run lives AND the rider rolls, the region is
        // pure ground+shadow; a dying run dims the canvas (the over-card veil)
        // and would flood the dark channel with UI, not texels. Slice 106
        // desk finding: down THE DRAIN at speed 9 the image flows 40+ px
        // across AND ~30 px down every frame (steep slope = real vertical
        // flow, not just bob) — v105's ±8 x-only search saturated at its
        // edge and misread unaligned scenery as crawl. Alignment is now 2D,
        // coarse-to-fine, and the gate waits out the teleport settle.
        const st = window.__grindTest.state()
        const rolling = st.phase === 'play' && st.speed > 3
        if (rolling) settle++
        // 16 frames, not 10: the feet dump shows the camera spring takes ~12
        // frames to settle behind a teleported rider (deck x NDC drifts 0.38→
        // 0.085 while it does), and every seat miss during that window was the
        // spring, not the hook.
        const cur = rolling && settle > 16 ? grab() : null
        let mask = null
        if (rolling && settle > 16) {
            const f = window.__grindTest.feet()
            const finite = [f.dx, f.dy, f.cy, f.hw].every(Number.isFinite)
            const fx = (f.dx + 1) / 2 * c.width - RX
            const fBot = (f.dy + 1) / 2 * c.height - (c.height - RY - H)
            const fTop = (f.cy + 1) / 2 * c.height - (c.height - RY - H)
            if (f.on && finite && f.cy > f.dy && f.hw > 0
                && Math.abs(fx - W / 2) <= W / 2 + 40 && fBot > -40 && fBot < H + 40) {
                const pxW = Math.abs(fTop - fBot) / 1.16      // device px per world metre at the rider
                mask = { x: fx, hw: f.hw * c.width / 2 + 6, y0: fBot - pxW * 0.18, y1: fTop + pxW * 0.10 }
                hook.ok++
                hook.span.push(f.cy - f.dy); hook.hw.push(f.hw)
            } else hook.bad++
        }
        if (prev && cur) {
            let bx = 0, by = 0, bs = Infinity
            for (let dy = -36; dy <= 36; dy += 4) for (let dx = -48; dx <= 48; dx += 4) {
                const s = ratioSum(prev, cur, dx, dy, null); const tot = s.dark + s.light
                if (tot < bs) { bs = tot; bx = dx; by = dy }
            }
            for (let dy = by - 3; dy <= by + 3; dy++) for (let dx = bx - 3; dx <= bx + 3; dx++) {
                if (Math.abs(dx) > 52 || Math.abs(dy) > 39) continue
                const s = ratioSum(prev, cur, dx, dy, null); const tot = s.dark + s.light
                if (tot < bs) { bs = tot; bx = dx; by = dy }
            }
            samples.push(ratioSum(prev, cur, bx, by, null))
            if (prevMask && mask) {
                const m = ratioSum(prev, cur, bx, by, mask)
                masked.push(m)                                        // both feet seated
                const col = colSum(prev, cur, bx, by, mask)
                if (col.n > 40) cols.push(col.res / Math.max(m.light, 0.01))   // column vs open ground
            }
            if (st.speed > 7) { if (mask) hi.ok++; else hi.bad++ }
        }
        prev = cur
        prevMask = mask || prevMask
        stall = cur ? 0 : stall + 1
        if ((samples.length < N || !masked.length) && stall < 90 && performance.now() - t0 < 20000) requestAnimationFrame(step)
        else {
            const sorted = samples.map((s) => s.share).sort((a, b) => a - b)
            const mSorted = masked.map((s) => s.share).sort((a, b) => a - b)
            resolve({
                n: samples.length,
                darkRes: samples.reduce((a, s) => a + s.dark, 0) / samples.length,
                lightRes: samples.reduce((a, s) => a + s.light, 0) / samples.length,
                shareP95: sorted[Math.floor(sorted.length * 0.95)] || 0,
                shareP05: sorted[Math.floor(sorted.length * 0.05)] || 0,
                speed: window.__grindTest.state().speed,
                mN: masked.length,
                mDarkRes: masked.length ? masked.reduce((a, s) => a + s.dark, 0) / masked.length : 0,
                mLightRes: masked.length ? masked.reduce((a, s) => a + s.light, 0) / masked.length : 0,
                mShareMed: med(masked.map((s) => s.share)),
                uShareMed: med(samples.map((s) => s.share)),
                mShareP95: mSorted.length ? mSorted[Math.floor(mSorted.length * 0.95)] : 0,
                mShareP05: mSorted.length ? mSorted[Math.floor(mSorted.length * 0.05)] : 0,
                hookOk: hook.ok, hookBad: hook.bad, hiOk: hi.ok, hiBad: hi.bad,
                colMed: med(cols.map((v) => v)), colN: cols.length,
                spanMed: med(hook.span), hwMed: med(hook.hw),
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
    // Slice 105's baseline, re-measured here under alignment 2D + DARK=60.
    // 105's record (darkRes 15–18, lightRes 1.2–2.2) came from DARK=90,
    // which counted the whole shaded plaza as "dark" — slice 106's desk work
    // CORRECTS its premise: at the drain the silhouette is bright and the
    // true shadow is ~1.6% of the region, not the dominant dark mass; on the
    // flat audit lane the dark population thins further, to ~0.6%.
    console.log(`  INFO  unmasked telemetry (aligned, DARK=${DARK}): darkRes=${ratio.darkRes.toFixed(2)} lightRes=${ratio.lightRes.toFixed(2)} ratio=${crawRatio.toFixed(2)} darkShare wobble=${shareWob.toFixed(4)} n=${ratio.n}`)
    r.check('SC1 the audit collected a cruise-length sample (n>=40 aligned pairs)',
        ratio.n >= 40, `n=${ratio.n}`)
    // FH1 — the feet hook carried the clean cruise: seated on ≥90% of pairs
    // after the spring settle, ≤10% misses while speed > 7 (the flowing
    // cruise — the only domain where a shadow reading is worth taking; the
    // zero-tolerance version proved flaky: transient crouch poses drop the
    // crown-gate once in ~80 frames with nothing wrong), a crown well above
    // the deck, and a half-width that holds: the lateral fix put an end to
    // the vanishing-point collapse (pre-fix the same cruise decayed
    // hw 0.056→0.017 — the red-proof below; post-fix it sits at 0.069).
    const seated = ratio.hookOk + ratio.hookBad > 0 ? ratio.hookOk / (ratio.hookOk + ratio.hookBad) : 0
    const hiRate = ratio.hiOk + ratio.hiBad > 0 ? ratio.hiOk / (ratio.hiOk + ratio.hiBad) : 0
    const hookSane = ratio.mN >= 30 && ratio.hiOk >= 30 && hiRate >= 0.9 && seated >= 0.9
        && ratio.spanMed > 0.05 && ratio.spanMed < 0.8 && ratio.hwMed > 0.02 && ratio.hwMed < 0.2
    r.check('FH1 feet() seated a plausible rider through the cruise (>=90% of pairs, <=10% misses at speed>7, steady span/hw)',
        hookSane, `mN=${ratio.mN} seated=${Math.round(seated * 100)}% hi=${Math.round(hiRate * 100)}% span=${ratio.spanMed.toFixed(3)} hw=${ratio.hwMed.toFixed(3)}`)
    // FH2 RETIRED by its own proof (desk, this lane): the column temperature
    // it legislated cannot be falsified at a flat site — the plaza reads cold
    // wherever the mask sits: on the rider 0.42, 60px off the rider on smooth
    // concrete 0.18 (COLDER than the rider — texture-poor ground has almost no
    // residual to align), so the ≤0.7 ceiling never separates a placed mask
    // from a drifted one. Only swallowing the whole region flipped it, which is
    // degeneracy the FH3 floor already owns. A law no honest mutation of the
    // thing it claims to guard can flip is theatre, so column temperature is
    // demoted to INFO (it still earns its keep as DOMAIN telemetry: drain 0.8
    // vs plaza 0.42 is what found slice 105's wrong site), and the load-
    // bearing pair is FH1 (is the hook sane — red-proof: revert the lateral
    // axis in feet()) + FH3 (is the shadow field in band — red-proof: mask
    // the column away and shareMed hits 0).
    console.log(`  INFO  rider-column temperature: colRes/ground=${ratio.colMed.toFixed(2)} over ${ratio.colN} pairs (domain telemetry only — FH2 retired, see note)`)
    // FH3 — the regression verdict on the shadow field, in a BAND. With the
    // column masked at DARK=60 the dark channel is the true shadow (shareMed
    // ~0.006 — thin, honest, and present: the floor catches a broken/darkened
    // light rig). Crawl is dark-edge flicker, so a reintroduced texel crawl
    // (map-offset jitter, snapped reprojection) pushes darkRes past the
    // ceiling; the area wobble ceiling catches a shadow resizing/flickering
    // as a whole. Desk calibration (this lane, repeat runs): ratio 2.85–3.03,
    // wob 0.008 — ceilings at 4.0/0.05, a ~30%/6x honest margin. An absolute
    // zero-crawl claim is NOT made — the shadow population is ~0.6% of the
    // region, which the README states.
    const mRatio = ratio.mDarkRes / Math.max(ratio.mLightRes, 0.01)
    const mWob = ratio.mShareP95 - ratio.mShareP05
    r.check(`FH3 shadow-field band: masked dark/light residual <= ${MAX_RATIO}, area wobble <= ${MAX_WOB}, shadow present (shareMed >= ${MIN_SHARE})`,
        ratio.mN >= 30 && mRatio <= MAX_RATIO && mWob <= MAX_WOB && ratio.mShareMed >= MIN_SHARE,
        `masked darkRes=${ratio.mDarkRes.toFixed(2)} lightRes=${ratio.mLightRes.toFixed(2)} ratio=${mRatio.toFixed(2)} wob=${mWob.toFixed(4)} shareMed=${ratio.mShareMed.toFixed(3)} n=${ratio.mN}`)
    console.log(`  INFO  masked (shadow-only) telemetry: darkRes=${ratio.mDarkRes.toFixed(2)} lightRes=${ratio.mLightRes.toFixed(2)} ratio=${mRatio.toFixed(2)} shareMed=${ratio.mShareMed.toFixed(3)} area wobble=${mWob.toFixed(4)} n=${ratio.mN} — the regression verdict, with the rider column masked`)
}
r.check('SC3 zero page errors across the audit', errors.length === 0, errors.slice(0, 3).join(' | '))
r.exit(browser)
