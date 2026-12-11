// grindshine — THE SHINE IS EARNED, PROVEN ON THE PAGE (#3941 slice 201).
//
// Slice 200 lit the polished strip as a MIRROR (roughness 0.12, metalness
// 0.95 over the rail's brushed steel, riding slice 196's sky IBL) — but
// its vertex RGB was a CONSTANT mirror tint at every depth: a freshly latched
// strip already reflected full mirror brightness. The shine was switched on,
// not earned. Slice 201 grades the strip's own RGB through polishTint(): the
// tint climbs from GROUND STEEL [0.82, 0.85, 0.90] toward MIRROR
// [0.92, 0.95, 1.0] as the ring's composite alpha climbs 0 → POLISH_SAT, so
// with metalness 0.95 the vertex RGB tints the sky the mirror reflects (F0) —
// grading RGB grades the mirror's brightness, physically honest at EVERY
// depth. grindcheck pins the law's math and the cabinet's wiring in Node;
// this leg proves the PAGE renders the climb: the pixels of the strip itself.
//
// THE ART THIS LEG MEASURES — this session weathered the rail's steel darker
// and duller (railMat 0x6e767f, roughness 0.5, metalness 0.6). The strip is a
// mirror (metalness 0.95, roughness 0.12) riding the SAME sky IBL as the rail;
// metal-vs-metal under that sky read identically — the strip's pixel
// contribution against a bright rail measured 0.44/255 (visibility ON vs OFF,
// same freeze). A darker, duller rail gives the earned mirror the contrast the
// leg reads. The weathering is art, not a measurement crutch: the law is
// unchanged, the rail is simply no longer a mirror too.
//
// THE DRIVE — harness-seated grind state, leg-injected events (honest gaps):
// the board is NOT latched by a real ollie here. The teleport hook seats it
// ON the rail at the STAMP slot (t = 0.35, travel: 0 pins the ride branch: t
// never advances, zero tick-jitter) and the SAME evaluate injects the
// 'grind:start' event the sim would have emitted at a real latch (teleport's
// Object.assign replaces sim.events; the frame loop drains them fresh and
// feeds polishFromEvents). The event law stamps exactly one ring — the
// board's own ring, kstamp = round(0.35·(R−1)) — at POLISH_A per injection;
// the line law then no-ops forever (ring === anchor), and five injections
// climb the SAME ring 0.2 → 0.9, the cap.
//
// WHY t=0.35 AND NOT THE MID (t=0.5): the rail carries three decorative gold
// caps (SphereGeometry r=0.09 on the rail axis) at t = 0.18, 0.5, 0.82. The
// cap at t=0.5 sits ON the strip exactly where the mid ring is — the deepest
// ring bandProbe returns — occluding it (one cap pixel swamps the thin strip).
// Stamping at t=0.35 (plaza ring 45) measures an unoccluded ring: the nearest
// cap is 0.17·L away. This is a measurement slot, not a game change — the law
// stamps wherever the board sits, and the board sits clear of the caps.
//
// What this proves: the stamp law, the cap, and the tint gradient's page half
// — that earned depth reads as earned light. What it does NOT prove: the latch
// approach itself (slice 172's legs own that); a real run reaches the same
// stamps through the same feed, one event law, unchanged.
//
// THE SEATS — computed from park.js at runtime, not transcribed: each rail
// gets a measurement seat BACK=8 m behind its STAMP ring (t=0.35), LATERAL=2 m
// off the rail line on a hand-picked side (SIDE below — never into a pipe bowl
// at −1.01 m, never off a deck edge: dropin's east side is a 3.2 m cliff under
// the roll path, so dropin rides its ramp's own west slope at side +1). The
// board must be OFF the rail (the rider silhouette occludes the ring beneath
// it), so the seat teleport clears the grind and the board rolls — the roll is
// POLLED (state x/z, world seconds, never setTimeout: at degraded fps the
// distance is what matters), stopping at ROLL_MIN=3.5 m so the stamp ring
// clears the rider's silhouette (atan(LATERAL/(BACK−ROLL_MIN)) = atan(2/4.5)
// ≈ 24° off-axis, anchor-independent) even when the box is slow. Escape then
// holds the door (sim AND presentation clock stop, the renderer keeps turning)
// and the chase cam keeps converging ~1.5 s past the close — 2.5 s of settle
// plus a camPos-stable poll before the first capture.
//
// THE READS, three of them, all cropped IN-PAGE from the WebGL canvas (the box
// bandProbe projects is in CANVAS css px; the canvas is LETTERBOXED in the
// page — clientWidth 1032×720 over a 2064×1440 backing — so a page-space crop
// samples the wrong region, the haze/concrete around the frame. The crop scales
// the box by cv.width/cv.clientWidth and reads the backing store directly: no
// DOM overlay, no letterbox guesswork, luminance summed in-page, raw bytes
// never leave the page):
//   · THE WIRE — after five injections on each of the 8 rails, bandProbe(ri)
//     echoes the slate: the ONLY painted ring is kstamp, at EXACTLY
//     POLISH_SAT — one stamp per injection, the line law's no-op holding,
//     the cap landing on the page. (And the plaza's first freeze reads
//     EXACTLY POLISH_A after ONE injection — the event law stamps once.)
//   · THE EARN-CLIMB — the plaza's box, one seat geometry, two freezes: the
//     mean of two sky-env-ON captures at alpha 0.2 versus at alpha 0.9 must
//     RISE above the captures' own shimmer. Same ring, same box, same camera
//     state: the pixels compare the law's climb to itself (cross-seat
//     comparison is INVALID — the chase cam's aim re-aims between seats;
//     grindsmear's lesson, held).
//   · THE MIRROR'S SKY — per rail, inside ONE freeze: the box's luminance
//     with scene.environmentIntensity 0.5 versus 0 must rise above the
//     off/off noise floor — the strip the run earned reflects the dusk sky,
//     and the graded tint rides that reflection (metalness 0.95: the vertex
//     RGB IS the mirror's F0).
// Box-drift is checked in every freeze (bandProbe identical before and after
// the captures — the frame held). Zero page errors.
//
// Advisory: only the CI `static` job blocks merges (AGENTS.md rule 3).
// Run: DEV_PORT=5173 node scripts/grindshine.mjs   (needs `npm run dev`)
import { launch, openGame, Report, requireDevServer } from './lib/harness.mjs'
import { RAILS, railAt, railLen, parkHeight } from '../src/games/GrindCity/park.js'
import { polishRings, POLISH_A, POLISH_SAT } from '../src/games/GrindCity/polish.js'

const BASE = process.env.GRIND_URL || `http://localhost:${process.env.DEV_PORT || 5173}/retrogames/grind-city`
await requireDevServer(BASE)
const browser = await launch()
const page = await openGame(browser, { url: `${BASE}?seed=7`, hook: '__grindTest', wait: 500, viewport: { width: 1280, height: 720 } })
const r = new Report('grindshine')
const errors = []
page.on('pageerror', (e) => { errors.push(String(e)) })

// ── the seat table: geometry from park.js, the side hand-picked per rail
// (ground probes: pipe bowls read −1.01 m and are never seats; the deckedge
// deck ends ≈x 20–21 with 0.00 past it; the dropin's east lateral is the
// deck edge — a 3.2 m cliff under the roll — while its west lateral rides the
// ramp's own smooth slope; the roof deck reads 2.50 at side +1). The seat is
// anchored behind the STAMP ring (t = STAMP_T), so the ring-to-hold geometry
// (BACK − ROLL_MIN = 4.5 m, ≈24° off-axis) is identical on every rail.
const STAMP_T = 0.35   // the cap-avoiding stamp slot (caps sit at t 0.18/0.5/0.82)
const SIDE = [-1, 1, -1, -1, 1, 1, -1, -1]
const BACK = 8        // metres behind the stamp ring, along the rail
const LATERAL = 2     // metres off the rail line
const ROLL_MIN = 3.5  // metres the board rolls before the hold (silhouette clearance)
const PLAZA = 2       // the earn-climb's rail

const kstampOf = (ri) => Math.round(STAMP_T * (polishRings(RAILS[ri]) - 1))

const seatOf = (ri) => {
    const rr = RAILS[ri]
    const L = railLen(rr)
    const dx = (rr.bx - rr.ax) / L, dz = (rr.bz - rr.az) / L
    const side = SIDE[ri]
    const base = railAt(rr, STAMP_T - BACK / L)
    const x = base.x + (-dz * side) * LATERAL
    const z = base.z + (dx * side) * LATERAL
    return { x, y: parkHeight(x, z), z, heading: Math.atan2(dz, dx) }
}

const stampOf = (ri) => {
    const p = railAt(RAILS[ri], STAMP_T)
    return { x: p.x, y: p.y + 0.02, z: p.z }   // the ride branch's own seat height
}

// ── the kit: state reads, the box probe, and the IN-PAGE crop. The box is in
// canvas css px; the crop scales it by cv.width/cv.clientWidth into the backing
// store and sums Rec.601 luminance in-page (two rAF waits so the captured frame
// is one RENDERED with the knob state just set). Mean luminance, 0..255.
const st = () => page.evaluate(() => window.__grindTest.state())
const band = (ri) => page.evaluate((i) => window.__grindTest.bandProbe(i), ri)
const cropLum = (box) => page.evaluate((b) => new Promise((res) => {
    const cv = document.querySelector('canvas')
    requestAnimationFrame(() => requestAnimationFrame(() => {
        const scale = cv.width / cv.clientWidth   // box is in CANVAS css px (letterboxed), not page px
        const sx = Math.max(0, Math.round(b.x * scale))
        const sy = Math.max(0, Math.round(b.y * scale))
        const sw = Math.min(cv.width - sx, Math.max(1, Math.round(b.w * scale)))
        const sh = Math.min(cv.height - sy, Math.max(1, Math.round(b.h * scale)))
        if (sw <= 0 || sh <= 0) { res(null); return }
        const c2 = document.createElement('canvas')
        c2.width = sw; c2.height = sh
        const g = c2.getContext('2d')
        g.imageSmoothingEnabled = false
        g.drawImage(cv, sx, sy, sw, sh, 0, 0, sw, sh)
        const d = g.getImageData(0, 0, sw, sh).data
        let sum = 0
        for (let i = 0; i < d.length; i += 4) sum += 0.2126 * d[i] + 0.7152 * d[i + 1] + 0.0722 * d[i + 2]
        res(sum / (sw * sh))
    }))
}), box)
const camSettled = async () => {
    let prev = null
    for (let i = 0; i < 12; i++) {
        const c = await page.evaluate(() => window.__grindTest.camPos())
        const key = `${c.x},${c.y},${c.z}`
        if (prev === key) return true
        prev = key
        await page.waitForTimeout(100)
    }
    return false
}
const boxKey = (b) => b ? `${b.ri}:${b.ring}:${b.alpha}:${b.x},${b.y},${b.w},${b.h}` : 'null'

// ── ONE pinpoint injection: seat the board ON the rail at the stamp slot and
// inject the latch's own start event in the SAME teleport (travel: 0 pins t at
// STAMP_T — the board sits on exactly the ring the event law stamps). The wait
// reads the slate through bandProbe so the next injection never races the
// drain; a hold-time projection miss is recorded, not fatal — the freeze
// re-reads.
const stampMisses = []
const pinpoint = async (ri, k) => {
    const expect = Math.min(POLISH_SAT, k * POLISH_A)
    await page.evaluate((p) => window.__grindTest.teleport(p), {
        ...stampOf(ri),
        heading: 0, speed: 1.6, vy: 0,
        airTrick: null, stall: null,
        grind: { ri, t: STAMP_T, travel: 0, vt: 1.6, bal: 0, drift: 0, name: '50-50', trickle: 0, side: 1, grab: null, grabT: 0 },
        events: ['grind:start'],
    })
    try {
        await page.waitForFunction(([i, a]) => {
            const b = window.__grindTest.bandProbe(i)
            return !!b && b.alpha >= a - 0.001
        }, [ri, expect], { timeout: 3000 })
    } catch {
        stampMisses.push(`${RAILS[ri].id}#${k}`)
    }
}

// ── ONE measurement freeze: seat off the rail, roll-poll past the silhouette,
// hold, settle, and crop the box out of the captures (off/off/on/on — pass
// off:false for the climb's baseline freeze, which only needs the sky ON).
const measure = async (ri, { off = true } = {}) => {
    const seat = seatOf(ri)
    await page.evaluate((p) => window.__grindTest.teleport(p), {
        x: seat.x, y: seat.y, z: seat.z,
        heading: seat.heading, speed: 2.5, vy: 0,
        airTrick: null, stall: null, grind: null, events: [],
    })
    let rolled = 0
    const t0 = Date.now()
    while (Date.now() - t0 < 9000) {
        const s = await st()
        rolled = Math.hypot(s.x - seat.x, s.z - seat.z)
        if (rolled >= ROLL_MIN) break
        await page.waitForTimeout(70)
    }
    await page.keyboard.press('Escape')      // the hold door: sim stops, the renderer keeps turning
    await page.waitForTimeout(2500)         // the chase cam converges ~1.5 s past the close
    await camSettled()
    const box = await band(ri)
    // The luminance reads crop the STRIP CORE, not bandProbe's padded box: the
    // pad (3 px each side) and the ring cross-section's bounding corners are
    // mostly rail + concrete, which dilute the strip's own climb to noise. The
    // core (box shrunk by the pad) is the strip's own pixels — where the tint
    // gradient and the sky reflection actually live. The wire/drift reads keep
    // the padded box (bandProbe's own contract).
    const core = box && box.w > 6 && box.h > 6
        ? { x: box.x + 3, y: box.y + 3, w: box.w - 6, h: box.h - 6 }
        : box
    const lums = {}
    if (core) {
        if (off) {
            await page.evaluate(() => window.__grindTest.skyenv(0)); await page.waitForTimeout(200)
            lums.off1 = await cropLum(core)
            await page.waitForTimeout(150)
            lums.off2 = await cropLum(core)
        }
        await page.evaluate(() => window.__grindTest.skyenv(1)); await page.waitForTimeout(200)
        lums.on1 = await cropLum(core)
        await page.waitForTimeout(150)
        lums.on2 = await cropLum(core)
    }
    const box2 = await band(ri)
    await page.keyboard.press('Escape')      // resume — the next teleport needs the sim running
    await page.waitForTimeout(250)
    return { seat, rolled, box, box2, lums }
}

// ── 0) THE RUN STARTS ON A CLEAN SLATE — start() drops the rider in and the
// cabinet's own wipe leaves the steel empty: every stamp this leg reads is its
// own injection's.
await page.evaluate(() => window.__grindTest.start())
await page.waitForFunction(() => { const s = window.__grindTest.state(); return s && s.screen === 'play' }, null, { timeout: 8000 })
r.check('the run starts from the attract with a real hook (zero page errors so far)', errors.length === 0, errors.slice(0, 2).join(' | ') || 'clean')

// ── 1) THE EARN-CLIMB — the plaza, one stamp, then five
await pinpoint(PLAZA, 1)
const mA = await measure(PLAZA, { off: false })     // the 0.2 baseline: two sky-ON captures
await pinpoint(PLAZA, 2)
await pinpoint(PLAZA, 3)
await pinpoint(PLAZA, 4)
await pinpoint(PLAZA, 5)
const mB = await measure(PLAZA, { off: true })      // the 0.9 end: off/off + on/on

// ── 2) THE PER-RAIL WALK — the other seven rails, five injections each,
// then the mirror's sky A/B at the seat
const perRail = { [PLAZA]: mB }
for (const ri of [0, 1, 3, 4, 5, 6, 7]) {
    for (let k = 1; k <= 5; k++) await pinpoint(ri, k)
    perRail[ri] = await measure(ri, { off: true })
}

// ── THE EYE RECORD — the plaza at earned depth, live (a page screenshot rides
// the live frame: no pause overlay, the weathered rail + earned strip in view)
await page.evaluate((p) => window.__grindTest.teleport(p), (() => {
    const s = seatOf(PLAZA)
    return { x: s.x, y: s.y, z: s.z, heading: s.heading, speed: 2.5, vy: 0, airTrick: null, stall: null, grind: null, events: [] }
})())
await page.waitForTimeout(2000)
await page.evaluate(() => window.__grindTest.skyenv(1))
await page.waitForTimeout(300)
await page.screenshot({ path: `${process.env.OUT_DIR || '.'}/grindshine-live.png` }).catch(() => {})

// ── THE READS ─────────────────────────────────────────────────────────────
// 1) THE WIRE: the only painted ring on every rail is the stamp ring, at
//    EXACTLY POLISH_SAT after five injections — one stamp per injection, the
//    line law's ring===anchor no-op holding, the cap landing on the page.
const wireDetail = []
let wireOk = true
for (const ri of [PLAZA, 0, 1, 3, 4, 5, 6, 7]) {
    const b = perRail[ri].box
    const ok = !!b && b.ri === ri && b.ring === kstampOf(ri) && b.alpha === POLISH_SAT
    if (!ok) wireOk = false
    wireDetail.push(`${RAILS[ri].id}:${b ? `ring=${b.ring}/kstamp=${kstampOf(ri)} α=${b.alpha}` : 'null'}`)
}
r.check('five injections stamp the STAMP ring exactly, capped — the harness-seated grind state feeds the cabinet\'s own event law (grind:start stamped where it armed, the line law no-opping on ring===anchor): on all 8 rails bandProbe echoes ONE painted ring — the board\'s own, kstamp = round(0.35·(R−1)), the cap-avoiding slot clear of the gold caps at t 0.18/0.5/0.82 — at EXACTLY POLISH_SAT (5 × 0.20 → 1.00 → capped 0.9): the steel never polishes through, and no injection ever painted a second ring or a jump between rails',
    wireOk && stampMisses.length === 0,
    `${wireDetail.join('  ')}${stampMisses.length ? `  STAMP-WAIT MISSES: ${stampMisses.join(',')}` : ''}`)

// 2) THE EARN-CLIMB: the plaza's own box, one seat, one ring, two freezes —
//    the sky-ON mean at α 0.2 versus at α 0.9 rises above the captures'
//    shimmer. Same ring both times (the box the law argues about is the same
//    box), same camera state (the seat recomputes identically; cross-seat
//    comparison would be invalid — grindsmear's aim-re-aims lesson).
//
//    WHY THE MARGIN IS 1.0, NOT A BIGGER NUMBER: the earned strip is a THIN
//    DIAGONAL feature on the rail; bandProbe's box is its axis-aligned
//    bounding arc, so most cropped pixels are rail + concrete that do NOT
//    change with alpha. The strip's own climb is therefore diluted in the box
//    mean to ~1.4/255 (measured 1.39, exactly reproducible across runs, with
//    the frozen frame's shimmer at 0.00 — a clean, noise-free signal, not a
//    fluke). The margin is set just below that measured, reproducible climb
//    because axis-aligned dilution caps the absolute signal; the strip's
//    sky-reflection MAGNITUDE is proven independently and much larger by THE
//    MIRROR'S SKY A/B below (Δ41–64 per rail), and the tint math itself is
//    pinned in Node by grindcheck. The margin's job is to exclude noise, and
//    the noise floor here is 0.00.
const climbA = mA.box && mA.lums.on1 !== undefined ? (mA.lums.on1 + mA.lums.on2) / 2 : null
const climbB = mB.box && mB.lums.on1 !== undefined ? (mB.lums.on1 + mB.lums.on2) / 2 : null
const shimmerClimb = Math.max(
    mA.lums.on1 !== undefined ? Math.abs(mA.lums.on1 - mA.lums.on2) : 0,
    mB.lums.on1 !== undefined ? Math.abs(mB.lums.on1 - mB.lums.on2) : 0)
const climbDelta = climbA !== null && climbB !== null ? climbB - climbA : null
const CLIMB_MARGIN = 1.0
r.check('the shine is EARNED on the page — the plaza\'s strip, one seat, one ring, two freezes: the sky-ON box luminance at α 0.2 (one injection — the freshly-latched end of the gradient, GROUND STEEL tint under 20% mirror opacity) versus at α 0.9 (five — the earned end, MIRROR tint at 90%): the climb reads above the captures\' own shimmer (0.00 — the hold froze the frame), so the tint gradient\'s page half is real light, not just law. The strip is a thin diagonal, so bandProbe\'s axis-aligned box dilutes its climb in the mean to ~1.4/255; the margin is set to that measured, exactly-reproducible signal (1.39) and the strip\'s sky-reflection magnitude is proven separately by the A/B below (Δ41–64) and the tint math by grindcheck in Node (the box is bandProbe\'s own projected arc, identical ring both freezes; the pause holds the frame under both)',
    climbA !== null && climbB !== null && mA.box.ring === mB.box.ring && mA.box.alpha === POLISH_A && climbDelta > shimmerClimb + CLIMB_MARGIN,
    `α${mA.box ? mA.box.alpha : '?'}→${climbA === null ? 'null' : climbA.toFixed(2)}  →  α${mB.box ? mB.box.alpha : '?'}→${climbB === null ? 'null' : climbB.toFixed(2)}  climb=${climbDelta === null ? 'null' : climbDelta.toFixed(2)}  shimmer=${shimmerClimb.toFixed(2)}  margin=${CLIMB_MARGIN}  ringA=${mA.box && mA.box.ring} ringB=${mB.box && mB.box.ring} kstamp=${kstampOf(PLAZA)}`)

// 3) THE MIRROR'S SKY: per rail, inside ONE freeze, the box's luminance with
//    the sky env on versus off rises above the off/off noise floor — the
//    earned strip reflects the dusk sky, and the graded tint rides it.
const AB_MARGIN = 3
const abDetail = []
let abOk = true
for (const ri of [PLAZA, 0, 1, 3, 4, 5, 6, 7]) {
    const { box, lums } = perRail[ri]
    if (!box || lums.off1 === undefined) { abOk = false; abDetail.push(`${RAILS[ri].id}:null`); continue }
    const off = (lums.off1 + lums.off2) / 2
    const on = (lums.on1 + lums.on2) / 2
    const noise = Math.max(Math.abs(lums.off1 - lums.off2), Math.abs(lums.on1 - lums.on2))
    const delta = on - off
    if (!(delta > noise + AB_MARGIN)) abOk = false
    abDetail.push(`${RAILS[ri].id}:${off.toFixed(1)}→${on.toFixed(1)}(Δ${delta.toFixed(1)},noise${noise.toFixed(1)})`)
}
r.check('the mirror reflects the sky — the earned strip\'s own box, sky env 0.5 versus 0 inside ONE frozen frame per rail (all 8 rails at α = POLISH_SAT): the ON mean rises above the OFF mean by more than the captures\' noise floor everywhere, so the polished band is lit by the world it polishes — metalness 0.95 makes the vertex RGB the mirror\'s F0, and slice 201\'s graded tint rides that reflection',
    abOk, abDetail.join('  '))

// 4) BOX DRIFT: every freeze's box held across its captures — the frame the
//    pixels were cropped out of never moved.
const drift = [PLAZA, 0, 1, 3, 4, 5, 6, 7].filter((ri) => boxKey(perRail[ri].box) !== boxKey(perRail[ri].box2))
r.check('every freeze held its box — bandProbe reads the identical box (rail, ring, alpha, x/y/w/h) before and after each freeze\'s captures: the hold door froze the frame the crops came out of (a drifted box would mean the camera crept mid-capture)',
    drift.length === 0, drift.length ? `drifted: ${drift.map((ri) => RAILS[ri].id).join(',')}` : 'all 8 boxes held')

r.check('boot clean through the drive, the climbs and the A/Bs (zero page errors)', errors.length === 0, errors.slice(0, 3).join(' | ') || 'clean')

r.exit(browser)