// shadowcrawl — #3941 slices 105–106, 108: the skate's shadow, audited IN MOTION.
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
//      mostly shaded concrete (DARK=90 swept it in), and steep 3-D flow no
//      translation can align at all (residual ran 13–35 everywhere).
//   5. slice 108: the column was never the body. The rigBody() DEV view
//      projects the animated skater's whole joint chain (hips→crown, both
//      arms to the hand tips, both legs to the shoes, deck nose→tail), and
//      the mask becomes the UNION of world capsules over those joints —
//      a rig silhouette. A new drive leg ollies into a held Indy grab (real
//      A presses) and measures rider-luma pixels OUTSIDE the mask every
//      grab-pose frame — the bleed slice 106 admitted (limbs far out of the
//      column at the widest pose). FH4 (the coverage LAW) ships as INFO
//      this slice: see the FH4 note — the airborne camera needs render-
//      anchored projections before the law can be honest.
//
// Laws (slice 108 final set): SC1 sample length, FH1 hook sanity (red-proved
// by reverting the lateral axis in feet() — hw collapses toward the vanishing
// point), FH3 shadow-field band (red-proved by masking the shadow away —
// shareMed hits 0), SC3 zero page errors. FH2 "column runs cold" was retired
// by its own proof — see its note below; column temperature is INFO.
// FH4 (silhouette coverage at the grab pose) ships as MACHINERY + INFO this
// slice — the airborne camera domain needs render-anchored projections first;
// see the FH4 note block at the verdict for the full desk trail.
//
// Advisory by design (rule 6): a measured audit with recorded numbers, run at
// the desk with `npm run shadowcrawl`. FH3's ceilings are calibrated at the
// desk with an honest margin — the verdict is a band to catch regressions
// (a reintroduced texel crawl would blow past the ceiling, a dead shadow
// past the floor), not a promise of zero.
import { writeFileSync } from 'fs'
import { launch, openGame, Report, requireDevServer } from './lib/harness.mjs'

const BASE = process.env.GRIND_URL || `http://localhost:${process.env.DEV_PORT || 5173}/retrogames/grind-city`
const URL = BASE + (BASE.includes('?') ? '&' : '?') + 'lite=1'
await requireDevServer(URL)
const browser = await launch()
const page = await openGame(browser, { url: URL, hook: '__grindTest', wait: 400 })
const r = new Report('shadowcrawl')
const errors = []
page.on('pageerror', (e) => errors.push(String(e)))
if (process.env.SC_DEBUG_G) page.on('console', (m) => console.log('PAGE', m.text()))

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
// slice 108 — the rider-luma gate for the coverage count (FH4): a pixel is
// RIDER-LIKE when it is hotter than the sunlit concrete ceiling (RH) or more
// chromatic than concrete ever gets (SH — the orange hoodie / skin sit far
// above grey concrete's saturation). Calibrated at the desk (SC_RH/SC_SH),
// with the cruise leg's leakCol as the control: at the compact cruise pose
// the column already covers the body, so cruise leak is the floor of truth.
const RH = +(process.env.SC_RH || 130)
const SH = +(process.env.SC_SH || 0.38)
const NG = +(process.env.SC_GRAB_FRAMES || 18)
// MOT — the flow-mismatch floor of the leak count (see leakOf): must sit
// above the texel-crawl + parallax noise of static gold features and below
// the skin-vs-concrete step (~70). SC_MOT for the desk scan.
const MOT = +(process.env.SC_MOT || 50)
// ALIGN_MAX — the grab leg's align-fit ceiling, loose by design: the
// airborne camera changes the view between DRAWN frames (desk: light-only
// ground fit residual ~80 vs cruise ~14), so only catastrophic frames are
// refused. SC_ALIGN_MAX to scan.
const ALIGN_MAX = +(process.env.SC_ALIGN_MAX || 240)
// SC_DEBUG_SEG=1: per-segment removal table on the grab leg (calibration tool,
// printed, never legislated).
const DBG = process.env.SC_DEBUG_SEG === '1'
const DG = process.env.SC_DEBUG_G === '1'

const res = await page.evaluate(({ N, DARK, RH, SH, NG, MOT, ALIGN_MAX, DBG, DG, SC_DUMP }) => new Promise((resolve) => {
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
    const RY0 = c.height - RY - H
    const grab = () => {
        const b = new Uint8Array(W * H * 4)
        gl.readPixels(RX, RY0, W, H, gl.RGBA, gl.UNSIGNED_BYTE, b)   // GL origin is bottom-left
        return b
    }
    const lumOf = (b, i) => 0.2126 * b[i] + 0.7152 * b[i + 1] + 0.0722 * b[i + 2]
    // slice 108 — rider-luma tests. Saturation is the honest discriminator
    // the luma gate alone can't make: sunlit grey concrete can run hot, but
    // it never runs CHROMATIC; the hoodie/skin do.
    const riderish = (b, i) => {
        const r = b[i], g = b[i + 1], bb = b[i + 2]
        if (0.2126 * r + 0.7152 * g + 0.0722 * bb > RH) return true
        const mx = Math.max(r, g, bb)
        return mx > 40 && (mx - Math.min(r, g, bb)) / mx > SH
    }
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
                if (mask && mask(x, y)) continue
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
                if (!mask(x, y)) continue
                const xb = x + dx
                if (xb < 0 || xb >= W) continue
                dSum += Math.abs(lumOf(a, (y * W + x) * 4) - lumOf(bb, (yb * W + xb) * 4)); n++
            }
        }
        return { res: n ? dSum / n : 0, n }
    }
    const med = (arr) => { const s = [...arr].sort((a, b) => a - b); return s.length ? s[Math.floor(s.length / 2)] : 0 }
    // ── slice 108: the masks ───────────────────────────────────────────────
    // Column from feet(); silhouette = column ∪ world-capsules over rigBody().
    // Joint endpoints project NDC→region px (same transform as fBot/fTop);
    // world radii scale by pxW (device px per world metre at the rider).
    // Radii (metres, generous over the measured bodies: torso half-thick
    // ~0.11, limb half 0.05 + shoe/knee pads, dome r 0.128 incl. scale):
    const SEGS = [
        ['hip', 'chest', 0.14], ['chest', 'head', 0.11], ['head', 'crown', 0.13],
        ['shL', 'handL', 0.07], ['shR', 'handR', 0.07],
        ['hipL', 'kneeL', 0.10], ['kneeL', 'footL', 0.08],
        ['hipR', 'kneeR', 0.10], ['kneeR', 'footR', 0.08],
        ['nose', 'tail', 0.08],
    ]
    const n2p = (p) => [(p[0] + 1) / 2 * c.width - RX, (p[1] + 1) / 2 * c.height - RY0]
    const makeCol = (f, pxW) => {
        const fx = (f.dx + 1) / 2 * c.width - RX
        const fBot = (f.dy + 1) / 2 * c.height - RY0
        const fTop = (f.cy + 1) / 2 * c.height - RY0
        return { x: fx, hw: f.hw * c.width / 2 + 6, y0: fBot - pxW * 0.18, y1: fTop + pxW * 0.10 }
    }
    const colTest = (m) => (x, y) => Math.abs(x - m.x) <= m.hw && y >= m.y0 && y <= m.y1
    const distSeg = (x, y, ax, ay, bx, by) => {
        const vx = bx - ax, vy = by - ay
        const t = Math.max(0, Math.min(1, ((x - ax) * vx + (y - ay) * vy) / (vx * vx + vy * vy || 1)))
        return Math.hypot(x - (ax + t * vx), y - (ay + t * vy))
    }
    // build {col, segs} from the two hooks for this frame; null if feet not
    // seated. segs is null when the body view is off (sil == col then, an
    // honest degradation the FH4 seating clause counts against).
    const makeMasks = (f, pxW) => {
        const col = makeCol(f, pxW)
        // win = the BLEED BOX: ±0.55 m around the column edge and a hair
        // below its bottom — the reach of limbs and board ends past the
        // column, and nothing more. Leak is legislated INSIDE the box: the
        // claim is "the silhouette covers the rider", not "the plaza has no
        // gold paint" (the station letter and the word plates sit far out on
        // the lane — park.js LETTERS/PAINT_CANS — and no rider mask claims
        // them).
        const win = [col.x - (col.hw + 0.55 * pxW), col.x + (col.hw + 0.55 * pxW),
            col.y0 - 0.25 * pxW, col.y1 + 0.10 * pxW]
        const body = window.__grindTest.rigBody()
        let segs = null
        if (body.on && body.pts) {
            segs = []
            for (const [ka, kb, rr] of SEGS) {
                const pa = body.pts[ka], pb = body.pts[kb]
                if (!pa || !pb) { segs = null; break }
                const A = n2p(pa), B = n2p(pb)
                segs.push([A[0], A[1], B[0], B[1], rr * pxW + 2])
            }
        }
        return { col, segs, win, bodyOn: !!(body.on && segs) }
    }
    const colMaskFn = (m) => colTest(m.col)
    const silMaskFn = (m) => (x, y) => {
        if (colTest(m.col)(x, y)) return true
        if (m.segs) for (let i = 0; i < m.segs.length; i++) {
            const s = m.segs[i]
            if (distSeg(x, y, s[0], s[1], s[2], s[3]) <= s[4]) return true
        }
        return false
    }
    // leak: rider-luma pixels at STRIDE 1 outside a mask (the annulus ring
    // between two masks is thin; a stride-2 grid would miss it) THAT DID NOT
    // arrive with the ground flow — slice 108's MOT clause. Without it the
    // count measures the park, not the rider: the plaza carries permanent
    // chromatic geometry (the station's floating gold letter, the painted
    // gold word plates — park.js LETTERS/TOUR_LETTER_FLOAT) and those pixels
    // translate with the SAME ground shift the aligner just found, so a
    // static-in-world feature shows |Δlum| ≈ texel noise; a limb is pinned
    // to the camera, slides across the ground, and mismatches hard (skin
    // ~167 vs concrete ~95 at the lite tier). MOT absorbs the crawl + the
    // few-pixel parallax of near-ground plate edges.
    const leakOf = (a, b, dx, dy, maskFn, win) => {
        let n = 0, sx = 0, sy = 0
        let [wx0, wx1, wy0, wy1] = win || [-Infinity, Infinity, -Infinity, Infinity]
        if (win && a && b && dx !== 0 && dy !== 0) {
            // Airborne fix (desk dump, slice 108): the pixel pair is one
            // RENDERED frame apart while feet()/rigBody() project through the
            // LIVE camera — mid-pullback the live view sits ahead of the
            // rendered one, so both masks land ~a flow-shift in FRONT of the
            // drawn rider (capsules covered ground, leakSil ≡ leakCol). The
            // rendered→live camera delta tracks the ground flow itself, so
            // shift the mask window and every mask test along (dx,dy): the
            // column/capsule geometry then lands where the pixels actually
            // drew the rider (desk: drop 0% → measured).
            wx0 += dx; wx1 += dx; wy0 += dy; wy1 += dy
        }
        const mdx = win && a ? dx : 0, mdy = win && a ? dy : 0
        const mk = maskFn ? ((x, y) => maskFn(x - mdx, y - mdy)) : null
        for (let y = 0; y < H; y++) {
            if (y < wy0 || y > wy1) continue
            const yb = y - dy
            for (let x = 0; x < W; x++) {
                if (x < wx0 || x > wx1) continue
                if (mk && mk(x, y)) continue
                const xb = x - dx
                if (xb < 0 || xb >= W || yb < 0 || yb >= H) continue
                const i = (y * W + x) * 4
                if (!riderish(b, i)) continue
                if (Math.abs(lumOf(b, i) - lumOf(a, (yb * W + xb) * 4)) <= MOT) continue
                n++; sx += x; sy += y
            }
        }
        return { n, cx: n ? sx / n : -1, cy: n ? sy / n : -1 }
    }
    const align = (a, b, mask, lightOnly) => {
        let bx = 0, by = 0, bs = Infinity
        for (let dy = -36; dy <= 36; dy += 4) for (let dx = -48; dx <= 48; dx += 4) {
            const s = ratioSum(a, b, dx, dy, mask); const tot = lightOnly ? s.light : s.dark + s.light
            if (tot < bs) { bs = tot; bx = dx; by = dy }
        }
        for (let dy = by - 3; dy <= by + 3; dy++) for (let dx = bx - 3; dx <= bx + 3; dx++) {
            if (Math.abs(dx) > 52 || Math.abs(dy) > 39) continue
            const s = ratioSum(a, b, dx, dy, mask); const tot = lightOnly ? s.light : s.dark + s.light
            if (tot < bs) { bs = tot; bx = dx; by = dy }
        }
        return [bx, by, bs]
    }
    // ── phase A: the cruise leg (slices 105–106, plus slice-108 leak
    // control: at the compact cruise pose the leak outside column vs outside
    // silhouette is the truth baseline for RH/SH) ─────────────────────────────
    const samples = [], masked = [], cols = []
    const hook = { ok: 0, bad: 0, span: [], hw: [] }
    const hi = { ok: 0, bad: 0 }
    const cruiseLeak = { col: [], sil: [] }
    const dbgLines = []
    let DUMPIMG = SC_DUMP ? 0 : -1, dump = null
    let prev = grab(), prevMask = null, stall = 0, settle = 0
    const t0 = performance.now()
    const stepA = () => {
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
        let m = null
        if (rolling && settle > 16) {
            const f = window.__grindTest.feet()
            const finite = [f.dx, f.dy, f.cy, f.hw].every(Number.isFinite)
            const fx = (f.dx + 1) / 2 * c.width - RX
            const fBot = (f.dy + 1) / 2 * c.height - RY0
            const fTop = (f.cy + 1) / 2 * c.height - RY0
            if (f.on && finite && f.cy > f.dy && f.hw > 0
                && Math.abs(fx - W / 2) <= W / 2 + 40 && fBot > -40 && fBot < H + 40) {
                const pxW = Math.abs(fTop - fBot) / 1.16
                m = makeMasks(f, pxW)
                hook.ok++
                hook.span.push(f.cy - f.dy); hook.hw.push(f.hw)
            } else hook.bad++
        }
        if (prev && cur) {
            const [bx, by] = align(prev, cur)
            samples.push(ratioSum(prev, cur, bx, by, null))
            if (m) {
                cruiseLeak.col.push(leakOf(prev, cur, bx, by, colMaskFn(m), m.win))
                if (m.segs) cruiseLeak.sil.push(leakOf(prev, cur, bx, by, silMaskFn(m), m.win))
            }
            if (prevMask && m) {
                const cm = colMaskFn(m)
                const mm = ratioSum(prev, cur, bx, by, cm)
                masked.push(mm)                                        // both feet seated
                const col = colSum(prev, cur, bx, by, cm)
                if (col.n > 40) cols.push(col.res / Math.max(mm.light, 0.01))   // column vs open ground
            }
            if (st.speed > 7) { if (m) hi.ok++; else hi.bad++ }
        }
        prev = cur
        prevMask = m || prevMask
        stall = cur ? 0 : stall + 1
        if ((samples.length < N || !masked.length) && stall < 90 && performance.now() - t0 < 20000) requestAnimationFrame(stepA)
        else if (!(samples.length >= 40 && masked.length >= 30)) finish(false)
        else stepB()
    }
    // ── phase B: the GRAB leg (slice 108) — real A presses on the same flat
    // lane: ollie, then A again at t≈0.2 s latches a held Indy (the pose the
    // sim itself names; frames gate on state().air && state().airGrab).
    // Every grab-pose frame measures leakOut(column) vs leakOut(silhouette):
    // limbs (and the board ends) outside the column are the bleed FH4
    // legislates away. ─────────────────────────────────────────────────────────
    const G = { n: 0, ok: 0, bad: 0, askip: 0, bs: [], leakCol: [], leakSil: [], segDrop: DBG ? {} : null,
        silDark: [], silLight: [], silShare: [] }
    let settleB = 0, arm = -1, airFrames = 0
    let prevB = null
    const stepB = () => {
        window.__grindTest.teleport({ x: -2, z: 12, y: 0, speed: 9, heading: 0, letters: {}, gapDone: false })
        settleB = 0; arm = -1
        const t1 = performance.now()
        const step = () => {
            const st = window.__grindTest.state()
            const rolling = st.phase === 'play' && st.speed > 3
            if (rolling) settleB++
            if (settleB === 18) { window.__grindTest.press('Space'); arm = 0 }
            else if (arm === 0 && settleB > 20) { window.__grindTest.release('Space'); arm = 1 }
            else if (arm === 1 && !st.air) { /* waiting for the pop */ }
            else if (arm === 1 && st.air && st.vy < 5.5) { window.__grindTest.press('Space'); arm = 2 }
            if (DG && arm >= 1) dbgLines.push(`S ${Math.round(performance.now() - t1)} ${st.phase} x${st.x} air${st.air ? 1 : 0} ${st.airGrab || '-'} grind${st.grinding ? 1 : 0}`)
            if (st.air && st.airGrab) {
                const cur = grab()
                const f = window.__grindTest.feet()
                const seated = f.on && [f.dx, f.dy, f.cy, f.hw].every(Number.isFinite) && f.cy > f.dy && f.hw > 0
                if (seated) {
                    const pxW = Math.abs(((f.cy + 1) / 2 * c.height - RY0) - ((f.dy + 1) / 2 * c.height - RY0)) / 1.16
                    const m = makeMasks(f, pxW)
                    const pair = !!prevB
                    const settledG = G.ok >= 8   // first ~8 grab frames ride the pop's camera spring — feet()/rigBody() read LIVE matrices while readPixels sees the last RENDERED frame; during the spring the two disagree by tens of px (desk dump), so leak measurement starts after the spring damps.
                    if (pair && settledG) {
                        // Ground-only align fit: at a grab the rider holds a
                        // nearly FIXED screen position while the ground races
                        // — an unmasked search can "win" by aligning the big
                        // static body (dx≈0) and then calls every painted
                        // plate's flow-mismatch a leak (desk: dx collapsed
                        // 44→2). Fit on ground pixels only (the silhouette
                        // masked out), and refuse frames the translation
                        // cannot fit at all (mid-tilt: residual ceiling).
                        const fitG = m.bodyOn ? silMaskFn(m) : colMaskFn(m)
                        const [bx, by, bs] = align(prevB, cur, fitG, true)
                        G.bs.push(bs)
                        if (bs <= ALIGN_MAX) {
                        if (m.bodyOn) {
                            G.leakCol.push(leakOf(prevB, cur, bx, by, colMaskFn(m), m.win))
                            G.leakSil.push(leakOf(prevB, cur, bx, by, silMaskFn(m), m.win))
                            if (SC_DUMP && DUMPIMG === 0) {
                                DUMPIMG = 1
                                const cm = colMaskFn(m), sm = silMaskFn(m)
                                const px = new Uint8Array(W * H * 3)
                                for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
                                    const i = (y * W + x) * 4
                                    const L = Math.round(lumOf(cur, i))
                                    const o = (y * W + x) * 3
                                    const xb = x - bx, yb = y - by
                                    const flow = xb >= 0 && xb < W && yb >= 0 && yb < H
                                    const leak = flow && !cm(x, y) && x >= m.win[0] && x <= m.win[1] && y >= m.win[2] && y <= m.win[3] &&
                                        riderish(cur, i) &&
                                        Math.abs(lumOf(cur, i) - lumOf(prevB, (yb * W + xb) * 4)) > MOT
                                    px[o] = leak ? 235 : L
                                    px[o + 1] = !cm(x, y) && sm(x, y) ? 190 : L
                                    px[o + 2] = cm(x, y) ? 150 : L
                                }
                                dump = { px: Array.from(px), W, H, bx, by }
                            }
                            if (DBG && G.segDrop) {
                                for (let i = 0; i < SEGS.length; i++) {
                                    const drop = (x, y) => {
                                        if (colTest(m.col)(x, y)) return true
                                        for (let k = 0; k < m.segs.length; k++) {
                                            if (k === i) continue
                                            const s = m.segs[k]
                                            if (distSeg(x, y, s[0], s[1], s[2], s[3]) <= s[4]) return true
                                        }
                                        return false
                                    }
                                    G.segDrop[SEGS[i][0] + '-' + SEGS[i][1]] = (G.segDrop[SEGS[i][0] + '-' + SEGS[i][1]] || 0) + leakOf(prevB, cur, bx, by, drop, m.win).n
                                }
                            }
                        }
                        const s = ratioSum(prevB, cur, bx, by, silMaskFn(m))
                        G.silDark.push(s.dark); G.silLight.push(s.light); G.silShare.push(s.share)
                        } else G.askip++
                    }
                    if (m.bodyOn) G.ok++; else G.bad++
                    prevB = cur
                    airFrames++
                    if (G.leakCol.length >= NG) { window.__grindTest.release('Space'); finish(true); return }
                } else G.bad++
                stall = 0
            } else {
                prevB = null
                if (arm === 2) stall++
                else stall = 0
            }
            if (performance.now() - t1 < 9000 && stall < 60) requestAnimationFrame(step)
            else { window.__grindTest.release('Space'); finish(airFrames >= 5) }
        }
        requestAnimationFrame(step)
    }
    const finish = () => {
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
            dump,
            dbg: dbgLines,
            cruiseLeakColMed: med(cruiseLeak.col.map((l) => l.n)), cruiseLeakSilMed: med(cruiseLeak.sil.map((l) => l.n)),
            g: {
                ok: G.ok, bad: G.bad, askip: G.askip, airFrames,
                bsMed: med(G.bs), bsMax: G.bs.length ? Math.max(...G.bs) : 0,
                leakColMed: med(G.leakCol.map((l) => l.n)), leakSilMed: med(G.leakSil.map((l) => l.n)),
                leakSilMax: G.leakSil.length ? Math.max(...G.leakSil.map((l) => l.n)) : 0,
                leakColFrame: (() => {
                    if (!G.leakCol.length) return { n: 0, cx: -1, cy: -1 }
                    const s = [...G.leakCol].sort((a, b) => a.n - b.n)
                    return s[Math.floor(s.length / 2)]
                })(),
                segDrop: G.segDrop ? Object.fromEntries(Object.entries(G.segDrop).map((k) => [k[0], Math.round(k[1] / Math.max(airFrames, 1))])) : null,
                silDarkMed: med(G.silDark), silLightMed: med(G.silLight), silShareMed: med(G.silShare),
            },
        })
    }
    requestAnimationFrame(stepA)
}), { N: FRAMES, DARK, RH, SH, NG, MOT, ALIGN_MAX, DBG, DG, SC_DUMP: process.env.SC_DUMP === '1' })

// SC_DUMP=1 → write the annotated grab-pose frame (red = leak outside the
// column, green = silhouette-only coverage, blue = column) for desk review.
if (res && res.dump) {
    const { px, W, H } = res.dump
    const ppm = Buffer.alloc(15 + px.length)
    ppm.write(`P6\n${W} ${H}\n255\n`)
    Buffer.from(px).copy(ppm, 15)
    writeFileSync('/tmp/forge/leak.ppm', ppm)
    console.log(`  DUMP  /tmp/forge/leak.ppm (${W}x${H}, align dx=${res.dump.bx} dy=${res.dump.by}) — run: sips -s format png /tmp/forge/leak.ppm --out /tmp/forge/leak.png`)
}

if (DG && res.dbg) res.dbg.forEach((l) => console.log('DBG', l))
if (res.err) {
    r.check('SC0 shadow region sampled in motion', false, res.err)
} else {
    const crawRatio = res.darkRes / Math.max(res.lightRes, 0.01)
    const shareWob = res.shareP95 - res.shareP05
    // Slice 105's baseline, re-measured here under alignment 2D + DARK=60.
    // 105's record (darkRes 15–18, lightRes 1.2–2.2) came from DARK=90,
    // which counted the whole shaded plaza as "dark" — slice 106's desk work
    // CORRECTS its premise: at the drain the silhouette is bright and the
    // true shadow is ~1.6% of the region, not the dominant dark mass; on the
    // flat audit lane the dark population thins further, to ~0.6%.
    console.log(`  INFO  unmasked telemetry (aligned, DARK=${DARK}): darkRes=${res.darkRes.toFixed(2)} lightRes=${res.lightRes.toFixed(2)} ratio=${crawRatio.toFixed(2)} darkShare wobble=${shareWob.toFixed(4)} n=${res.n}`)
    r.check('SC1 the audit collected a cruise-length sample (n>=40 aligned pairs)',
        res.n >= 40, `n=${res.n}`)
    // FH1 — the feet hook carried the clean cruise: seated on ≥90% of pairs
    // after the spring settle, ≤10% misses while speed > 7 (the flowing
    // cruise — the only domain where a shadow reading is worth taking; the
    // zero-tolerance version proved flaky: transient crouch poses drop the
    // crown-gate once in ~80 frames with nothing wrong), a crown well above
    // the deck, and a half-width that holds: the lateral fix put an end to
    // the vanishing-point collapse (pre-fix the same cruise decayed
    // hw 0.056→0.017 — the red-proof below; post-fix it sits at 0.069).
    const seated = res.hookOk + res.hookBad > 0 ? res.hookOk / (res.hookOk + res.hookBad) : 0
    const hiRate = res.hiOk + res.hiBad > 0 ? res.hiOk / (res.hiOk + res.hiBad) : 0
    const hookSane = res.mN >= 30 && res.hiOk >= 30 && hiRate >= 0.9 && seated >= 0.9
        && res.spanMed > 0.05 && res.spanMed < 0.8 && res.hwMed > 0.02 && res.hwMed < 0.2
    r.check('FH1 feet() seated a plausible rider through the cruise (>=90% of pairs, <=10% misses at speed>7, steady span/hw)',
        hookSane, `mN=${res.mN} seated=${Math.round(seated * 100)}% hi=${Math.round(hiRate * 100)}% span=${res.spanMed.toFixed(3)} hw=${res.hwMed.toFixed(3)}`)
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
    console.log(`  INFO  rider-column temperature: colRes/ground=${res.colMed.toFixed(2)} over ${res.colN} pairs (domain telemetry only — FH2 retired, see note)`)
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
    const mRatio = res.mDarkRes / Math.max(res.mLightRes, 0.01)
    const mWob = res.mShareP95 - res.mShareP05
    r.check(`FH3 shadow-field band: masked dark/light residual <= ${MAX_RATIO}, area wobble <= ${MAX_WOB}, shadow present (shareMed >= ${MIN_SHARE})`,
        res.mN >= 30 && mRatio <= MAX_RATIO && mWob <= MAX_WOB && res.mShareMed >= MIN_SHARE,
        `masked darkRes=${res.mDarkRes.toFixed(2)} lightRes=${res.mLightRes.toFixed(2)} ratio=${mRatio.toFixed(2)} wob=${mWob.toFixed(4)} shareMed=${res.mShareMed.toFixed(3)} n=${res.mN}`)
    console.log(`  INFO  masked (shadow-only) telemetry: darkRes=${res.mDarkRes.toFixed(2)} lightRes=${res.mLightRes.toFixed(2)} ratio=${mRatio.toFixed(2)} shareMed=${res.mShareMed.toFixed(3)} area wobble=${mWob.toFixed(4)} n=${res.mN} — the regression verdict, with the rider column masked`)
    // slice 108 — the leak control on the cruise leg: at the compact pose the
    // column is nearly the whole body, so leak outside it is already small,
    // and the silhouette only trims what's left. If cruise leakCol were HUGE,
    // RH/SH would be catching ground, not limbs — this line is the witness
    // that the rider-luma gate is honest at this site (INFO by design; the
    // magnitude claim lives at the POSE where the body actually widens).
    console.log(`  INFO  cruise leak control (rider-luma px outside mask, RH=${RH} SH=${SH}): column=${res.cruiseLeakColMed} silhouette=${res.cruiseLeakSilMed}`)
    // FH4 — silhouette coverage on the grab pose. See the verdict block
    // below: the machinery shipped this slice, the LAW does not.
    const g = res.g
    const gSeated = g.ok + g.bad > 0 ? g.ok / (g.ok + g.bad) : 0
    // FH4 NOT LEGISLATED this slice — demoted to honest INFO (rule 6 spirit:
    // a law whose domain is not yet measurable cannot be honestly gated).
    // The desk trail (this lane, dumps + debug runs): the leak machinery
    // works on the ground (cruise control: rider-luma pixels outside the
    // mask fell 290 → ~1 once MOT + the bleed box rejected static gold), and
    // the grab leg drives a real Indy — but the AIRBORNE camera breaks the
    // translate-then-classify assumption slice 106 built cruise on:
    //   • the air-cam hold/tilt changes the view between consecutive DRAWN
    //     frames (ground flow collapses to ~1–3 px with residual ~80+, and
    //     no translation fits), so the flow clause has no honest vector;
    //   • feet()/rigBody() project LIVE matrices while readPixels sees the
    //     last RENDERED frame — mid-pullback the masks land in front of the
    //     drawn rider (sil collapse ≡ column, drop 0%);
    //   • the station's floating gold letter (park.js LETTERS A @ x5,z13 —
    //     one metre off the audit lane) shares the rider palette and rides
    //     the box corner at the end of the pose window.
    // Next slice (documented in the README honest gaps): anchor the views to
    // the RENDER frame (the game stamps feet()/rigBody() projections right
    // after camera.updateMatrixWorld in the loop), and re-legislate FH4 with
    // the mask pixel-true to the pixels it masks.
    const drop = g.leakColMed > 0 ? 1 - g.leakSilMed / g.leakColMed : 0
    console.log(`  INFO  grab-pose coverage telemetry (NOT a law yet): leak column=${g.leakColMed}px -> silhouette=${g.leakSilMed}px (drop=${Math.round(drop * 100)}%), n=${g.ok} seated=${Math.round(gSeated * 100)}% askip=${g.askip} bs=${g.bsMed.toFixed(0)}/${g.bsMax.toFixed(0)} — air-cam domain, see FH4 note; rig-silhouette machinery verified on the ground leg (cruise control above)`)
    if (DBG && g.segDrop) console.log('  INFO  per-segment removal (mean leak px if segment dropped): ' + JSON.stringify(g.segDrop))
    console.log(`  INFO  grab-pose telemetry under the silhouette (DARK=${DARK}): darkRes=${g.silDarkMed.toFixed(2)} lightRes=${g.silLightMed.toFixed(2)} shareMed=${g.silShareMed.toFixed(4)} — air at grab puts the shadow further below the board, so the share runs below the cruise field (INFO)`)
}
r.check('SC3 zero page errors across the audit', errors.length === 0, errors.slice(0, 3).join(' | '))
r.exit(browser)
