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
//   8. slice 111: the four named grabs + the kicker cam. THPS (PS1, 1999)
//      authored its grab ladder by direction at the reach (UP=Method,
//      LEFT=Nosegrab, RIGHT=Melon, plain=Indy — the sim's own grammar since
//      slice 36); slice 110 legislated Indy alone. The grab leg becomes a
//      factory and Method, Nosegrab and Melon get legs of their own under
//      the SAME law — a variant that can't hold the ceiling is a rig/pose
//      finding, not a threshold to bend, and a latch that comes back with
//      another name is a wrong-authorship count, not a re-roll to hide.
//      A new phase drives the replay camera (mode 'replay': back 3.4 m,
//      side 0.9, lead 2.2 — the view the player never steers): restore a
//      spawn snapshot, record a compact un-teleported ollie+grab line, end
//      the run, and measure the replayed grab through replayView(). The
//      domain needed one game fix first: feet() now stamps the RENDERED
//      actor's heading — during replay sim sits frozen in 'over' while the
//      drawn rider is replaySim.
//   9. slice 112: the banked replay line + FH4R SEATING. Slice 111's kicker-cam
//      line ran straight, so frozen-'over' heading ≡ actor heading and a mutant
//      reverting projectFeet's heading arg survived FH4R (principled-but-
//      unexercised, STATE slice-112 item 2). The replay leg now banks hard
//      (≈1.6 rad, ArrowRight) after the grab lands, and FH4R gains a seating
//      clause: the column half-width must cover the widest rig-endpoint spread
//      about the board centre +2px, ≥8 pose frames — column and joints are the
//      same stamp's two views, and the heading fix keeps them aligned (revert
//      collapses hw 34→8px vs spread ~22 — FH4R reddens ALONE, desk). Second
//      honest finding: at the kicker cam the replay tint defeats riderish, so
//      FH4R's colour-leak clauses run vacuous-small there — the endpoints
//      carry seating. Third: the planned spine-extent nodes (STATE item 1) were
//      built, measured, and proved inert (Method's band unchanged stubbed vs
//      live); the Method residual is re-named to the knee/boot tuck cluster
//      (README slice 112) and the nodes were removed — rule 6.
//  SLICE 113 (#3941, this lane): a falsification slice. The knee-stamp
//      hypothesis (STATE item 1) was BUILT, desk-measured and REVERTED —
//      chord-deviation argmax over the leg vertex set left Method unmoved
//      (18px) and hurt the named grabs (Indy 2→5–7px: argmax lands on shorts
//      flare/heel corners, tilting the leg capsules). A nose/tail 0.08→0.12 m
//      bump for dumped hanging wheels/trucks: medians unmoved → reverted
//      (rule 6). The dumps further show the SKATE letter planes YAW
//      (rotation.y += 0.03) so slice 109's disc fit misses their corners — a
//      spin-honest rect stamp was built and measured inert at the laws
//      (collapsing the subtraction keeps 10/10: brightR already absorbs the
//      static letters at cruise) → kept OUT (rule 6), recorded as a finding.
//      Method's residue re-NAMED: thin rider-ish STRUCTURE strips at fixed
//      screen positions at the col rim — surviving the translation-only MOT
//      compare exactly where the air cam zooms (Method pops highest, widest
//      fov pinch → its 15–20px band vs Indy's 1–8). Named next candidate:
//      scale-aware MOT in leakOf (the aligner fits similarity; the compare
//      rides only a luma ratio). KEPT: worst-frame annotated dumps per grab
//      (SC_DUMP now captures each bank's worst leakSil frame, stamps knee
//      px + seg names — the tool that drove every finding above) and FH4R
//      seat-MARGIN telemetry (per-frame hw−spread: min 2–6px across seeds —
//      a ≥1 floor stays INFO; median clause remains the law, observed min is
//      too near it to legislate without codifying seed luck). README slice 113.
//  SLICE 114 (#3941, this lane): zoom-MOT FALSIFIED, horizon margin KEPT,
//      Method stays INFO. Scale-aware MOT (STATE item 1) was BUILT, measured
//      and REVERTED: bank scMed = 0.000 at every pose frame — the cam zooms
//      during the pop, settledG measures after it, so per-pair fov deltas never
//      existed at the measured pairs and a radially-scaled floor never fires
//      (rule 6 — machinery out, scMed telemetry stays: it is the measurement
//      that killed the zoom theory). The worst-frame dump named a real domain
//      leak: warm far-edge structure (fence/roofline) riding the bleed window's
//      top rows — the stamped horizon sits at canvas-top at the pulled-back
//      air cam, so slice 110's hyP−2 clip never bit. Fix KEPT: horizon margin
//      scaled with rider px (max(2, 0.2·pxW) ≈ 25px) starves it and halves
//      Method's median. But the DG centroid trace re-names the remainder a
//      fourth time: leak px hug the col EDGE (a leaning arch body outreaches
//      the feet-derived column half-width) plus col-bottom shadow rows —
//      stamp-fit, not domain. Method medians post-fix ride 0–16px across hops
//      (clean vs fence hops) — legislating any ceiling between codifies hop
//      luck, so INFO stands. Next named: col half-width at leaning poses.
//      README slice 114.
//
// Laws (slice 112 final set): SC1 sample length, FH1 hook sanity (red-proved
// by reverting the lateral axis in feet() — hw collapses toward the vanishing
// point), FH3 shadow-field band (red-proved by masking the shadow away —
// shareMed hits 0), FH5 ground-domain leak (red-proved by stubbing the
// letterPts subtraction — the SKATE glyphs flood the count back to ~290px),
// FH4 grab-pose coverage (red-proved by stubbing skinnedTip to the old
// guessed offsets — exposed-frame drop falls to 0%), FH4M air-domain
// measurability (red-proved slice 109: stub feet().fov and every airborne
// pair askips), FH4 legislated PER NAMED GRAB where the margin exists (Indy/
// Nosegrab/Melon, ceiling 20px, authorship wrong-count inside; Method honest
// INFO — slice 114 closed zoom-MOT by telemetry, kept the horizon margin, and
// found the remainder is stamp-fit with hop-bimodal medians), FH4R replay-cam
// coverage+measurability+seating (red-proved:
// stub replayView — slice 111; revert the stamp's actor-heading arg with the
// banked line — slice 112), SC3 zero page errors. FH2 "column runs cold" was
// retired by its own proof — see its note below; column temperature is INFO.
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

// A bank shape for law lines when its leg never ran (early finish(false)) —
// reads as zeros, so every law on it goes red honestly, never crashes.
const emptyBank = () => ({ ok: 0, bad: 0, askip: 0, wrong: -1, airFrames: 0, jumps: 0,
    bsMed: 1e9, bsMax: 0, leakColMed: 0, leakSilMed: -1, leakColRaw: [], leakSilRaw: [], leakSilMax: 0,
    leakColFrame: { n: 0, cx: -1, cy: -1 }, segDrop: null, silDarkMed: 0, silLightMed: 0, silShareMed: 0,
    spreadMed: 0, hwPxMed: 0, spreadN: 0, spreadMinMrg: -999, spreadMaxMrg: -999, mrgN: 0 })

// Start a run (real key) and let the rider fall: rAF drives, no contract step.
await page.keyboard.press('Space')
await page.waitForFunction(() => window.__grindTest.state().phase === 'play', null, { timeout: 8000 })
// #3941 slice 111 — spawn-moment snapshot for the kicker-cam leg: restore()
// rolls the run back to THIS tick and takes inputLog with it (#3470), so the
// replay the audit measures replays a no-teleport line recorded from spawn.
const SNAP = await page.evaluate(() => window.__grindTest.snapshot())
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
// slice 114 — horizon clip MARGIN. The worst-frame dump names Method's residue:
// warm fence/roofline px from the park's far edge, riding the bleed window's
// TOP rows just below slice 110's hyP−2 clip (and the stamped horizon sits at
// canvas-top at the pulled-back air cam, so a −2 clip never bit). Structures
// shrink with camera distance, so the honest margin scales with the rider's own
// pxW: 0.2·pxW ≈ 25px at the grab pose. Desk scan: margin 2 → Method silMed
// 19–20px; margin 24/36 → 0px, named grabs and FH4R untouched. SC_HZ_MARGIN
// scans a px floor; SC_HZ_PXW the fraction.
const HZ_MARGIN = +(process.env.SC_HZ_MARGIN || 2)
const HZ_PXW = +(process.env.SC_HZ_PXW || 0.2)
// ALIGN_MAX — the grab leg's align-fit ceiling, loose by design: the
// airborne camera changes the view between DRAWN frames (desk: light-only
// ground fit residual ~80 vs cruise ~14), so only catastrophic frames are
// refused. SC_ALIGN_MAX to scan.
const ALIGN_MAX = +(process.env.SC_ALIGN_MAX || 240)
// SC_DEBUG_SEG=1: per-segment removal table on the grab leg (calibration tool,
// printed, never legislated).
const DBG = process.env.SC_DEBUG_SEG === '1'
const DG = process.env.SC_DEBUG_G === '1'
const RP_T = +(process.env.SC_RP_T || 150)   // slice 111 — kicker-cam leg: live ticks (~2.5 s) from the restored spawn to the pop
const BANK_T = +(process.env.SC_BANK_T || 38)   // slice 112 — kicker-cam leg: ticks of held steer banking the line after the grab lands (~0.55 s ≈ 1.6 rad)
const LEGS_SEL = process.env.SC_LEGS || ''             // desk knob: comma-list of grabs to drive (empty = all four)   // slice 111 — kicker-cam leg: live ticks (~2.5 s) from the restored spawn to the pop

const res = await page.evaluate(({ N, DARK, RH, SH, NG, MOT, ALIGN_MAX, HZ_MARGIN, HZ_PXW, SHIFT, DBG, DG, SNAP, RP_T, BANK_T, LEGS_SEL, SC_DUMP }) => new Promise((resolve) => {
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
    // slice 114 — per-pair lens scale |1 − s| from the stamped fovs (same lens
    // math as simAlign). 0 when either stamp is missing/unphysical: no claim
    // for zoom the harness cannot see (FH4M's principle). Measured ~0 at every
    // pose frame (bank scMed) — the telemetry that falsified the zoom theory.
    const pairSc = (fa, fb) => (fa > 1 && fb > 1
        ? Math.abs(1 - Math.tan(fa * Math.PI / 360) / Math.tan(fb * Math.PI / 360)) : 0)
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
    // slice 112 note — the spine-extent segs this slice planned (hip→spineL/R
    // →chest from skinned torso+head vertex argmaxes) were BUILT and measured at
    // the desk and proved NOT load-bearing: stubbed, Method's band barely moved
    // (silMed 15–19px with vs 16–19px live, drop ~75% both ways) — the residual
    // sits in the knee/boot tuck domain, not the spine line. Rule 6: no code
    // the harness cannot pin. The OPTIONAL-seg machinery (4th arg + segNames,
    // skip-don't-kill) stays — it costs nothing and the seat spread below
    // already reads it.
    const SEGS = [
        ['hip', 'chest', 0.14], ['chest', 'head', 0.11], ['head', 'crown', 0.16],
        ['shL', 'handL', 0.09], ['shR', 'handR', 0.09],
        ['hipL', 'kneeL', 0.10], ['kneeL', 'footL', 0.08],
        ['hipR', 'kneeR', 0.10], ['kneeR', 'footR', 0.08],
        // slice 113 FALSIFIED — a 0.08→0.12 m bump for the dump's hanging
        // wheel/truck px was built and measured: medians unmoved (those px ride
        // other masks), so rule 6 keeps the proven 0.08.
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
        let segs = null, segNames = null
        if (body.on && body.pts) {
            segs = []
            segNames = []
            for (const [ka, kb, rr, opt] of SEGS) {
                const pa = body.pts[ka], pb = body.pts[kb]
                if (!pa || !pb) {
                    if (opt) continue   // slice 112 — optional spine segs: skip, don't kill the body
                    segs = null; break
                }
                const A = n2p(pa), B = n2p(pb)
                segs.push([A[0], A[1], B[0], B[1], rr * pxW + 2])
                segNames.push(`${ka}-${kb}`)
            }
        }
        return { col, segs, segNames, win, bodyOn: !!(body.on && segs) }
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
    // slice 114 — SCALE MOT built, measured, REVERTED (rule 6): per-pair fov
    // deltas at the measured pose frames are ~0 (bank scMed 0.000 across every
    // leg — the cam zooms during the pop, settledG measures after it), so a
    // radially-scaled floor never fires here. The pair comparison is strictly
    // translation + luma ratio; the residue it let through was a DOMAIN
    // problem, fixed at the horizon clip (see HZ_MARGIN). The pairSc/scMed
    // telemetry stays — it is the measurement that killed the zoom theory.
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
    let DUMPIMG = SC_DUMP ? { Indy: 0, Method: 0, Nosegrab: 0, Melon: 0 } : null, dump = []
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
        else runLegs()
    }
    // ── phase B: the GRAB legs (slice 108's Indy leg, factory-ised by slice
    // 111) — real A presses on the same flat lane: ollie, then A again at
    // t≈0.2 s latches a held grab; the name is authored by direction at the
    // reach (UP=Method, LEFT=Nosegrab, RIGHT=Melon, plain=Indy — sim.js
    // slice 36). Every grab-pose frame measures leakOut(column) vs
    // leakOut(silhouette): limbs (and the board ends) outside the column are
    // the bleed FH4 legislates, once per named grab. Slice 109 WINDOW: speed
    // 7 (not 9) plus a hard x < 4.4 gate keep the measured span at x ≈
    // 1.5–4.1 — the station's floating gold letter (park.js LETTERS A, x 5
    // z 13) shares the rider palette and rides the bleed-box corner once the
    // pose gets past x≈4.4, and no rider mask claims a letter a metre off
    // the lane.
    // ─────────────────────────────────────────────────────────────────────────
    const LEGS = [
        { want: 'Indy', dir: null },
        { want: 'Method', dir: 'ArrowUp' },
        { want: 'Nosegrab', dir: 'ArrowLeft' },
        { want: 'Melon', dir: 'ArrowRight' },
    ]
    const newBank = () => ({ ok: 0, bad: 0, askip: 0, wrong: 0, airFrames: 0, jumps: 0,
        bs: [], leakCol: [], leakSil: [], segDrop: DBG ? {} : null,
        silDark: [], silLight: [], silShare: [], spread: [], hwPx: [], mrg: [], sc: [] })
    const BANKS = {}
    const grabLeg = (spec, done) => {
        const want = spec.want, dir = spec.dir
        const G = newBank()
        let settleB = 0, arm = -1, jumpTry = 0
        let prevB = null, prevBFov = 0, stallG = 0
        window.__grindTest.teleport({ x: -2, z: 12, y: 0, speed: 7, heading: 0, letters: {}, gapDone: false })
        settleB = 0; arm = -1
        let t1 = performance.now()
        const step = () => {
            const st = window.__grindTest.state()
            const rolling = st.phase === 'play' && st.speed > 3
            if (rolling) settleB++
            if (settleB === 18) { window.__grindTest.press('Space'); arm = 0 }
            else if (arm === 0 && settleB > 20) { window.__grindTest.release('Space'); arm = 1 }
            else if (arm === 1 && st.air && st.vy < 5.5) {
                // direction FIRST so it is held on the tick the aEdge authors
                // the grab (sim.js: input.up/left/right pick the name at the
                // reach; the plain-A default stays Indy when dir is null)
                if (dir) window.__grindTest.press(dir)
                window.__grindTest.press('Space'); arm = 2
            }
            if (DG && arm >= 1) dbgLines.push(`S ${Math.round(performance.now() - t1)} ${want} ${st.phase} x${st.x} air${st.air ? 1 : 0} ${st.airGrab || '-'} grind${st.grinding ? 1 : 0}`)
            if (st.air && st.airGrab) {
                if (st.airGrab !== want) G.wrong++   // mis-authored latch: a finding, counted (never silently re-rolled)
                if (st.airGrab === want && st.x < 4.4) {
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
                                m.win[3] = Math.min(m.win[3], hyP - Math.max(HZ_MARGIN, Math.round(HZ_PXW * pxW)))   // slice 114 — px-scaled margin (see HZ_PXW)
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
                            const scB = pairSc(prevBFov, f.fov)   // slice 114 — zoom telemetry (scMed), kept even though the zoom theory died
                            const bx = 0, by = 0, bs = sim ? sim.bs : 1e9
                            G.bs.push(bs)
                            if (bs <= ALIGN_MAX) {
                            if (m.bodyOn) {
                                const rB = brightR(pa, cur, 0, 0)
                                const LB = letterPx()
                                G.leakCol.push(leakOf(pa, cur, bx, by, colMaskFn(m), m.win, rB, LB))
                                G.leakSil.push(leakOf(pa, cur, bx, by, silMaskFn(m), m.win, rB, LB))
                                G.sc.push(scB)
                                if (DG) { const lc = G.leakCol[G.leakCol.length - 1], ls = G.leakSil[G.leakSil.length - 1]
                                    dbgLines.push(`LK ${want} n=${G.leakCol.length} col=${lc.n}@(${lc.cx.toFixed(0)},${lc.cy.toFixed(0)}) sil=${ls.n}@(${ls.cx.toFixed(0)},${ls.cy.toFixed(0)}) colx=${m.col.x.toFixed(0)}±${m.col.hw.toFixed(0)} y=${m.col.y0.toFixed(0)}..${m.col.y1.toFixed(0)} win=[${m.win.map((v) => v.toFixed(0))}] body=${m.bodyOn}`) }
                                const lsN = G.leakSil[G.leakSil.length - 1].n
                                if (SC_DUMP && DUMPIMG && (DUMPIMG[want] === 0 || (G.leakSil.length > 2 && lsN > (DUMPIMG[want + ':n'] || 0)))) {
                                    DUMPIMG[want] = 1; DUMPIMG[want + ':n'] = lsN
                                    const cm = colMaskFn(m), sm = silMaskFn(m)
                                    const px = new Uint8Array(W * H * 3)
                                    let rlx = 0, rly = 0, rln = 0, lmax = null, lmin = null
                                    const LB = letterPx()
                                    const put = (x, y, R, G2, B) => { if (x >= 0 && x < W && y >= 0 && y < H) { const o = ((H - 1 - y) * W + x) * 3; px[o] = R; px[o + 1] = G2; px[o + 2] = B } }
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
                                    const rec = { want, n: lsN, px: Array.from(px), W, H, bx, by,
                                        cv: { w: c.width, h: c.height }, pxW: Math.round(pxW * 10) / 10, fov: f.fov,
                                        col: { x: Math.round(m.col.x), hw: Math.round(m.col.hw), y0: Math.round(m.col.y0), y1: Math.round(m.col.y1) },
                                        riderPx: rln ? { x: Math.round(rlx / rln), y: Math.round(rly / rln), n: rln } : null,
                                        leakMax: lmax, leakMin: lmin,
                                        pts: m.segs ? m.segs.map((s) => [s[0] | 0, s[1] | 0, s[2] | 0, s[3] | 0]) : null,
                                        segNames: m.segNames || null,
                                        knees: (() => { const rb = window.__grindTest.rigBody(); if (!rb.on || !rb.pts) return null; const q = (k) => { const p = rb.pts[k]; return p ? [Math.round(n2p(p)[0]), Math.round(n2p(p)[1])] : null }; return { kneeL: q('kneeL'), kneeR: q('kneeR'), hipL: q('hipL'), hipR: q('hipR'), footL: q('footL'), footR: q('footR') } })(),
                                        sim: { x: window.__grindTest.state().x, speed: window.__grindTest.state().speed } }
                                    if (DUMPIMG[want + ':i'] === undefined) { DUMPIMG[want + ':i'] = dump.length; dump.push(rec) } else dump[DUMPIMG[want + ':i']] = rec
                                }
                                if (DBG && G.segDrop) {
                                    for (let i = 0; i < m.segs.length; i++) {
                                        const drop = (x, y) => {
                                            if (colTest(m.col)(x, y)) return true
                                            for (let k = 0; k < m.segs.length; k++) {
                                                if (k === i) continue
                                                const s = m.segs[k]
                                                if (distSeg(x, y, s[0], s[1], s[2], s[3]) <= s[4]) return true
                                            }
                                            return false
                                        }
                                        G.segDrop[m.segNames[i]] = (G.segDrop[m.segNames[i]] || 0) + leakOf(pa, cur, bx, by, drop, m.win, rB, letterPx()).n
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
                        G.airFrames++
                        if (G.leakCol.length >= NG) {
                            window.__grindTest.release('Space'); if (dir) window.__grindTest.release(dir)
                            G.jumps = jumpTry + 1
                            done(G); return
                        }
                    } else G.bad++
                    stallG = 0
                } else stallG++
            } else {
                prevB = null
                prevBFov = 0
                if (arm === 2) stallG++
                else stallG = 0
            }
            if (performance.now() - t1 < 9000 && stallG < 60) requestAnimationFrame(step)
            else {
                // slice 110 — the camera spring eats most of a single hop's grab
                // window (settledG gates leak push to ok>=8), so one jump yields
                // ~2 measured frames and NG is unreachable. Repeat the ollie+grab
                // on the same lane until the sample bank is full (FH4 needs a real
                // n, not an ok-counter).
                window.__grindTest.release('Space'); if (dir) window.__grindTest.release(dir)
                if (G.leakCol.length < NG && jumpTry < 10) {   // slice 111: variants hold shorter windows than Indy (5 was tight for Method)
                    jumpTry++
                    t1 = performance.now(); stallG = 0
                    window.__grindTest.teleport({ x: -2, z: 12, y: 0, speed: 7, heading: 0, letters: {}, gapDone: false })
                    settleB = 0; arm = -1; prevB = null; prevBFov = 0
                    requestAnimationFrame(step)
                } else { G.jumps = jumpTry + 1; done(G) }
            }
        }
        requestAnimationFrame(step)
    }
    // ── phase C: the KICKER-CAM leg (slice 111, README honest gap "the
    // kicker-cam (mode 'replay') view is unmeasured"). The replay replays the
    // recorded pad log on a fresh sim from the same seed — so to replay OUR
    // grab the line must be recorded with no teleports: restore the spawn
    // snapshot (inputLog comes back with it, #3470), roll from the drop-in,
    // ollie+Indy on live ground, end the run (timeLeft → checkEnd →
    // replayWorthy ≥120 ✓ → startReplay). replaySim then re-rides the identical
    // inputs under cam mode 'replay' (back 3.4, side 0.9, lead 2.2, k 0.15),
    // and the SAME measurement pipeline runs gated on replayView() — the
    // actor's stamped feet, now honest because the stamp takes the RENDERED
    // actor's heading (game fix, slice 111).
    // ─────────────────────────────────────────────────────────────────────────
    const ROLL = RP_T   // ticks of live roll before the pop (~2.5 s: down the drop-in, on flat plaza)
    // slice 112 — the BANK + the seating clause. Slice 111's line was straight,
    // so at every replayed pose frame the frozen-'over' sim heading equalled
    // the actor heading (both π/2) and a mutant reverting projectFeet's heading
    // arg survived FH4R — the fix was principled-but-unexercised (STATE
    // slice-112 item 2). Bank the line HARD (BANK_T ticks ≈ 1.6 rad, ArrowRight)
    // AFTER the grab lands: pose frames then carry actor heading π/2 while the
    // frozen sim holds the post-bank one (desk probe: sin 1.00 vs sin 0.03).
    // Bank alone is NOT enough: the heading enters the column only through its
    // half-width (an axis-aligned band; a revert just shrinks hw), and the fat
    // 0.5 m kicker column still covered the drawn rider even collapsed — leak
    // stayed 0 and the mutant survived. So FH4R gains a SEATING clause: the
    // column's half-width must cover the widest rig-endpoint projection about
    // the board centre with ≥2px margin (column and joints are the same
    // stamp's two views — the heading fix keeps them aligned). Correct
    // heading: column ~34px vs a thin joint span at the along-line kicker cam
    // — passes with room. Reverted heading: the banked death heading
    // collapses the column below the span — FH4R reddens on its own.
    const replayLeg = (done) => {
        const G = newBank()
        let ticks = 0, arm = -1, armN = 0, bankN = 0, jumpTry = 0, stallG = 0, rpFrames = 0, logged66 = false
        let prevB = null, prevBFov = 0
        const start = () => {
            // slice 111 debug (dg5 trace): press2 is HELD to run-end by design,
            // so Space is still down when an attempt dies in replay — a stuck
            // keysRef bit pins s.aPrev true and swallows every press of the
            // next attempt. Clear the pad at each attempt boundary (slice 112:
            // the bank bit too — a stuck left pins authorship to Nosegrab).
            window.__grindTest.release('Space'); window.__grindTest.release('ArrowRight')
            const okR = window.__grindTest.restore(SNAP)
            if (DG) dbgLines.push(`RL restore=${okR ? 1 : 0} try=${jumpTry}`)
            ticks = 0; arm = -1; armN = 0; stallG = 0; rpFrames = 0; prevB = null; prevBFov = 0
            let t1 = performance.now()
            const step = () => {
                const st = window.__grindTest.state()
                if (DG && arm >= 0 && st.screen !== 'replay') dbgLines.push(`RL ${Math.round(performance.now() - t1)} ${st.screen}/${st.phase} t${ticks} spd${st.speed} air${st.air ? 1 : 0} ${st.airGrab || '-'} vy${Math.round(st.vy * 10) / 10} gr${st.grinding ? 1 : 0}${st.grindName || ''} man${st.manual ? st.manualName : '-'} stall${st.stall ? 1 : 0} inv${st.invuln ? 1 : 0}`)
                if (st.phase === 'play' && st.speed > 3) ticks++
                if (st.screen === 'replay') {
                    if (arm >= 0) { window.__grindTest.release('Space'); window.__grindTest.release('ArrowRight'); arm = -1 }   // the drive is done; do not carry held bits into the replay
                    if (DG && !logged66 && window.__grindTest.snapshot) {
                        logged66 = true
                        const lg = window.__grindTest.snapshot().log
                        const aIdx = []
                        for (let i = Math.max(0, lg.length - 400); i < lg.length; i++) if (lg[i] & 16) aIdx.push(i - Math.max(0, lg.length - 400))
                        dbgLines.push(`LOG len=${lg.length} rv.tick=${window.__grindTest.replayView() ? window.__grindTest.replayView().tick : -1} prog=${JSON.stringify(window.__grindTest.state().replay)} aBits(rel400)=${JSON.stringify(aIdx.slice(0, 60))}`)
                        dbgLines.push(`LOG raw=${JSON.stringify(lg.slice(Math.max(0, lg.length - 60)))}`)
                    }
                    // replaying — measure the replayed grab at the kicker cam
                    const rv = window.__grindTest.replayView()
                    const camR = window.__grindTest.camPos().mode === 'replay'
                    if (DG && rv) dbgLines.push(`R ${Math.round(performance.now() - t1)} k${rv.tick} x${rv.x} z${rv.z} air${rv.air ? 1 : 0} ${rv.airGrab || '-'} vy${rv.vy} spd${rv.speed} cam${camR ? 1 : 0}`)
                    if (rv && rv.air && rv.airGrab === 'Indy' && camR) {
                        const cur = grab()
                        const f = window.__grindTest.feet()
                        const seated = f.on && [f.dx, f.dy, f.cy, f.hw].every(Number.isFinite) && f.cy > f.dy && f.hw > 0
                        if (seated) {
                            const pxW = Math.abs(((f.cy + 1) / 2 * c.height - RY0) - ((f.dy + 1) / 2 * c.height - RY0)) / 1.16
                            const m = makeMasks(f, pxW)
                            if (m && Number.isFinite(f.horizon) && f.horizon > -1 && f.horizon < 1) {
                                m.win[3] = Math.min(m.win[3], (f.horizon + 1) / 2 * c.height - RY0 - Math.max(HZ_MARGIN, Math.round(HZ_PXW * pxW)))   // slice 114
                            }
                            if (m) {
                                const pair = !!prevB
                                if (pair && G.ok >= 8) {
                                    const fitG = m.bodyOn ? silMaskFn(m) : colMaskFn(m)
                                    const sim = simAlign(prevB, cur, prevBFov, f.fov, fitG)
                                    const pa = sim ? sim.w : prevB
                                    const bs = sim ? sim.bs : 1e9
                                    G.bs.push(bs)
                                    if (bs <= ALIGN_MAX && m.bodyOn) {
                                        const rB = brightR(pa, cur, 0, 0)
                                        const LB = letterPx()
                                        const scR = pairSc(prevBFov, f.fov)   // slice 114 — zoom telemetry (scMed): kicker pairs too
                                        G.leakCol.push(leakOf(pa, cur, 0, 0, colMaskFn(m), m.win, rB, LB))
                                        G.leakSil.push(leakOf(pa, cur, 0, 0, silMaskFn(m), m.win, rB, LB))
                                        G.sc.push(scR)
                                        if (DG) { const lc = G.leakCol[G.leakCol.length - 1], ls = G.leakSil[G.leakSil.length - 1]
                                            dbgLines.push(`LK RP n=${G.leakCol.length} col=${lc.n}@(${lc.cx.toFixed(0)},${lc.cy.toFixed(0)}) sil=${ls.n}@(${ls.cx.toFixed(0)},${ls.cy.toFixed(0)}) win=[${m.win.map((v) => v.toFixed(0))}]`) }
                                        const s = ratioSum(pa, cur, 0, 0, silMaskFn(m))
                                        G.silDark.push(s.dark); G.silLight.push(s.light); G.silShare.push(s.share)
                                        // slice 112 — seat spread (see FH4R): the widest
                                        // rig-endpoint projection about the board centre —
                                        // game truth through the SAME stamp matrices as the
                                        // column. (A pixel spread was tried first and died:
                                        // the replay cam's tint defeats riderish, spread ≡ 0
                                        // — honest finding: FH4R's colour clauses run
                                        // vacuous-small at kicker, the endpoints carry it.)
                                        let spx = 0
                                        for (const q of m.segs || []) { spx = Math.max(spx, Math.abs(q[0] - m.col.x), Math.abs(q[2] - m.col.x)) }
                                        G.spread.push(spx); G.hwPx.push(m.col.hw); G.mrg.push(m.col.hw - spx)
                                        if (DG) dbgLines.push(`SP n=${G.spread.length} spread=${spx.toFixed(0)} hw=${m.col.hw.toFixed(0)} dx=${m.col.x.toFixed(0)}`)
                                    } else if (bs > ALIGN_MAX) G.askip++
                                }
                                if (m.bodyOn) G.ok++; else G.bad++
                                prevB = cur; prevBFov = f.fov; G.airFrames++
                                rpFrames++
                                if (G.leakCol.length >= NG) { G.jumps = jumpTry + 1; done(G); return }
                            }
                        } else G.bad++
                        stallG = 0
                    } else stallG++
                    // replay patience (#1258 lane-fix): the pop sits at log
                    // entry ~180 and the airs run half-speed — the replayed grab
                    // arrives ~4-6 s into the replay. An early stall counter
                    // (dg5 trace: replays died at 1.5 s, n=0 forever) is the
                    // wrong clock. Exit only on the replay's own end (progress
                    // null / over card) or the attempt cap.
                    const rpq = st.replay
                    if (rpq === null && rpFrames > 0) { G.jumps = jumpTry + 1; done(G); return }   // replay finished honest-short
                    if (performance.now() - t1 < 15000) requestAnimationFrame(step)
                    else if (G.leakCol.length < NG && jumpTry < 8) { jumpTry++; start() }   // replay drowned the pose — drive the line again
                    else { G.jumps = jumpTry + 1; done(G) }   // ladder spent
                    return
                }
                // live drive to the replay. The pop must edge on GROUND: this
                // line rides the drop-in, whose lips auto-air the rider (free
                // fall with no airTrick) — a press eaten mid-drop pops nothing
                // (desk trace RL: 42 frames of air, grab never authored). So
                // the arm chain advances only while grounded, and the grab
                // press waits for a real pop's descent (vy<5.5 ⇒ airTrick
                // exists and t>0.05, the flat-lane grammar proven by FH4).
                if (ticks >= ROLL && arm === -1 && !st.air) { window.__grindTest.press('Space'); arm = 0 }
                else if (arm === 0 && ++armN >= 3) { window.__grindTest.release('Space'); arm = 1 }
                else if (arm === 1 && st.air && st.vy < 5.5 && st.vy > -6) { window.__grindTest.press('Space'); arm = 2 }
                else if (arm === 2 && !st.air) { window.__grindTest.press('ArrowRight'); bankN = 0; arm = 3 }   // slice 112 — land, bank the line right (see BANK_T), then end
                else if (arm === 3 && ++bankN >= BANK_T) { window.__grindTest.release('ArrowRight'); window.__grindTest.teleport({ timeLeft: 0.02 }); arm = 4 }   // end the run: checkEnd → replayWorthy (log ≥120) → startReplay
                if (performance.now() - t1 < 15000) requestAnimationFrame(step)
                else if (G.leakCol.length < NG && jumpTry < 8) { jumpTry++; start() }
                else { G.jumps = jumpTry + 1; done(G) }
            }
            requestAnimationFrame(step)
        }
        start()
    }
    const runLegs = () => {
        let q = LEGS.slice()
        if (LEGS_SEL) { const names = LEGS_SEL.split(','); q = q.filter((l) => names.includes(l.want)) }
        const next = () => {
            const spec = q.shift()
            if (spec) grabLeg(spec, (G) => { BANKS[spec.want] = G; next() })
            else replayLeg((G) => { BANKS.Replay = G; finish() })
        }
        next()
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
            banks: (() => {
                const stats = (b) => ({
                    ok: b.ok, bad: b.bad, askip: b.askip, wrong: b.wrong, airFrames: b.airFrames, jumps: b.jumps,
                    bsMed: med(b.bs), bsMax: b.bs.length ? Math.max(...b.bs) : 0,
                    leakColMed: med(b.leakCol.map((l) => l.n)), leakSilMed: med(b.leakSil.map((l) => l.n)),
                    leakColRaw: b.leakCol.map((l) => l.n), leakSilRaw: b.leakSil.map((l) => l.n),
                    leakSilMax: b.leakSil.length ? Math.max(...b.leakSil.map((l) => l.n)) : 0,
                    leakColFrame: (() => {
                        if (!b.leakCol.length) return { n: 0, cx: -1, cy: -1 }
                        const s = [...b.leakCol].sort((a, c) => a.n - c.n)
                        return s[Math.floor(s.length / 2)]
                    })(),
                    segDrop: b.segDrop ? Object.fromEntries(Object.entries(b.segDrop).map((k) => [k[0], Math.round(k[1] / Math.max(b.airFrames, 1))])) : null,
                    silDarkMed: med(b.silDark), silLightMed: med(b.silLight), silShareMed: med(b.silShare),
                    spreadMed: med(b.spread), hwPxMed: med(b.hwPx), spreadN: b.spread.length,
                    spreadMinMrg: b.mrg.length ? Math.min(...b.mrg) : -999, spreadMaxMrg: b.mrg.length ? Math.max(...b.mrg) : -999, mrgN: b.mrg.length,
                    scMed: b.sc.length ? Math.round(med(b.sc) * 1000) / 1000 : 0,
                })
                const out = {}
                for (const k of Object.keys(BANKS)) if (BANKS[k]) out[k] = stats(BANKS[k])
                return out
            })(),
        })
    }
    requestAnimationFrame(stepA)
}), { N: FRAMES, DARK, RH, SH, NG, MOT, ALIGN_MAX, HZ_MARGIN, HZ_PXW, SHIFT, DBG, DG, SNAP, RP_T, BANK_T, LEGS_SEL, SC_DUMP: process.env.SC_DUMP === '1' })

// SC_DUMP=1 → write the annotated grab-pose frame (red = leak outside the
// column, green = silhouette-only coverage, blue = column) for desk review.
if (res && res.dump && res.dump.length) {
    for (const d of res.dump) {
        const { px, W, H } = d
        const ppm = Buffer.alloc(15 + px.length)
        ppm.write(`P6\n${W} ${H}\n255\n`)
        Buffer.from(px).copy(ppm, 15)
        const tag = String(d.want || 'x').toLowerCase()
        writeFileSync(`/tmp/forge/leak-${tag}.ppm`, ppm)
        console.log(`  DUMP  /tmp/forge/leak-${tag}.ppm (${W}x${H}, worst sil=${d.n}px, align dx=${d.bx} dy=${d.by}) — run: sips -s format png /tmp/forge/leak-${tag}.ppm --out /tmp/forge/leak-${tag}.png`)
        console.log(`  DUMP  mask@dx0: col x=${d.col.x}±${d.col.hw} y ${d.col.y0}..${d.col.y1}; riderish centroid=${JSON.stringify(d.riderPx)} simX=${d.sim.x} spd=${d.sim.speed} canvas=${d.cv.w}x${d.cv.h} pxW=${d.pxW} fov=${d.fov} leakX=${d.leakMin && d.leakMin.x}..${d.leakMax && d.leakMax.x}@${d.leakMax && d.leakMax.y} luma=${d.leakMax && d.leakMax.L}`)
        console.log(`  DUMP  capsule endpoints: ${JSON.stringify(d.pts)} names=${JSON.stringify(d.segNames)} knees=${JSON.stringify(d.knees)}`)
    }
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
    const g = res.banks.Indy || emptyBank()
    // FH4 — silhouette coverage at the grab pose, ONCE PER NAMED GRAB (slice
    // 111): slice 110 legislated Indy alone; the same ceilings now hold every
    // authored pose of the THPS ladder (sim.js slice 36: direction at the
    // reach authors the name). Per grab the claim is three-part — the grab
    // latches under its OWN grammar (wrong-latch 0), leakSil median ≤ FH4_MAX
    // over ≥8 samples, and limbs-exposed frames (leakCol ≥ 30px) drop ≥ 50%:
    // the silhouette must swallow what the column alone misses. Red-proof for
    // the machinery is slice 110's (stub skinnedTip — Indy's drop falls under
    // 0.5 alone); authorship is red by construction (hold UP and Indy's plain
    // latches come back wrong-counted — desk-verified slice 111).
    const FH4_MAX = +(process.env.SC_FH4_MAX || 20)
    for (const nm of ['Indy', 'Nosegrab', 'Melon']) {
        const q = res.banks[nm] || emptyBank()
        const dropExp = []
        for (let i = 0; i < q.leakSilRaw.length; i++) {
            const cN = q.leakColRaw[i]
            if (cN >= 30) dropExp.push(1 - q.leakSilRaw[i] / cN)
        }
        const dropMed = dropExp.length ? [...dropExp].sort((a, b) => a - b)[Math.floor(dropExp.length / 2)] : -1
        r.check(`FH4 ${nm} grab-pose coverage: leakSil <= ${FH4_MAX}px median (n>=8), limbs-exposed frames (col>=30px) drop >= 50%, ${nm} authored clean (wrong-latch 0)`,
            q.leakSilRaw.length >= 8 && q.leakSilMed <= FH4_MAX && dropExp.length >= 4 && dropMed >= 0.5 && q.wrong === 0,
            `silN=${q.leakSilRaw.length} silMed=${q.leakSilMed}px dropMed=${dropMed < 0 ? 'n/a' : Math.round(dropMed * 100) + '%'} exp=${dropExp.length} wrong=${q.wrong} jumps=${q.jumps}`)
    }
    // Method — honest INFO since slice 110; slice 112 closed the spine
    // hypothesis, slice 113 the knee/wheel/letter cluster.
    const mq = res.banks.Method || emptyBank()
    const mDropExp = []
    for (let i = 0; i < mq.leakSilRaw.length; i++) if (mq.leakColRaw[i] >= 30) mDropExp.push(1 - mq.leakSilRaw[i] / mq.leakColRaw[i])
    const mDropMed = mDropExp.length ? [...mDropExp].sort((a, b) => a - b)[Math.floor(mDropExp.length / 2)] : -1
    // Slice 114 RE-NAMES the residue a fourth time, with one hypothesis closed
    // by measurement. FALSIFIED here: per-pair zoom MOT (STATE item 1) — bank
    // scMed measures 0.000 at every pose frame (the cam zooms DURING the pop;
    // settledG measures after it), so the scale machinery never fires and was
    // reverted (rule 6); the scMed telemetry stays. KEPT: the px-scaled horizon
    // margin (max(2, 0.2·pxW)) starves the far roofline/fence strips that rode
    // the window top (worst-frame dump: red at the hyP−2 line) and roughly
    // halves the median. The DG centroid trace names the REMAINDER: leak px hug
    // the col EDGE (sil cx lands ~2px past col hw — a leaning arch body
    // outreaches the feet-derived column half-width) and the col-bottom shadow
    // rows — stamp-fit, not domain. LEGISLATION STAYS OFF: post-fix medians
    // ride 0–16px across hops (clean hop → 0, fence-hop → 13–16) vs 19–20
    // pre-fix; any ceiling between separates by hop luck, and slice 112's
    // verdict holds. Next named candidate: col half-width at leaning poses
    // (the hw+6 pad vs the arch lean) — the seam between FH4 col-leak and
    // silhouette coverage.
    console.log(`  INFO  FH4 Method (arch) measured, not legislated — silMed=${mq.leakSilMed}px dropMed=${mDropMed < 0 ? 'n/a' : Math.round(mDropMed * 100) + '%'} wrong=${mq.wrong}: zoom-MOT falsified (scMed≈0 — zoom happens pre-settle); horizon margin halves the median; remainder = col-edge stamp-fit (README slice 114)`)
    console.log(`  INFO  pose-frame lens-change |1−s| median (slice 114 zoom telemetry — scMed≈0 at every bank: the cam zooms DURING the pop, settledG measures after it; the pair compare is honestly translation-only): ${['Indy', 'Method', 'Nosegrab', 'Melon', 'Replay'].map((k) => `${k}=${res.banks[k] ? res.banks[k].scMed.toFixed(3) : '-'}`).join(' ')}`)
    console.log(`  INFO  grab-pose leak centroid (median frame): col=(${g.leakColFrame.cx.toFixed(0)},${g.leakColFrame.cy.toFixed(0)}) n=${g.leakColFrame.n}`)
    // FH4M — AIR-DOMAIN MEASURABILITY (legislated slice 109): the grab-pose
    // pairs must FIT at cruise-level residual. This is load-bearing for the
    // fov stamp and the similarity aligner wired through it: stub feet().fov
    // and every airborne pair askips (the sim cannot undo a scale it cannot
    // see), red alone. Desk: residual 12–14, ceiling 25 = ~1.8x margin.
    r.check('FH4M air-domain measurability: grab-pose ground residual median <= 25 (fov-stamp + similarity align live), >= 8 pose frames, askip <= 6',
        g.ok >= 8 && g.askip <= 6 && g.bsMed <= 25,
        `n=${g.ok} askip=${g.askip} bsMed=${g.bsMed.toFixed(0)} bsMax=${g.bsMax.toFixed(0)}`)
    // FH4R — KICKER-CAM coverage (#3941 slice 111; README honest gap "the
    // kicker-cam (mode 'replay') view is unmeasured"). The replayed Indy grab
    // (drive: restore spawn snapshot → roll from the drop-in → ollie+grab →
    // end run → replay) is gated through replayView() + camPos().mode and
    // measured by the same pipeline as FH4, at ceilings the desk set with a
    // margin. Load-bearing game fix: the render-stamp takes the ACTOR'S
    // heading — during replay `sim` sits frozen in 'over' while replaySim is
    // drawn; revert projectFeet's heading arg and the rider column tilts off
    // the replayed board (red-proof, desk).
    const rp = res.banks.Replay || emptyBank()
    const rpDrop = []
    for (let i = 0; i < rp.leakSilRaw.length; i++) {
        const cN = rp.leakColRaw[i]
        if (cN >= 30) rpDrop.push(1 - rp.leakSilRaw[i] / cN)
    }
    const rpDropMed = rpDrop.length ? [...rpDrop].sort((a, b) => a - b)[Math.floor(rpDrop.length / 2)] : -1
    // The kicker cam frames the replay tighter-to-ground than the live action
    // cam ever does — desk truth: silMed 0px and NO limbs-exposed frame at all.
    // A drop clause demanding ≥4 exposed frames would fail SUCCESS, so the
    // coverage claim is conditional and equally hard: where limbs expose, the
    // silhouette must swallow ≥50%; where none expose, the column leak itself
    // must stay inside a tight band (desk 0–8px; ceiling 30 = honest margin).
    const rpClean = rpDrop.length >= 4 ? rpDropMed >= 0.5 : rp.leakColMed <= 30
    // slice 112 — SEATING clause (see the BANK note): the column half-width
    // must cover the widest rig-endpoint projection about the board centre
    // with ≥2px margin, on ≥8 pose frames. This is what makes the heading
    // stamp load-bearing — column and joints are the same stamp's two views
    // of the replayed actor, and the heading fix is what keeps them aligned:
    // revert projectFeet's actor-heading arg and the banked death heading
    // collapses the column below the joint span (desk: hw 6px vs span ~S) —
    // FH4R reddens alone.
    const rpSeat = rp.spreadN >= 8 && rp.hwPxMed >= rp.spreadMed + 2
    console.log(`  INFO  FH4R seat margin: median=${(rp.hwPxMed - rp.spreadMed).toFixed(0)}px min=${rp.spreadMinMrg.toFixed(0)}px n=${rp.mrgN} — spread=${rp.spreadMed.toFixed(0)} hw=${rp.hwPxMed.toFixed(0)}`)
    r.check(`FH4R replay-cam coverage: replayed-grab pose frames >= 8, askip <= 8, ground residual median <= 30, leakSil <= ${FH4_MAX}px median (n>=8), limbs-exposed frames drop >= 50% where any exist (else column alone <= 30px), and column seated (hw >= rig-endpoint spread + 2, n>=8)`,
        rp.ok >= 8 && rp.askip <= 8 && rp.bsMed <= 30 && rp.leakSilRaw.length >= 8 && rp.leakSilMed <= FH4_MAX && rpClean && rpSeat,
        `n=${rp.ok} bad=${rp.bad} askip=${rp.askip} bsMed=${Number.isFinite(rp.bsMed) ? rp.bsMed.toFixed(0) : '-'} silN=${rp.leakSilRaw.length} silMed=${rp.leakSilMed}px colMed=${rp.leakColMed} exp=${rpDrop.length} dropMed=${rpDropMed < 0 ? 'n/a' : Math.round(rpDropMed * 100) + '%'} seat=${rp.hwPxMed.toFixed(0)}>=${(rp.spreadMed + 2).toFixed(0)}(n=${rp.spreadN}) jumps=${rp.jumps}`)
    if (DBG && g.segDrop) console.log('  INFO  per-segment removal (mean leak px if segment dropped): ' + JSON.stringify(g.segDrop))
    console.log(`  INFO  grab-pose telemetry under the silhouette (DARK=${DARK}): darkRes=${g.silDarkMed.toFixed(2)} lightRes=${g.silLightMed.toFixed(2)} shareMed=${g.silShareMed.toFixed(4)} — air at grab puts the shadow further below the board, so the share runs below the cruise field (INFO)`)
}
r.check('SC3 zero page errors across the audit', errors.length === 0, errors.slice(0, 3).join(' | '))
r.exit(browser)
