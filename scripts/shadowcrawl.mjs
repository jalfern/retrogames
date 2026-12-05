// shadowcrawl — #3941 slices 105–106, 108–109: the skate's shadow, audited IN MOTION.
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
//      column at the widest pose).
//   6. slice 109: the views became RENDER-ANCHORED — feet()/rigBody() now
//      hand back projections stamped right after renderer.render, the exact
//      matrices (camera + bone chain) that produced the pixels the readback
//      sees. The mask-shift compensation slice 108 needed to fake this is
//      demoted to a desk A/B knob (SC_SHIFT_MASK=1 restores it), the grab
//      window moved so the station's gold letter (park.js LETTERS A @ x5,
//      z13) never enters the bleed box. The ground-domain cleanliness these
//      fixes achieve stands as the new LAW FH5; FH4 (grab-pose coverage) is
//      measured INFO with a specific, named residue (side-cam limb tips).
//   7. slice 110: FH4 is LEGISLATED. Full-frame truth at the grab pose
//      named the real contaminants — NOT limb geometry: the replay ghost
//      (a second rider; auditNoGhost now silences it for the audit), the
//      brown bowl wall and painted plates passing the saturation gate
//      (riderish gained a warmth clause R−G>45: skin ~50, hoodie ~160,
//      wall ~25, yellow wheels ~30), distant sky the ground-fit cannot
//      flow (feet().horizon stamp clips the bleed window), and a bleed
//      annulus wider than any limb reach (0.55→0.35 m). The audit views
//      were still fixed at the tip level: projectRigBody now derives hand/
//      foot/crown tips from the SKATER'S OWN SKINNED VERTICES (the GPU's
//      exact per-vertex blend at the stamped frame, argmax distance from
//      the joint) plus the welded shoe's rigid corners — pixel-true by
//      construction. The grab leg repeats its ollie+grab until 14 leak
//      samples bank (one hop's post-spring window yields ~2). Result:
//      leakSil ~395→~1–8px median, exposed-frame coverage drop ~70%.
//
// Laws (slice 110 final set): SC1 sample length, FH1 hook sanity (red-proved
// by reverting the lateral axis in feet() — hw collapses toward the vanishing
// point), FH3 shadow-field band (red-proved by masking the shadow away —
// shareMed hits 0), FH5 ground-domain leak (red-proved by stubbing the
// letterPts subtraction — the SKATE glyphs flood the count back to ~290px),
// FH4 grab-pose coverage (red-proved by stubbing skinnedTip to the old
// guessed offsets — exposed-frame drop falls to 0%), FH4M air-domain
// measurability (red-proved slice 109: stub feet().fov and every airborne
// pair askips), SC3 zero page errors. FH2 "column runs cold" was retired
// by its own proof — see its note below; column temperature is INFO.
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
// slice 110 — silence the replay ghost for both legs (see auditNoGhost).
await page.evaluate(() => { window.__grindTest.auditNoGhost() })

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
const NG = +(process.env.SC_GRAB_FRAMES || 14)
// slice 109 — SHIFT demotes slice 108's mask-shift compensation to a desk A/B
// knob: the views are RENDER-ANCHORED now (the stamp rides the frame whose
// pixels the readback sees), so masks need no translation to land on the
// rider. SC_SHIFT_MASK=1 restores the old live-camera compensation for the
// comparison run (desk: old shift ≈ current ground flow — close but frame-off
// by exactly the air-cam delta this slice removes).
const SHIFT = process.env.SC_SHIFT_MASK === '1'
// FH4_MAX — the grab-pose coverage ceiling, retired by slice 109 (FH4 was
// INFO then) and RESTORED by slice 110 at 20px: desk silMed sits at 1–8px
// across repeat runs, an honest ≥2.5x margin. SC_FH4_MAX to scan.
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

const res = await page.evaluate(({ N, DARK, RH, SH, NG, MOT, ALIGN_MAX, SHIFT, DBG, DG, SC_DUMP }) => new Promise((resolve) => {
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
    // slice 110 — warmth: full-frame truth at the grab pose (#4870 follow-up)
    // showed the leak band was the bowl's brown wall + the gold LAND plate, not
    // limbs. Tan wall/brown timber is chromatic enough for SH ((120,95,65)
    // sat≈0.46) yet never WARM like the body: hoodie (255,95,66) R−G≈160,
    // skin ≈50, brown ≈25, and grey/steel fail both branches. The rider is
    // the only bright-warm OR strongly-warm object in the box.
    const riderish = (b, i) => {
        const r = b[i], g = b[i + 1], bb = b[i + 2]
        if (r - g <= 45) return false                     // warm-strong only: skin ~50, hoodie ~160,
        const L = 0.2126 * r + 0.7152 * g + 0.0722 * bb   // brown wall ~25, yellow wheels ~30 out
        if (L > RH) return true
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
    //     slice 110 — head/hand radii +0.03 m: the dump at the grab pose shows a
    //     2–8px residual exactly at the dome/spike and glove-cuff line, i.e.
    //     inside the generous-body radius the SEGS note already intends.
    const SEGS = [
        ['hip', 'chest', 0.14], ['chest', 'head', 0.11], ['head', 'crown', 0.16],
        ['shL', 'handL', 0.09], ['shR', 'handR', 0.09],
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
        // win = the BLEED BOX: ±0.35 m around the column edge and a hair
        // below its bottom — slice 110 tightened 0.55→0.35: full-frame truth
        // (#4870 follow-up) showed the far annulus was bowl wall and painted
        // plates, never a limb. The board ends ride the HEADING (east–west
        // lines: depth on a side cam, i.e. inside the column's x-span), and
        // an arm reaches ~0.40 m from the body CENTRE, which the column half
        // already covers. Leak is legislated INSIDE the box: the claim is
        // "the silhouette covers the rider", not "the plaza has no paint".
        const win = [col.x - (col.hw + 0.35 * pxW), col.x + (col.hw + 0.35 * pxW),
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
    // slice 109 — brightness equalisation for the airborne domain. The action
    // cam widens fov frame-to-frame (96→106 through the pullback + the pinch),
    // which modulates EVERY pixel's luma between drawn pairs; the raw MOT diff
    // then reads that global shift as motion and floods the count with static
    // gold letters (~700–2400px desk trail). Fix: before any per-pixel test,
    // fit the pair's brightness ratio r (median lum(b)/lum(a) over aligned,
    // NON-chromatic pixels — the concrete) and compare lum(b) against r·lum(a).
    // Static features then diff at texel noise whatever the light does, and a
    // rider pixel (skin ~167 over r-scaled concrete ~110) still mismatches hard.
    // Returns null on a fresh pair (no previous frame).
    const brightR = (a, b, dx, dy) => {
        if (!a || !b) return null
        const rs = []
        for (let y = 0; y < H; y += 4) {
            const yb = y - dy
            if (yb < 0 || yb >= H) continue
            for (let x = 0; x < W; x += 4) {
                const xb = x - dx
                if (xb < 0 || xb >= W) continue
                const i = (y * W + x) * 4, j = (yb * W + xb) * 4
                const r = b[i], g = b[i + 1], bb = b[i + 2]
                const mx = Math.max(r, g, bb)
                if (mx <= 40 || (mx - Math.min(r, g, bb)) / mx > 0.2) continue   // chromatic: features, not concrete
                const la = lumOf(a, j)
                if (la < 40) continue
                rs.push(lumOf(b, i) / la)
            }
        }
        if (rs.length < 60) return null
        rs.sort((p, q) => p - q)
        const r = rs[Math.floor(rs.length / 2)]
        return r > 0.4 && r < 2.5 ? r : null
    }
    // slice 109 — letter footprints in region px: the gold SKATE glyphs come
    // back projected through the SAME rendered frame the readback sees (game
    // letterPts stamp); the leak count skips pixels inside their disks, so the
    // signage that shares the rider palette can never masquerade as bleed.
    const letterPx = () => {
        const L = window.__grindTest.letterPts()
        const out = []
        for (const q of L) {
            if (!q) continue
            const p = n2p(q)
            out.push([p[0], p[1], q[2] * c.width / 2 + 8])
        }
        return out.length ? out : null
    }
    const leakOf = (a, b, dx, dy, maskFn, win, r, L) => {
        let n = 0, sx = 0, sy = 0
        let [wx0, wx1, wy0, wy1] = win || [-Infinity, Infinity, -Infinity, Infinity]
        if (SHIFT && win && a && b && dx !== 0 && dy !== 0) {
            // A/B knob only since slice 109: slice 108's airborne workaround —
            // the views projected LIVE matrices while readPixels saw the last
            // RENDERED frame, so mid-pullback both masks landed ~a flow-shift
            // in front of the drawn rider (capsules covered ground, leakSil ≡
            // leakCol); shifting the window and every mask test along (dx,dy)
            // faked the truth (desk: drop 0% → measured). The game now STAMPS
            // the projections right after renderer.render, so masks are
            // pixel-true to the pixels they mask and this clause is off by
            // default — keep SC_SHIFT_MASK=1 to replay the old behaviour.
            wx0 += dx; wx1 += dx; wy0 += dy; wy1 += dy
        }
        const mdx = SHIFT && win && a ? dx : 0, mdy = SHIFT && win && a ? dy : 0
        const mk = maskFn ? ((x, y) => maskFn(x - mdx, y - mdy)) : null
        for (let y = 0; y < H; y++) {
            if (y < wy0 || y > wy1) continue
            const yb = y - dy
            for (let x = 0; x < W; x++) {
                if (x < wx0 || x > wx1) continue
                if (mk && mk(x, y)) continue
                if (L) {
                    let onGlyph = false
                    for (let k = 0; k < L.length; k++) {
                        const q = L[k], ddx = x - q[0], ddy = y - q[1]
                        if (ddx * ddx + ddy * ddy <= q[2] * q[2]) { onGlyph = true; break }
                    }
                    if (onGlyph) continue
                }
                const xb = x - dx
                if (xb < 0 || xb >= W || yb < 0 || yb >= H) continue
                const i = (y * W + x) * 4
                if (!riderish(b, i)) continue
                if (Math.abs(lumOf(b, i) - (r || 1) * lumOf(a, (yb * W + xb) * 4)) <= MOT) continue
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
    // ── slice 109: similarity alignment for the AIRBORNE pair domain ───────
    // The action cam widens ~1–2° fov per drawn frame through the pullback
    // (stamped feet().fov), so the view SCALES about the frame centre between
    // pairs — pure translation cannot fit it (desk: ground residual ~44–46 at
    // grab vs ~14 at cruise), and every hard edge in the park then reads as
    // motion the flow clause cannot honour. Undo the scale analytically
    // (s = tan(fovA/2)/tan(fovB/2) about the canvas centre — the same lens
    // math the render used) and search only the small residual translation;
    // warpA then hands back frame a resampled into frame b's view, so the
    // flow clause (a-pixel under b-pixel) is honest again at the pose.
    const warpA = (a, tx, ty, s) => {
        const out = new Uint8Array(W * H * 4)
        const cx0 = c.width / 2, cy0 = c.height / 2
        for (let y = 0; y < H; y++) {
            const gy = y + RY0
            for (let x = 0; x < W; x++) {
                const gx = x + RX
                const sxp = Math.round((gx - cx0 - tx) / s + cx0) - RX
                const syp = Math.round((gy - cy0 - ty) / s + cy0) - RY0
                const o = (y * W + x) * 4
                if (sxp < 0 || sxp >= W || syp < 0 || syp >= H) continue
                const j = (syp * W + sxp) * 4
                out[o] = a[j]; out[o + 1] = a[j + 1]; out[o + 2] = a[j + 2]; out[o + 3] = 255
            }
        }
        return out
    }
    const simAlign = (a, b, fA, fB, mask) => {
        if (!(fA > 1 && fB > 1)) return null
        const s = Math.tan(fA * Math.PI / 360) / Math.tan(fB * Math.PI / 360)
        if (s < 0.9 || s > 1.1) return null
        const cx0 = c.width / 2, cy0 = c.height / 2
        const score = (tx, ty) => {
            let tot = 0, n = 0
            for (let y = 0; y < H; y += 2) {
                const gy = y + RY0
                for (let x = 0; x < W; x += 2) {
                    if (mask && mask(x, y)) continue
                    const gx = x + RX
                    const sxp = Math.round((gx - cx0 - tx) / s + cx0) - RX
                    const syp = Math.round((gy - cy0 - ty) / s + cy0) - RY0
                    if (sxp < 0 || sxp >= W || syp < 0 || syp >= H) continue
                    tot += Math.abs(lumOf(b, (y * W + x) * 4) - lumOf(a, (syp * W + sxp) * 4)); n++
                }
            }
            return n > 400 ? { m: tot / n, tx, ty } : null
        }
        let best = null
        for (let ty = -12; ty <= 12; ty += 3) for (let tx = -12; tx <= 12; tx += 3) {
            const q = score(tx, ty); if (q && (!best || q.m < best.m)) best = q
        }
        if (!best) return null
        for (let ty = best.ty - 2; ty <= best.ty + 2; ty++) for (let tx = best.tx - 2; tx <= best.tx + 2; tx++) {
            const q = score(tx, ty); if (q && q.m < best.m) best = q
        }
        return { w: warpA(a, best.tx, best.ty, s), bs: best.m, s }
    }
    // ── phase A: the cruise leg (slices 105–106, plus slice-108 leak
    // control: at the compact cruise pose the leak outside column vs outside
    // silhouette is the truth baseline for RH/SH) ─────────────────────────────
    const samples = [], masked = [], cols = []
    const hook = { ok: 0, bad: 0, span: [], hw: [] }
    const hi = { ok: 0, bad: 0 }
    const cruiseLeak = { col: [], sil: [], silG: [] }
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
                const LA = letterPx()
                cruiseLeak.col.push(leakOf(prev, cur, bx, by, colMaskFn(m), m.win, null, LA))
                if (m.segs) {
                    const lk = leakOf(prev, cur, bx, by, silMaskFn(m), m.win, null, LA)
                    cruiseLeak.sil.push(lk)
                    // slice 109 — glyph-contamination clause (FH5): a frame on
                    // which a gold SKATE glyph OVERLAPS the bleed box is the
                    // frame the subtraction must earn its keep — leak stays in a
                    // narrow band right through the pass (desk 0–7px; the band's
                    // edge is glyph geometry the disk can't hug). Without the
                    // letterPts disks the pass never registers at all (0 glyph
                    // frames) — that is FH5's red-proof.
                    const over = (LA || []).some((q) => q[0] + q[2] >= m.win[0] && q[0] - q[2] <= m.win[1] && q[1] + q[2] >= m.win[2] && q[1] - q[2] <= m.win[3])
                    if (over) cruiseLeak.silG.push(lk.n)
                }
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
    // ── phase B: the GRAB leg (slice 108, re-timed by slice 109) — real A
    // presses on the same flat lane: ollie, then A again at t≈0.2 s latches a
    // held Indy (the pose the sim itself names; frames gate on state().air &&
    // state().airGrab). Every grab-pose frame measures leakOut(column) vs
    // leakOut(silhouette): limbs (and the board ends) outside the column are
    // the bleed FH4 legislates. Slice 109 WINDOW: speed 7 (not 9) plus a hard
    // x < 4.4 gate keep the measured span at x ≈ 1.5–4.1 — the station's
    // floating gold letter (park.js LETTERS A, x 5 z 13) shares the rider
    // palette and rides the bleed-box corner once the pose gets past x≈4.4,
    // and no rider mask claims a letter a metre off the lane.
    // ─────────────────────────────────────────────────────────────────────────
    const G = { n: 0, ok: 0, bad: 0, askip: 0, bs: [], leakCol: [], leakSil: [], segDrop: DBG ? {} : null,
        silDark: [], silLight: [], silShare: [] }
    let settleB = 0, arm = -1, airFrames = 0, jumpTry = 0
    let prevB = null, prevBFov = 0
    const stepB = () => {
        window.__grindTest.teleport({ x: -2, z: 12, y: 0, speed: 7, heading: 0, letters: {}, gapDone: false })
        settleB = 0; arm = -1
        let t1 = performance.now()
        const step = () => {
            const st = window.__grindTest.state()
            const rolling = st.phase === 'play' && st.speed > 3
            if (rolling) settleB++
            if (settleB === 18) { window.__grindTest.press('Space'); arm = 0 }
            else if (arm === 0 && settleB > 20) { window.__grindTest.release('Space'); arm = 1 }
            else if (arm === 1 && !st.air) { /* waiting for the pop */ }
            else if (arm === 1 && st.air && st.vy < 5.5) { window.__grindTest.press('Space'); arm = 2 }
            if (DG && arm >= 1) dbgLines.push(`S ${Math.round(performance.now() - t1)} ${st.phase} x${st.x} air${st.air ? 1 : 0} ${st.airGrab || '-'} grind${st.grinding ? 1 : 0}`)
            if (st.air && st.airGrab && st.x < 4.4) {
                const cur = grab()
                const f = window.__grindTest.feet()
                const seated = f.on && [f.dx, f.dy, f.cy, f.hw].every(Number.isFinite) && f.cy > f.dy && f.hw > 0
                if (seated) {
                    const pxW = Math.abs(((f.cy + 1) / 2 * c.height - RY0) - ((f.dy + 1) / 2 * c.height - RY0)) / 1.16
                    const m = makeMasks(f, pxW)
                    if (m) {
                        // slice 110 — clip the bleed window at the horizon: sky is
                        // outside the ground domain the leak claim lives in, and
                        // distant cloud motion does not follow the ground flow the
                        // pair is aligned by (desk: cloud-edge leak at luma 217 ran
                        // the grab count to ~600px with the rider fully covered).
                        if (Number.isFinite(f.horizon) && f.horizon > -1 && f.horizon < 1) {
                            const hyP = (f.horizon + 1) / 2 * c.height - RY0
                            m.win[3] = Math.min(m.win[3], hyP - 2)
                        }
                    }
                    const pair = !!prevB
                    const settledG = G.ok >= 8   // first ~8 grab frames ride the pop's camera spring — the views are render-anchored now (slice 109), but the spring still swings the whole view tens of px per drawn frame (desk dump), so leak measurement starts once it damps and the align fit has a steady lens.
                    if (pair && settledG) {
                        // Fit the pair on ground pixels only (the silhouette
                        // masked out — an unmasked search can "win" by aligning
                        // the big static body). Slice 109: the fit runs through
                        // the similarity warp, so the pullback's fov-scale is
                        // undone and the residual is a true motion measurement
                        // again; frames no transform fits still askip.
                        const fitG = m.bodyOn ? silMaskFn(m) : colMaskFn(m)
                        const sim = simAlign(prevB, cur, prevBFov, f.fov, fitG)
                        const pa = sim ? sim.w : prevB
                        const bx = 0, by = 0, bs = sim ? sim.bs : 1e9
                        G.bs.push(bs)
                        if (bs <= ALIGN_MAX) {
                        if (m.bodyOn) {
                            const rB = brightR(pa, cur, 0, 0)
                            const LB = letterPx()
                            G.leakCol.push(leakOf(pa, cur, bx, by, colMaskFn(m), m.win, rB, LB))
                            G.leakSil.push(leakOf(pa, cur, bx, by, silMaskFn(m), m.win, rB, LB))
                            if (DG) { const lc = G.leakCol[G.leakCol.length - 1], ls = G.leakSil[G.leakSil.length - 1]
                                dbgLines.push(`LK n=${G.leakCol.length} col=${lc.n}@(${lc.cx.toFixed(0)},${lc.cy.toFixed(0)}) sil=${ls.n}@(${ls.cx.toFixed(0)},${ls.cy.toFixed(0)}) colx=${m.col.x.toFixed(0)}±${m.col.hw.toFixed(0)} y=${m.col.y0.toFixed(0)}..${m.col.y1.toFixed(0)} win=[${m.win.map((v) => v.toFixed(0))}] body=${m.bodyOn}`) }
                            if (SC_DUMP && DUMPIMG === 0) {
                                DUMPIMG = 1
                                const cm = colMaskFn(m), sm = silMaskFn(m)
                                const px = new Uint8Array(W * H * 3)
                                let rlx = 0, rly = 0, rln = 0, lmax = null, lmin = null
                                const LB = letterPx()
                                const put = (x, y, R, G, B) => { if (x >= 0 && x < W && y >= 0 && y < H) { const o = ((H - 1 - y) * W + x) * 3; px[o] = R; px[o + 1] = G; px[o + 2] = B } }
                                for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
                                    const i = (y * W + x) * 4
                                    const L = Math.round(lumOf(cur, i))
                                    const xb = x - bx, yb = y - by
                                    const leak = xb >= 0 && xb < W && yb >= 0 && yb < H && !cm(x, y) && x >= m.win[0] && x <= m.win[1] && y >= m.win[2] && y <= m.win[3] &&
                                        riderish(cur, i) &&
                                        Math.abs(lumOf(cur, i) - (rB || 1) * lumOf(pa, i)) > MOT
                                    if (riderish(cur, i)) { rlx += x; rly += y; rln++ }
                                    if (leak) { if (!lmax || x > lmax.x) lmax = { x, y, L: L | 0 }; if (!lmin || x < lmin.x) lmin = { x, y } }
                                    put(x, y, leak ? 235 : L, !cm(x, y) && sm(x, y) ? 190 : L, cm(x, y) ? 150 : L)
                                }
                                for (let x = Math.max(0, m.win[0]); x <= Math.min(W - 1, m.win[1]); x++) { put(x, m.win[2], 255, 255, 255); put(x, m.win[3], 255, 255, 255) }
                                for (let y = Math.max(0, m.win[2]); y <= Math.min(H - 1, m.win[3]); y++) { put(m.win[0], y, 255, 255, 255); put(m.win[1], y, 255, 255, 255) }
                                if (DG) {   // SC_DEBUG_G: draw capsule + column edges wherever they fall
                                    for (const s of m.segs || []) {
                                        const steps = 160
                                        for (let i = 0; i <= steps; i++) {
                                            const t = i / steps
                                            const ax = s[0] + (s[2] - s[0]) * t, ay = s[1] + (s[3] - s[1]) * t
                                            for (const a of [0, 1, 2, 3]) {
                                                const th = a * Math.PI / 2
                                                put(Math.round(ax + Math.cos(th) * s[4]), Math.round(ay + Math.sin(th) * s[4]), 0, 255, 255)
                                            }
                                        }
                                    }
                                    put(Math.round(m.col.x), m.col.y0, 255, 0, 255); put(Math.round(m.col.x), m.col.y1, 255, 0, 255)
                                }
                                if (LB) for (const q of LB) for (let a = 0; a < 64; a++) {
                                    const th = a / 64 * Math.PI * 2
                                    put(Math.round(q[0] + Math.cos(th) * q[2]), Math.round(q[1] + Math.sin(th) * q[2]), 0, 220, 220)
                                }
                                dump = { px: Array.from(px), W, H, bx, by,
                                    cv: { w: c.width, h: c.height }, pxW: Math.round(pxW * 10) / 10, fov: f.fov,
                                    col: { x: Math.round(m.col.x), hw: Math.round(m.col.hw), y0: Math.round(m.col.y0), y1: Math.round(m.col.y1) },
                                    riderPx: rln ? { x: Math.round(rlx / rln), y: Math.round(rly / rln), n: rln } : null,
                                    leakMax: lmax, leakMin: lmin,
                                    pts: m.segs ? m.segs.map((s) => [s[0] | 0, s[1] | 0, s[2] | 0, s[3] | 0]) : null,
                                    sim: { x: window.__grindTest.state().x, speed: window.__grindTest.state().speed } }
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
                                    G.segDrop[SEGS[i][0] + '-' + SEGS[i][1]] = (G.segDrop[SEGS[i][0] + '-' + SEGS[i][1]] || 0) + leakOf(pa, cur, bx, by, drop, m.win, rB, letterPx()).n
                                }
                            }
                        }
                        const s = ratioSum(pa, cur, bx, by, silMaskFn(m))
                        G.silDark.push(s.dark); G.silLight.push(s.light); G.silShare.push(s.share)
                        } else G.askip++
                    }
                    if (m.bodyOn) G.ok++; else G.bad++
                    prevB = cur
                    prevBFov = f.fov
                    airFrames++
                    if (G.leakCol.length >= NG) { window.__grindTest.release('Space'); finish(true); return }
                } else G.bad++
                stall = 0
            } else {
                prevB = null
                prevBFov = 0
                if (arm === 2) stall++
                else stall = 0
            }
            if (performance.now() - t1 < 9000 && stall < 60) requestAnimationFrame(step)
            else {
                // slice 110 — the camera spring eats most of a single hop's grab
                // window (settledG gates leak push to ok>=8), so one jump yields
                // ~2 measured frames and NG is unreachable. Repeat the ollie+grab
                // on the same lane until the sample bank is full (FH4 needs a real
                // n, not an ok-counter).
                window.__grindTest.release('Space')
                if (G.leakCol.length < NG && jumpTry < 5) {
                    jumpTry++
                    t1 = performance.now(); stall = 0
                    window.__grindTest.teleport({ x: -2, z: 12, y: 0, speed: 7, heading: 0, letters: {}, gapDone: false })
                    settleB = 0; arm = -1; prevB = null; prevBFov = 0
                    requestAnimationFrame(step)
                } else finish(airFrames >= 5)
            }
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
            cruiseLeakSilGMed: med(cruiseLeak.silG), glyphN: cruiseLeak.silG.length,
            g: {
                ok: G.ok, bad: G.bad, askip: G.askip, airFrames,
                bsMed: med(G.bs), bsMax: G.bs.length ? Math.max(...G.bs) : 0,
                leakColMed: med(G.leakCol.map((l) => l.n)), leakSilMed: med(G.leakSil.map((l) => l.n)),
                leakColRaw: G.leakCol.map((l) => l.n), leakSilRaw: G.leakSil.map((l) => l.n),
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
}), { N: FRAMES, DARK, RH, SH, NG, MOT, ALIGN_MAX, SHIFT, DBG, DG, SC_DUMP: process.env.SC_DUMP === '1' })

// SC_DUMP=1 → write the annotated grab-pose frame (red = leak outside the
// column, green = silhouette-only coverage, blue = column) for desk review.
if (res && res.dump) {
    const { px, W, H } = res.dump
    const ppm = Buffer.alloc(15 + px.length)
    ppm.write(`P6\n${W} ${H}\n255\n`)
    Buffer.from(px).copy(ppm, 15)
    writeFileSync('/tmp/forge/leak.ppm', ppm)
    console.log(`  DUMP  /tmp/forge/leak.ppm (${W}x${H}, align dx=${res.dump.bx} dy=${res.dump.by}) — run: sips -s format png /tmp/forge/leak.ppm --out /tmp/forge/leak.png`)
    console.log(`  DUMP  mask@dx0: col x=${res.dump.col.x}±${res.dump.col.hw} y ${res.dump.col.y0}..${res.dump.col.y1}; riderish centroid=${JSON.stringify(res.dump.riderPx)} simX=${res.dump.sim.x} spd=${res.dump.sim.speed} canvas=${res.dump.cv.w}x${res.dump.cv.h} pxW=${res.dump.pxW} fov=${res.dump.fov} leakX=${res.dump.leakMin && res.dump.leakMin.x}..${res.dump.leakMax && res.dump.leakMax.x}@${res.dump.leakMax && res.dump.leakMax.y} luma=${res.dump.leakMax && res.dump.leakMax.L}`)
    console.log(`  DUMP  capsule endpoints: ${JSON.stringify(res.dump.pts)}`)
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
    // FH5 — GROUND-DOMAIN CLEANLINESS (legislated slice 109). With the three
    // slice-109 fixes live — render-anchored stamps, brightness equalisation
    // and the gold-letter footprint subtraction — the cruise domain must be
    // leak-free: at most 4 rider-luma px outside the column, at most 2
    // outside the silhouette (desk: 0/0; the letter-flood this law catches
    // ran ~290 px before the subtraction, 2/1 with letters but no disks).
    // This is the load-bearing proof that the leak counter measures RIDERS
    // and not the park, and the honest gate for the letterPts contract:
    // red-proved by stubbing letterPts to null — the SKATE glyphs flood the
    // count back up (~290) and FH5 goes red alone.
    r.check('FH5 ground-domain leak: cruise rider-luma <= 4px outside column, <= 2px outside silhouette, and <= 12px while a gold glyph rides the box',
        res.cruiseLeakColMed <= 4 && res.cruiseLeakSilMed <= 2 && res.glyphN >= 1 && res.cruiseLeakSilGMed <= 12,
        `column=${res.cruiseLeakColMed}px silhouette=${res.cruiseLeakSilMed}px glyph-overlap frames=${res.glyphN} glyph leakMed=${res.cruiseLeakSilGMed}px`)
    const g = res.g
    // FH4 — silhouette coverage at the grab pose: LEGISLATED in slice 110. The
    // slice-109 trail closed render-anchoring, scale (fov stamp + similarity
    // align) and letter subtraction; what remained was NOT limb geometry after
    // all — full-frame reads named the contaminants: the replay ghost (second
    // rider, auditNoGhost), the brown bowl wall + painted plates passing the old
    // saturation gate (warmth clause R−G>45: skin ~50, hoodie ~160, wall ~25,
    // yellow wheels ~30), distant sky (horizon clip on the window), and the
    // far bleed annulus where no limb can reach (0.55→0.35 m). With those
    // closed, the skinned-bounds tips (skater's own vertices + welded-shoe
    // corners, projectRigBody) sit on the drawn limbs and the leak collapses
    // ~395→~8px median. Red-proof: stub skinnedTip to the old guessed offsets
    // and the forearm bleeds back — exposed-frame drop falls under 0.5 alone.
    const FH4_MAX = +(process.env.SC_FH4_MAX || 20)
    const dropExp = []
    for (let i = 0; i < g.leakSilRaw.length; i++) {
        const cN = g.leakColRaw[i]
        if (cN >= 30) dropExp.push(1 - g.leakSilRaw[i] / cN)
    }
    const dropMed = dropExp.length ? [...dropExp].sort((a, b) => a - b)[Math.floor(dropExp.length / 2)] : -1
    r.check(`FH4 grab-pose coverage: leakSil <= ${FH4_MAX}px median (n>=8) and limbs-exposed frames (col>=30px) drop >= 50%`,
        g.leakSilRaw.length >= 8 && g.leakSilMed <= FH4_MAX && dropExp.length >= 4 && dropMed >= 0.5,
        `silN=${g.leakSilRaw.length} silMed=${g.leakSilMed}px dropMed=${dropMed < 0 ? 'n/a' : Math.round(dropMed * 100) + '%'} exp=${dropExp.length}`)
    console.log(`  INFO  grab-pose leak centroid (median frame): col=(${g.leakColFrame.cx.toFixed(0)},${g.leakColFrame.cy.toFixed(0)}) n=${g.leakColFrame.n}`)
    // FH4M — AIR-DOMAIN MEASURABILITY (legislated slice 109): the grab-pose
    // pairs must FIT at cruise-level residual. This is load-bearing for the
    // fov stamp and the similarity aligner wired through it: stub feet().fov
    // and every airborne pair askips (the sim cannot undo a scale it cannot
    // see), red alone. Desk: residual 12–14, ceiling 25 = ~1.8x margin.
    r.check('FH4M air-domain measurability: grab-pose ground residual median <= 25 (fov-stamp + similarity align live), >= 8 pose frames, askip <= 6',
        g.ok >= 8 && g.askip <= 6 && g.bsMed <= 25,
        `n=${g.ok} askip=${g.askip} bsMed=${g.bsMed.toFixed(0)} bsMax=${g.bsMax.toFixed(0)}`)
    if (DBG && g.segDrop) console.log('  INFO  per-segment removal (mean leak px if segment dropped): ' + JSON.stringify(g.segDrop))
    console.log(`  INFO  grab-pose telemetry under the silhouette (DARK=${DARK}): darkRes=${g.silDarkMed.toFixed(2)} lightRes=${g.silLightMed.toFixed(2)} shareMed=${g.silShareMed.toFixed(4)} — air at grab puts the shadow further below the board, so the share runs below the cruise field (INFO)`)
}
r.check('SC3 zero page errors across the audit', errors.length === 0, errors.slice(0, 3).join(' | '))
r.exit(browser)
