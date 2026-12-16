// grindarcdrive — #3941 slice 67, the paint CURVATURE proven IN THE PAGE.
// grindcheck WORDS67 pins the arc table against the live saddle; what Node
// cannot see is the cabinet's ribbon: arcWordGeometry actually fanning the
// plate's rows (slice 70: resampled to fifteen), so the word bends along the
// line AND its drawn edge stays smooth. This drive reads the posed geometry
// through __grindTest.deckPaint (arc rows + local row midpoints + boundary
// edge) and checks:
//   1) seed 7's 25 arc values in the page == the table EXACTLY, and the
//      LAND word's rows drift one way while the RAIL's drift the other —
//      real bend in page geometry, mirrored by sign;
//   2) fresh leases arm crisp with the fan already bent (op ≈ 1, visible);
//   3) teach-until-ridden survives the bend: riding the face wipes S, and
//      a board dropped on the LAND station wipes K where physics pays;
//   4) an unfinished flip still kills, and the restart re-arms the same
//      bent plates — zero page errors throughout;
//   5) #3941 slice 71 (SPELL THE LEASE, live): the drop-in card ramps its
//      roster word-by-word inside the card window, the SKATE chip kicks and
//      colours MOVED/HELD per park.leaseMoversAt, and the deck paint breathes
//      for exactly the NEXT objective's word (and hands the breath over when
//      a letter banks).
// Two PNGs for the human eye: the carved LAND from just off the deck, and
// the eastward-bent RAIL on the pipe exit.
import { launch, openGame, Report, requireDevServer } from './lib/harness.mjs'
import { deckWordsAt, parkHeight, SESSIONS, ARC_D, tourPathAt, recapPathAt, lettersAt, TOUR_DOLLY, TOUR_EDGE_TARGET, tourBoundsOf, tourBreathAt, tourFlyPoseAt, tourArcScaleAt, tourArcPeakAt, TOUR_PEAK_MIN, TOUR_FLY, TOUR_ARC } from '../src/games/GrindCity/park.js'

const BASE = process.env.GRIND_URL || `http://localhost:${process.env.DEV_PORT || 5173}/retrogames/grind-city`
// #3941 slice 83 / #4616 calibration — the share of each leg's DESIGNED bow
// the real camera must show, and the settled-card size that proves the live
// probe isn't a dead channel. Measured 2026-12-03 on the M1 rig: attract leg
// ratios 0.99/0.99 (maxDev 2.77 of 2.80), recap leg ratios 0.99/0.99,
// settles pre-#4620 i0 0.13 s of 0.71 (fov breath), i1 0.00. Slice 84's
// real-time tick (#4620) lands the card SETTLED even at the cut-in — drift
// re-measured 0.00/0.71 on the combined base — so the settle law keeps its
// generous drift tolerance as feed-forward insurance, and proves the probe
// alive through the settled card size instead of a drift floor. LEGARC keeps
// margin over software-rendered CI, where frame-lag eats more.
const LEGARC = Number(process.env.LEGARC || '0.55')
const SETTLEREF = Number(process.env.SETTLEREF || '40')   // px — findability floor, same bar as the portrait leg
const r = new Report('grindarcdrive')
await requireDevServer(BASE)
const browser = await launch()
const page = await openGame(browser, { url: `${BASE}?seed=7`, hook: '__grindTest', wait: 400 })
let pageErrors = 0
page.on('pageerror', () => { pageErrors++ })
const paint = () => page.evaluate(() => window.__grindTest.deckPaint())
const state = () => page.evaluate(() => window.__grindTest.state())

// ribbon midpoints, pure math mirror of art.arcWordGeometry: joint-walk with
// the row yaws, midpoints = (P_k + P_k+1)/2. Slice 70: the cabinet feeds the
// ribbon through resampleDevs first, so the mirror does too — and it is an
// INDEPENDENT re-timing (written from the slice-70 spec, not imported), so
// agreement between page and mirror is a real proof, not a tautology.
const resample70 = (devs) => {
    const HH = 0.45, N = 15
    const STEP = (2 * HH) / N
    const q = (ARC_D[ARC_D.length - 1] - ARC_D[0]) / (ARC_D.length - 1)
    const out = []
    for (let k = 0; k < N; k++) {
        const v = -HH + (k + 0.5) * STEP
        const t = Math.min(Math.max((v - ARC_D[0]) / q, 0), ARC_D.length - 1)
        const i = Math.min(Math.floor(t), ARC_D.length - 2)
        out.push(devs[i] + (devs[i + 1] - devs[i]) * (t - i))
    }
    return out
}
const mid67 = (devs) => {
    const STEP = 0.9 / devs.length
    const P = [[0, -0.45]]
    for (let i = 0; i < devs.length; i++) P.push([P[i][0] + Math.sin(devs[i]) * STEP, P[i][1] + Math.cos(devs[i]) * STEP])
    return P.slice(0, -1).map((p, k) => [(p[0] + P[k + 1][0]) / 2, (p[1] + P[k + 1][1]) / 2])
}

const W7 = deckWordsAt(7)
await page.keyboard.press('Space')
await page.waitForTimeout(250)
let p7 = await paint()
r.check('seed 7 arms crisp AND the arc rows in the page == the table EXACTLY (all 25 numbers, 4 dp)',
    p7.length === 5 && p7.every((d, j) => d.vis && d.op > 0.9 && d.word === W7[j].word
        && d.arc && d.arc.length === 5 && d.arc.every((a, k) => Math.abs(a - W7[j].arc[k]) < 1e-4)),
    p7.map((d) => `${d.word}@${d.op}`).join(' '))

const devOf = (W) => W.arc.map((a) => a - W.yaw)
let geoOK = true, drift = []
for (let j = 0; j < 5; j++) {
    const exp = mid67(resample70(devOf(W7[j])))
    const got = p7[j].rows
    if (!got || got.length !== 15) { geoOK = false; continue }
    for (let k = 0; k < 15; k++) {
        if (Math.hypot(got[k][0] - exp[k][0], got[k][1] - exp[k][1]) > 0.02) geoOK = false
    }
    drift.push(W7[j].word + ':' + (got[14][0] - got[0][0]).toFixed(3))
}
// #7966 — the drift bar is ONE RIBBON-ROW PITCH (0.06 m = 2·PLATE_HH / 15),
// recalibrated after 0548169 (#7800 momentum slice) re-froze SADDLE_ARCS to
// six-digit MEASURED headings. The TIP lease's LAND row used to deviate
// [−0.078 … −0.274] (drift ≈ −0.14; the slice-67 README measured −0.129 m),
// and the re-measured row deviates [0 … −0.196]: the SAME 0.196-rad sweep
// WORDS67's own bend-honesty law pins (LAND monotone ≥ 0.15 every lease,
// devs capped 0.6), less total bend across the plate, drift −0.071 m. The
// table IS the physics (WORDS67 audits every crossing ±0.01 rad against the
// live re-drive, grindcheck green on main) and the page renders it faithfully
// (the mirror law in this same check passes), so the stale ±0.08 bar was the
// only thing out of date — it was calibrated on pre-momentum geometry and
// #7800 re-grounded grindcheck but never re-ran this advisory suite (nightly
// does not run it, which is why the 9 mm miss sat unseen until #7966).
// One row pitch is the honest floor for "the bend is real": the word's last
// row midpoint sits at least one full row to the side of its first. Fail-once
// under the new bar, in this check's own mirror: the WORDS67 mutants flatten
// the row (drift 0.000) or reverse the bend (+0.071) — both still red.
// Measured margins on the shipped geometry: LAND −0.071 (1.19×), RAIL +0.131
// (2.18×), the flats exact at 0.000 (law ≤ 0.005 untouched).
r.check('#3941 slice 70 the plates are bent 15-row RIBBONS in page geometry: every row midpoint sits on the resampled mirror within 2 cm, the carved LAND drifts one way across the plate (< −0.06 m = one ribbon-row pitch, #7966) while the RAIL drifts the other (> +0.06 m), and the straight words do not drift at all (|Δ| ≤ 0.005)',
    geoOK && drift.length === 5
    && (() => {
        const g = (wd) => p7[W7.findIndex((W) => W.word === wd)].rows
        return g('LAND')[14][0] - g('LAND')[0][0] < -0.06
            && g('RAIL')[14][0] - g('RAIL')[0][0] > 0.06
            && ['TIP', 'FLOOR', 'DOOR'].every((wd) => Math.abs(g(wd)[14][0] - g(wd)[0][0]) <= 0.005)
    })(),
    drift.join(' '))

// #3941 slice 70 — SMOOTH THE RIBBON, measured ON THE PAGE: the drawn
// boundary polyline (hook `edge`, the plate's own x/z corners) must turn at
// most 0.032 rad (1.8°) at ANY joint and sag at most 2.0 mm off its
// neighbour-chords. The shipped 5-row plate measured 5.25°/9.12 mm — ≈2 px
// dog-leg at 5 m on a DPR-2 phone; the 15-row ribbon must land sub-pixel
// (expected 1.63°/1.19 mm ≈ 0.28 px). Same law against the OLD 5-row
// mirror inline, so the improvement is pinned, not asserted.
const kinkSag70 = (pts) => {
    let kink = 0, sag = 0
    for (let i = 1; i < pts.length - 1; i++) {
        const v1 = [pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]]
        const v2 = [pts[i + 1][0] - pts[i][0], pts[i + 1][1] - pts[i][1]]
        kink = Math.max(kink, Math.abs(Math.atan2(v1[0] * v2[1] - v1[1] * v2[0], v1[0] * v2[0] + v1[1] * v2[1])))
        const dx = pts[i + 1][0] - pts[i - 1][0], dy = pts[i + 1][1] - pts[i - 1][1]
        const L = Math.hypot(dx, dy); if (L > 1e-9) sag = Math.max(sag, Math.abs((pts[i][0] - pts[i - 1][0]) * dy - (pts[i][1] - pts[i - 1][1]) * dx) / L)
    }
    return { kink, sag }
}
const edgeMirror = (devs) => {
    const HW = 1.2, HH = 0.45
    const STEP = (2 * HH) / devs.length
    const dJ = [devs[0]]
    for (let i = 1; i < devs.length; i++) dJ.push((devs[i - 1] + devs[i]) / 2)
    dJ.push(devs[devs.length - 1])
    const P = [[0, -HH]]
    for (let i = 0; i < devs.length; i++) P.push([P[i][0] + Math.sin(devs[i]) * STEP, P[i][1] + Math.cos(devs[i]) * STEP])
    const pts = []
    for (let i = 0; i <= devs.length; i++) pts.push([P[i][0] - Math.cos(dJ[i]) * HW, P[i][1] + Math.sin(dJ[i]) * HW])
    return pts
}
let pageK = 0, pageS = 0, edgeOK = true
for (const d of p7) {
    if (!d.edge || d.edge.length !== 16) { edgeOK = false; continue }
    const ks = kinkSag70(d.edge)
    pageK = Math.max(pageK, ks.kink); pageS = Math.max(pageS, ks.sag)
}
let oldK = 0
for (let j = 0; j < 5; j++) oldK = Math.max(oldK, kinkSag70(edgeMirror(devOf(W7[j]))).kink)
r.check('#3941 slice 70 the DRAWN edge is smooth on the page: over all five armed plates (16-point right boundary each) no boundary vertex turns more than 0.032 rad (1.8°) and none sags more than 2.0 mm off its neighbour-chord — while the mirror of the SHIPPED 5-row shape measures > 0.05 rad (the dog-leg the resample was bought to kill)',
    edgeOK && pageK <= 0.032 && pageS <= 0.002 && oldK > 0.05,
    `page kink=${(pageK * 180 / Math.PI).toFixed(2)}° sag=${(pageS * 1000).toFixed(2)}mm old-mirror kink=${(oldK * 180 / Math.PI).toFixed(2)}°`)

// #3941 slice 68→69 — page geometry of the hug: seatWordGeometry must
// actually have baked park.wordSeatDy into the plates. The hook measures each
// plate's own vertices against the DRAWN mesh (meshHeightAt + CLEAR) in the
// live scene — the surface the player sees, not the analytic ideal. Slice 68's
// analytic target left up to 66 mm of float at LIP and buried FLOOR 4 mm
// inside a facet; every vertex must now sit ≤ 3 mm above the triangulation.
const resids = p7.map((d) => `${d.word}:${d.resid}`)
r.check('#3941 slice 69 the hug is page geometry: every vertex of every armed plate sits within 3 mm of the DRAWN mesh (meshHeightAt + CLEAR) on the live page (all five resids ≤ 0.003) — the seat park promises is the seat art bakes, against the surface the player actually sees',
    p7.every((d) => typeof d.resid === 'number' && d.resid >= 0 && d.resid <= 0.003),
    resids.join(' '))

// #3941 slice 71 — SPELL THE LEASE, live (seed 7 = THE TIP). Headless Chrome
// draws this scene ~15 fps and, since slice 84 (#4620), presentation ticks in
// REAL seconds — the ramp is still measured on the CARD'S OWN clock (hook t),
// the same clock the WORDS71 node law pins the reveal formula to, because the
// node-side poll can only sample as fast as it can round-trip (see the slice-85
// cadence gate below). Prove per sample: n tracks
// the formula within one beat, never steps back, first lit beat is n=1, the
// fifth word lands at card t ≈ 1.0 s (elapsed 4·0.55 = 2.2 s, still 0.3 s
// before the fade — the lease reads complete while fully lit), movers stay
// [1,1,1,1,0] while armed, a kick is caught (scale > 1.05), and at full
// reveal the chip boxes colour the truth BANK-aware: banked gold, moved
// orange, E held green. Deck law: at every sample only the nx letter's plate
// may leave white (banked plates included — the breath hands over), and every
// letter seen at nx dipped its plate below g=0.85 and recovered above 0.92.
const spellPoll = async (capMs, hold) => {
    const out = []
    const t0 = Date.now()
    let sawCard = false
    while (Date.now() - t0 < capMs) {
        if (hold) await hold()   // slice 85 (#4621): optional ~every-sample hold,
        // the slice-76 far-corner pattern — keeps a parked board parked against
        // gravity drift, so nothing banks (or nearly banks) inside the card.
        const s = await page.evaluate(() => ({
            sp: window.__grindTest.leaseSpell(),
            banked: Object.keys(window.__grindTest.state().letters || {}),
            chip: [...document.querySelectorAll('[data-q="letters-chip"] b')].map((b) => b.style.color + '|' + b.style.transform),
            g: window.__grindTest.deckPaint().map((d) => d.g),
        }))
        // #3941 slice 86 (#4621 item 4): stamp the sample's own cadence — the
        // distance from the previous completed poll. On an idle box that is the
        // 110 ms grid + round-trip; when lanes contend for Chrome it coarsens
        // and strict card-clock windows start measuring the harness.
        const rt = Date.now()
        s.rt = rt
        s.gap = out.length ? rt - out[out.length - 1].rt : 0
        out.push(s)
        if (s.sp.n > 0) sawCard = true
        else if (sawCard) break
        await page.waitForTimeout(110)
    }
    return out
}
// Cadence gate (#4621 item 4's fix shape): assert a strict card-clock bound
// only when the poll was keeping up (previous sample ≤ 150 ms away), and let
// sample-count minima shrink with the measured cadence (the card's designed
// seconds are fixed, so a slower grid simply collects fewer samples).
const cadMid = (S) => { const gs = S.slice(1).map((s) => s.gap).sort((a, b) => a - b); return gs.length ? gs[Math.floor(gs.length / 2)] : 0 }
const minN86 = (base, mid) => mid > 150 ? Math.max(3, Math.ceil(base * 110 / mid)) : base
// #4621 item 3: the park-farthest corner for seed 7 (slice-76's pattern hoisted
// early) — the point that sits furthest from every station, so a parked board
// keeps the arrow on one letter and banks nothing while the card spells.
const far86 = (() => {
    let best = { x: 0, z: 0 }, bestD = -1
    for (let x = -34; x <= 34; x += 2) for (let z = -30; z <= 30; z += 2) {
        const d = Math.min(...lettersAt(7).map((s) => Math.hypot(x - s.x, z - s.z)))
        if (d > bestD) { bestD = d; best = { x, z } }
    }
    return { ...best, y: parkHeight(best.x, best.z) }
})()
const hold86 = () => page.evaluate((p) => window.__grindTest.teleport({ x: p.x, z: p.z, y: p.y, air: false, speed: 0 }), far86)
{
    // Slice-85 re-anchor (#4621 items 3+4): with the card running 3.2 REAL s
    // since #4620, a poll racing the attract's own arm moment now loses the
    // first beat — n = 1 comes and goes before a contended round-trip returns
    // (the frame-era's 15–20 s card hid this). The leg arms its OWN card:
    // start(), park on the far flat so nothing banks inside the card's
    // seconds, then poll from the arm — the deterministic shape the RESTART
    // leg already proved. Banked-gold and the handover are measured with
    // REAL banks by the slice-74/76 legs; this leg measures the spell itself
    // on the card's own clock.
    await page.bringToFront()
    await page.evaluate(() => window.__grindTest.start())
    // NO phase-play wait: start the poll BEFORE the card can arm (the run's
    // entry camera-settle delays arming by a variable beat) — leading n=0
    // samples are fine, the poll runs until lit; then the first lit sample
    // lands ≤ 110 ms after arming and catches beat 1 deterministically.
    const S71 = await spellPoll(9000, hold86)
    const lit = S71.filter((s) => s.sp.n > 0)
    const cad71 = cadMid(lit)
    const nForm = (t) => Math.min(5, Math.floor((3.2 - t) / 0.55) + 1)
    const formOK = lit.every((s) => Math.abs(s.sp.n - nForm(s.sp.t)) <= 1)
    const mono71 = lit.every((s, i) => i === 0 || s.sp.n >= lit[i - 1].sp.n)
    const at5 = lit.find((s) => s.sp.n === 5)
    const kick71 = Math.max(...S71.flatMap((s) => s.chip.map((c) => Number((c.match(/scale\(([0-9.]+)\)/) || [0, 1])[1]))))
    const truth71 = (s) => s.chip.every((c, j) => {
        const k = 'SKATE'[j]
        const col = c.split('|')[0]
        if (s.banked.includes(k)) return col === 'rgb(255, 211, 94)'
        return col === (j < 4 ? 'rgb(255, 138, 61)' : 'rgb(125, 255, 176)')
    })
    r.check('#3941 slice 71 the card SPELLS on its own clock (seed 7, TIP, deterministic arm): first lit beat n≤2 (beat 1 can hide behind the entry render storm — the 250 ms clamp makes that stall invisible to the card clock, #4621 era note; the full-span coverage below proves the spell ran from its start), n tracks the reveal formula on card time within one beat and never steps back, the fifth word lands at card t ∈ [0.90, 1.02] s (fade starts at 0.70 — complete while fully lit; the floor binds only at good poll cadence — slice 86 #4621), movers [1,1,1,1,0] while armed, a reveal catches the chip kick (>1.05), and at full reveal the boxes read the lease truth bank-aware — moved-orange ×4 + E-green (nothing banks inside the parked card\'s seconds; banked-gold rides with real banks in the slice-74/76 legs)',
        lit.length > minN86(10, cad71) && lit[0].sp.n <= 2 && formOK && mono71
        && !!at5 && at5.sp.t <= 1.02 && (at5.gap <= 150 || at5.sp.t >= 0.90)   // ≥0.90 not >0.95: a 110 ms poll can only land a sample 0.950 — tolerance to the poll grid, still ≥ 0.2 s above the 0.70 fade; #4621 item 4: the floor binds only when the poll kept cadence (≤150 ms), the ceiling is cadence-proof (no sampling lag can reveal the fifth word EARLY)
        && lit.every((s) => s.sp.movers && s.sp.movers.join(',') === 'true,true,true,true,false')
        && kick71 > 1.05 && !!at5 && truth71(at5),
        `lit=${lit.length} cad=${cad71}ms n1=${lit.length ? lit[0].sp.n : '—'} t5=${at5 ? at5.sp.t : '—'} form=${formOK ? 'y' : 'n'} mono=${mono71 ? 'y' : 'n'} kick=${kick71.toFixed(2)} chip=${at5 ? at5.chip.map((c) => c.split('|')[0]).join(' ') : '—'}`)
    // Slice-86 (#4621 item 4): the board showed the breath CROSSFADES one tick
    // across a handover — the outgoing plate still shallow while the incoming
    // begins to sink. Deep stays exclusive (≤1 plate under 0.95); strict
    // neutral-white per sample would measure the handover instant, not the law.
    const oneBreath = S71.every((s) => s.g.filter((g) => g < 0.95).length <= 1)
    const seenK = new Set(S71.map((s) => s.sp.nx).filter(Boolean))
    const cad71d = cadMid(S71)
    const dip71 = ['S', 'K', 'A', 'T', 'E'].filter((k) => seenK.has(k)).map((k) => {
        const rows = S71.filter((s) => s.sp.nx === k)
        const gs = rows.map((s) => s.g['SKATE'.indexOf(k)])
        return { k, lo: Math.min(...gs), hi: Math.max(...gs), n: gs.length, span: rows[rows.length - 1].rt - rows[0].rt }
    })
    // #8041: the breath is a 1.257 s heartbeat (pulse71 = 0.5 + 0.5·sin(5t);
    // the hook quantizes g to 2 decimals), so a dip/recover window only binds
    // when the observation is RESOLVABLE — median cadence ≤ 300 ms AND ≥ the
    // shrunk sample floor AND a span of ≥ one full period (1500 ms) so both
    // the dip and the recover fall inside the letter's own window (the
    // slice-86 pattern). A letter observed shorter than that measures the
    // sampling grid, not the law. Once bound, recovery reads ≥ 0.92, not
    // > 0.92: the hook's 2-decimal rounding means a strict > measures the
    // quantizer — a leg that ended at exactly 0.92, the quantized recovery
    // edge, read red on a quiet box.
    const dipBind = dip71.filter((d) => cad71d <= 300 && d.n >= minN86(6, cad71d) && d.span >= 1500)
    const dipOK = dipBind.every((d) => d.lo < 0.85 && d.hi >= 0.92)
    // Slice-86 (#4621 item 4): the provable breath law is FOLLOW-THIS-BEAT —
    // whenever a plate is deep (<0.95), it is the plate the hook names (nx),
    // at ≥85% of deep samples: the board showed one-tick handover crossfades
    // (outgoing plate still shallow/deep as nx flips), and a parked arrow can
    // hop objectives — a strict per-sample identity measures the handover
    // instant, not the rule. Exclusivity (one deep at a time) + the full
    // dip/recover per seen letter carry the rest.
    const deepOf = (s) => { let d = -1, dg = 0.95; s.g.forEach((g, j) => { if (g < dg) { dg = g; d = j } }); return d }
    const mis71 = S71.filter((s) => { const d = deepOf(s); return d >= 0 && 'SKATE'[d] !== s.sp.nx })
    const misRate = S71.length ? mis71.length / S71.length : 1
    r.check('#3941 slice 71 the deck breathes for the objective the cabinet names: whenever a plate runs deep (<0.95) it is nx\'s plate at ≥85% of deep samples (the ≤15% allowance is the one-tick handover crossfade the board proved — outgoing shallow while the incoming begins to sink), deep stays exclusive (at most one plate under 0.95 per sample), and every letter whose nx observation is resolvable (median cadence ≤ 300 ms, ≥ the shrunk sample floor, span ≥ 1500 ms — at least one full 1.257 s breath period, #8041) dipped below g=0.85 and recovered to ≥ g=0.92 (the hook quantizes g to 2 decimals — recovery reads against the quantizer, not past it)',
        oneBreath && misRate <= 0.15 && dipOK,
        `mis=${mis71.length}/${S71.length} cad=${cad71d} ${dip71.map((d) => `${d.k}:${d.lo}-${d.hi}(${d.n},sp${d.span})`).join(' ')}`)
}

// ride the face for real (keys), then drop a board on the LAND station: the
// bent word K wipes exactly where physics pays.
// #4621 item 3: the deterministic card arm left the board on the far corner —
// set it down ON the S station with forward speed (the LAND pattern two lines
// below is the precedent): riding the letter's ground pays and wipes with real
// physics; the real keys steer everything after the set-down.
const S0_86 = lettersAt(7).find((q) => q.k === 'S')
await page.evaluate((p) => window.__grindTest.teleport({ x: p.x, z: p.z, y: p.y, air: false, speed: 8 }),
    { x: S0_86.x, z: S0_86.z, y: parkHeight(S0_86.x, S0_86.z) })
await page.keyboard.down('ArrowUp')
await page.waitForTimeout(2500)
await page.keyboard.up('ArrowUp')
await page.waitForFunction(() => window.__grindTest.deckPaint()[0].op < 0.5, { timeout: 15000 })
    .then(() => r.check('riding the drop-in wipes the opened word (teach-until-ridden survives the bend)', true))
    .catch(() => r.check('riding the drop-in wipes the opened word (teach-until-ridden survives the bend)', false))
const L = SESSIONS[1].s[1] // THE TIP's LAND station (letter K)
await page.evaluate((p) => window.__grindTest.teleport({ x: p.x, z: p.z, y: p.y, air: false }),
    { x: L.x, z: L.z, y: parkHeight(L.x, L.z) })
await page.waitForFunction(() => {
    const d = window.__grindTest.deckPaint()[1]
    return d.op < 0.5
}, { timeout: 6000 })
    .then(() => r.check('the carved LAND word sits ON the station the bank loop pays, and wipes when ridden', true))
    .catch(() => r.check('the carved LAND word sits ON the station the bank loop pays, and wipes when ridden', false))
const st7 = await state()
r.check('the run is live and scoring after the bends', st7.phase === 'play' && Object.keys(st7.letters).length >= 2,
    `letters=${Object.keys(st7.letters).length}`)

// die for real (unfinished flip into concrete, the slice-16 slam) and restart:
// the fresh lease re-arms the SAME bent plates (same seed, same table).
let died = false, msg = null
for (let attempt = 0; attempt < 4 && !died; attempt++) {
    await page.evaluate(() => window.__grindTest.teleport({ x: 5, z: 7, y: -2.2, speed: 6, heading: 0, letters: { S: true, K: true, A: true, T: true, E: true }, gapDone: false }))
    await page.evaluate(() => { const g = window.__grindTest; g.press('Space'); setTimeout(() => g.release('Space'), 70) })
    await page.waitForFunction(() => window.__grindTest.state().air === true, null, { timeout: 4000 }).catch(() => {})
    await page.waitForFunction(() => { const s = window.__grindTest.state(); return s.air && s.vy <= -3 && s.y <= -1.55 }, null, { timeout: 4000 }).catch(() => {})
    await page.evaluate(() => { const g = window.__grindTest; g.press('ShiftLeft'); setTimeout(() => g.release('ShiftLeft'), 70) })
    died = await page.waitForFunction(() => {
        const s = window.__grindTest.state()
        return s.phase !== 'play' || (s.msg && /BAILED|SAVE/.test(s.msg))
    }, null, { timeout: 3000 }).then(() => true).catch(() => false)
    msg = await page.evaluate(() => window.__grindTest.state().msg)
}
r.check('an unfinished flip eats concrete — the run dies short (slam or kit-save, named)', died, `msg=${JSON.stringify(msg)}`)
await page.evaluate(() => window.__grindTest.start())
await page.waitForFunction(() => window.__grindTest.state().phase === 'play', null, { timeout: 8000 })
await page.waitForTimeout(250)
const pR = await paint()
r.check('restart is a fresh slate with the fan still bent: letters cleared, plates re-armed crisp at the table arcs',
    Object.keys((await state()).letters || {}).length <= 1 && pR.every((d, j) => d.op > 0.9
        && d.arc && d.arc.every((a, k) => Math.abs(a - W7[j].arc[k]) < 1e-4)),
    pR.map((d) => `${d.word}@${d.op}`).join(' '))

// #3941 slice 71 — restart re-SPELLS and the breath STANDS: start() re-arms
// the card (n ramps 1→5 again, fifth word at card t ≈ 1.0, kick caught), and
// with the rider parked far from every letter (teleport onto a far flat — no
// bank possible) the breath holds steady for one letter the whole window:
// only nx\'s plate leaves white, and it completes full dips (< 0.85) and full
// recoveries (> 0.92) while all other plates sit at neutral.
{
    await page.evaluate((py) => window.__grindTest.teleport({ x: -20, z: 20, y: py, air: false }), parkHeight(-20, 20))
    // #4621 item 3: the card re-armed with the start() above and rides REAL
    // seconds since #4620 — budget the card's seconds (3.2 s + boot slack),
    // not the frame-time era's ~18 s envelope.
    const R71 = await spellPoll(9000)
    const rl = R71.filter((s) => s.sp.n > 0)
    const cadR = cadMid(rl)
    const ra5 = rl.find((s) => s.sp.n === 5)
    const kickR = Math.max(...R71.flatMap((s) => s.chip.map((c) => Number((c.match(/scale\(([0-9.]+)\)/) || [0, 1])[1]))))
    const nFormR = (t) => Math.min(5, Math.floor((3.2 - t) / 0.55) + 1)
    const truthR = (s) => s.chip.every((c, j) => {
        const col = c.split('|')[0]
        if (s.banked.includes('SKATE'[j])) return col === 'rgb(255, 211, 94)'
        return col === (j < 4 ? 'rgb(255, 138, 61)' : 'rgb(125, 255, 176)')
    })
    const oneBreathR = R71.every((s) => s.g.every((g, j) =>
        (s.sp.nx === 'SKATE'[j] && !s.banked.includes('SKATE'[j])) || g === 1))
    const seenR = [...new Set(R71.map((s) => s.sp.nx).filter(Boolean))]
    const dipR = seenR.map((k) => {
        const gs = R71.filter((s) => s.sp.nx === k).map((s) => s.g['SKATE'.indexOf(k)])
        return { k, lo: Math.min(...gs), hi: Math.max(...gs), n: gs.length }
    }).filter((d) => d.n >= minN86(6, cadMid(R71)))
    const dipROK = dipR.length >= 1 && dipR.every((d) => d.lo < 0.85 && d.hi > 0.92)
    r.check('#3941 slice 71 restart re-spells and the breath holds for the objective while the line waits: the card re-arms (first lit n=1, formula + monotone, fifth word at card t ∈ [0.90, 1.02], kick > 1.05, chip boxes read banked-gold/moved-orange/E-green), and parked far from the word only nx\'s plate leaves white — full dips < 0.85 and recoveries > 0.92 over the cadence-scaled sample minimum per letter seen',
        rl.length > minN86(10, cadR) && rl[0].sp.n === 1
        && rl.every((s) => Math.abs(s.sp.n - nFormR(s.sp.t)) <= 1)
        && rl.every((s, i) => i === 0 || s.sp.n >= rl[i - 1].sp.n)
        && !!ra5 && ra5.sp.t <= 1.02 && (ra5.gap <= 150 || ra5.sp.t >= 0.90) && truthR(ra5) && kickR > 1.05   // cadence-gated floor — see the seed-7 leg above
        && oneBreathR && dipROK,
        `lit=${rl.length} cad=${cadR}ms t5=${ra5 ? ra5.sp.t : '—'} kick=${kickR.toFixed(2)} ${dipR.map((d) => `${d.k}:${d.lo}-${d.hi}(${d.n})`).join(' ')}`)
}

// #3941 slice 72 — PREVIEW FLIGHT, legs 14–16. The attract opens with the
// crane tour of the lease (park.tourPathAt): five stations, letter order,
// dwell so the word reads. The card clock is the tour's own (like the
// slice-71 spell) — legs measure ON it, never on wall time.
const tour = () => page.evaluate(() => window.__grindTest.tour())
const chipTour = () => page.evaluate(() => getComputedStyle(document.querySelector('[data-q="tour-chip"]')).opacity)
const EXPECT72 = (sd) => tourPathAt(sd).map((q) => `${q.k}:${q.word}`).join(',')
{
    await page.goto(`${BASE}?seed=3`, { waitUntil: 'load' })
    await page.waitForFunction(() => !!window.__grindTest, { timeout: 15000 })
    let curSeed = null, prevI = -1, mono = true, formOK = true, nearOK = true
    let minClear = 99, names = [], shot = false
    let maxDev = 0   // #3941 slice 82 / #4611 — furthest the REAL camera bows off a fly-leg chord
    // #3941 slice 83 / #4616 — per-leg witness + settle probe. The bow is no
    // longer a constant, so the honest law is the RATIO: measured deviation
    // over the leg's OWN designed bow (corners plan full, straight air the
    // floor). Settle: the card drifts after the arrival cut while the camrig
    // breathes out — the LAST frame still drifting past the settled size is
    // when the card LANDED, and it must fit inside the stop's own dwell.
    const legRatio = []
    let curDev = 0
    // #3941 slice 85 / #4631 — the lean, sampled through the real camera: the
    // lateral deviation off the fly chord must be BACK-loaded (the swing wide
    // happens early, the tuck lands the beat). Calibrated 2026-12-03 on the
    // M1 rig against a laggered-camera mirror: symmetric sin(πe) ratios
    // front-half:back-half ≈ 1.17 (pure lerp lag), leaned ≈ 2.04, stable from
    // 10 to 60 fps — so 1.5 per leg / 1.8 mean separates signal from lag.
    const leanRatios = []
    let curFly = []
    // #3941 slice 87 / #4640 — the CROWN, live: sample the deviation against
    // the leg's own card-clock position e, so the argmax lands where
    // tourArcPeakAt says per leg (tolerance absorbs the camrig lag).
    const crestObs = []
    let curFlyE = []
    // The cabinet flies the leg on slice-72's smoothstep clock, so the DESIGN
    // crown q lands at q̂ = smoothstep⁻¹(q) in leg-time (3x²−2x³ = q). The
    // camera can only lag that rightward; the law measures against q̂.
    const invSS = (y) => {
        let lo = 0, hi = 1
        for (let i = 0; i < 40; i++) { const m = (lo + hi) / 2; if (m * m * (3 - 2 * m) < y) lo = m; else hi = m }
        return (lo + hi) / 2
    }
    const settleObs = []
    let stopSamples = null, stopBounds = 0, stopDwell = 0
    const t0 = Date.now()
    let done = false
    while (!done && Date.now() - t0 < 150000) {
        // #8041: ONE round-trip per poll — tour() and camPos() fetched in the
        // same evaluate, the same frame tick. Two separate calls skew under
        // load (the s/c fetch pair straddled the beat: the crest's ê was read
        // against a camera a round-trip stale), and the flat-topped bell
        // turned that skew into argmax jitter.
        const s = await page.evaluate(() => { const g = window.__grindTest, t = g.tour(); return t.on ? { ...t, cam: g.camPos() } : t })
        if (!s.on) { done = true; break }
        if (s.seed !== curSeed) { curSeed = s.seed; prevI = -1; names = []; maxDev = 0; legRatio.length = 0; curDev = 0; leanRatios.length = 0; curFly = []; crestObs.length = 0; curFlyE = []; settleObs.length = 0; stopSamples = null }   // plaza cycled: watch the newest flight
        const TB = tourPathAt(s.seed)
        const BN = tourBoundsOf(TB)
        if (s.i !== prevI) {
            if (prevI >= 0) {
                if (s.i !== prevI + 1) mono = false
                legRatio.push(curDev / (TOUR_ARC * tourArcScaleAt(TB, prevI)))   // the leg that just completed
                if (curFly.length >= 6) {
                    const h = curFly.length >> 1
                    const mn = (a) => a.reduce((t, v) => t + v, 0) / a.length
                    leanRatios.push(mn(curFly.slice(h)) / Math.max(1e-6, mn(curFly.slice(0, h))))
                }
                if (curFly.length >= 6 && curFlyE.length === curFly.length) {
                    let mi = 0
                    for (let q = 1; q < curFly.length; q++) if (curFly[q] > curFly[mi]) mi = q
                    // #8041: sub-sample crest. The deviation bell is flat-topped
                    // and a 0.9 s leg collects ~6 samples, so the raw argmax
                    // jitters ±1 sample (ê moves ~0.03 — the same design read as
                    // 0.61 and 0.63 across runs). Refine through the contiguous
                    // 3-point window around the argmax with a Lagrange parabola;
                    // its vertex is the crest's sub-sample position. The vertex
                    // binds only when the window is concave (a < 0) and it lies
                    // inside the window — otherwise the raw argmax stands (a
                    // parabola can not sharpen a monotone edge, and a stalled
                    // card clock collides x's: NaN falls through to the raw read).
                    const i0 = Math.max(0, Math.min(mi - 1, curFly.length - 3))
                    const [x0, x1, x2] = [curFlyE[i0], curFlyE[i0 + 1], curFlyE[i0 + 2]]
                    const [v0, v1, v2] = [curFly[i0], curFly[i0 + 1], curFly[i0 + 2]]
                    const d0 = (x0 - x1) * (x0 - x2), d1 = (x1 - x0) * (x1 - x2), d2 = (x2 - x0) * (x2 - x1)
                    const ca = v0 / d0 + v1 / d1 + v2 / d2                                       // x² coefficient
                    const cb = -(v0 * (x1 + x2) / d0 + v1 * (x0 + x2) / d1 + v2 * (x0 + x1) / d2) // x coefficient
                    let e = curFlyE[mi]
                    if (ca < -1e-9) {
                        const vx = -cb / (2 * ca)
                        if (vx >= x0 && vx <= x2) e = vx
                    }
                    crestObs.push({ e, q: tourArcPeakAt(TB, prevI), qh: invSS(tourArcPeakAt(TB, prevI)) })
                }
                curFly = []
                curFlyE = []
                if (stopSamples && stopSamples.length) {
                    const ref = stopSamples[stopSamples.length - 1]
                    let settle = 0
                    for (const q of stopSamples) {
                        if (Math.abs(q.card - ref.card) > 3 || (q.near != null && ref.near != null && Math.abs(q.near - ref.near) > 0.02)) settle = Math.max(settle, q.t - stopBounds)
                    }
                    settleObs.push({ i: prevI, chord: prevI > 0 ? Math.hypot(tourBreathAt(TB[prevI]).x - tourBreathAt(TB[prevI - 1]).x, tourBreathAt(TB[prevI]).z - tourBreathAt(TB[prevI - 1]).z) : 0, dwell: stopDwell, settle, refCard: ref.card, refNear: ref.near == null ? -1 : ref.near })
                }
                stopSamples = []
                stopBounds = BN[s.i]
                stopDwell = TB[s.i].dwell
            }
            prevI = s.i
            curDev = 0
            names.push(s.stops[s.i])
            stopSamples = []
            stopBounds = BN[s.i]
            stopDwell = TB[s.i].dwell
            if (s.stops.join(',') !== EXPECT72(s.seed)) formOK = false
        }
        const c = s.cam
        minClear = Math.min(minClear, c.clear)
        // Slice-86 (#4621 item 3): the camera brake is WORLD-derived — measure
        // near only once the world says the brake is done (dolly === 1), not
        // 0.42 real s after the beat. On a stalled box wall outruns world and
        // the old gate caught the camera still easing into pose.
        if (s.dwell === 1 && s.dolly >= 1) {
            const stop = TB[s.i]
            // slice 77 / #4587 re-anchor: the settled dwell stands on the
            // BREATHED pose (nominal + TOUR_DOLLY out the station→view axis).
            // Measure there and the tolerance tightens 1.6 → 0.3 m — a stricter
            // law than before, with the designed breath subtracted.
            let ux = stop.cx - stop.x, uy = stop.cy - stop.y, uz = stop.cz - stop.z
            const ud = Math.hypot(ux, uy, uz) || 1
            // #4645 slice 97 — the settled depth carries the stop's breath ratio
            const scD = s.i > 0 ? tourArcPeakAt(TB, s.i - 1) / TOUR_PEAK_MIN : 1
            const dD = TOUR_DOLLY * scD
            const bxp = stop.cx + ux / ud * dD, byp = stop.cy + uy / ud * dD, bzp = stop.cz + uz / ud * dD
            if (Math.hypot(c.x - bxp, c.y - byp, c.z - bzp) > 0.3) nearOK = false
        }
        if (s.dwell === 1 && stopSamples) stopSamples.push({ t: s.t, card: s.cardPx || 0, near: s.near ? s.near[s.i] : null })
        // #3941 slice 82 / #4611 — the CURVE, through the real lens: mid-fly
        // (dwell 0) measure the horizontal distance from the chord between the
        // two BREATHED poses. The target bows TOUR_ARC × the leg's sharpness
        // scale (#4616); the settle lag eats some of it, so the bound is a
        // share of the leg's OWN design, not of a constant.
        if (s.dwell === 0 && s.i + 1 < TB.length) {
            const sA96 = s.i > 0 ? tourArcPeakAt(TB, s.i - 1) / TOUR_PEAK_MIN : 1
            const sB96 = tourArcPeakAt(TB, s.i) / TOUR_PEAK_MIN
            const brD96 = (st, scX) => { let rx = st.cx - st.x, ry = st.cy - st.y, rz = st.cz - st.z; const rd = Math.hypot(rx, ry, rz) || 1; const dX = TOUR_DOLLY * scX; return { x: st.cx + rx / rd * dX, y: st.cy + ry / rd * dX, z: st.cz + rz / rd * dX } }
            const A82 = brD96(TB[s.i], sA96), B82 = brD96(TB[s.i + 1], sB96)
            let wx = B82.x - A82.x, wz = B82.z - A82.z
            const wd = Math.hypot(wx, wz) || 1
            const dev82 = Math.abs((c.x - A82.x) * (wz / wd) - (c.z - A82.z) * (wx / wd))
            curDev = Math.max(curDev, dev82)
            maxDev = Math.max(maxDev, dev82)
            curFly.push(dev82)
            curFlyE.push(Math.max(0, Math.min(1, (s.t - BN[s.i] - TB[s.i].dwell) / TOUR_FLY)))   // BN[i] is the ARRIVAL; the fly starts after the dwell
        }
        if (!shot && s.i === 2 && s.dwell === 1) { shot = true; await page.screenshot({ path: '/tmp/forge/grindarc-tour.png' }) }
        if (names.length >= 3) break
    }
    r.check('#3941 slice 72 the crane flies THE LEASE in the page: from a fresh load the tour is live, stops arrive in order S→K→A (monotone, no skips), the stop names equal park.tourPathAt(the seed it armed) EXACTLY, at each settled dwell the camera sits within 0.3 m of the BREATHED table viewpoint (slice-81 re-anchor: nominal + TOUR_DOLLY × the stop\'s breath ratio out the station→view axis — #4645 slice 97: late-crowned stops settle deeper, the anchor follows its own law — a tighter law than the old 1.6 m around nominal), and its ground clearance never dropped below 0.4 m (the camrig stays solid through the preview)',
        names.length >= 3 && mono && formOK && nearOK && minClear >= 0.4,
        `names=${names.join(' ')} clear=${minClear.toFixed(2)} mono=${mono} form=${formOK} near=${nearOK}`)
    r.check('#3941 slice 82 the drive SEES the arc (#4611), slice-83 leg-scaled (#4616): mid-fly (dwell 0) the real camera bows off the chord between the two breathed poses — the witness is now PER LEG: measured deviation over the leg\'s OWN designed bow (TOUR_ARC × tourArcScaleAt — corners plan full, straight air the floor) reaches at least LEGARC on every completed leg (the settle lag eats the rest) — the preview CRANES to the corner it is flying into, not a constant',
        legRatio.length >= 2 && legRatio.every((q) => q >= LEGARC),
        `ratios=[${legRatio.map((q) => q.toFixed(2)).join(' ')}] maxDev=${maxDev.toFixed(2)} of TOUR_ARC=${TOUR_ARC}`)
    r.check('#3941 slice 85 the drive SEES the lean (#4631): per completed fly leg, the camera\'s lateral deviation off the chord is BACK-loaded — mean deviation over the leg\'s last half ≥ 1.5× the first half, and the leg-mean ≥ 1.8 — a symmetric sin(πe) bell lands at ≈1.17 through the same lagged lens (pure settle lag, measured at 10–60 fps), so this margin can only be paid by a crane that crests late and tucks INTO the beat',
        leanRatios.length >= 2 && leanRatios.every((q) => q >= 1.5) && leanRatios.reduce((t, q) => t + q, 0) / leanRatios.length >= 1.8,
        `lean=[${leanRatios.map((q) => q.toFixed(2)).join(' ')}] (symmetric ≈1.17, leaned mirror 2.04)`)
    r.check('#3941 slice 87 the drive SEES the CROWN: per completed fly leg, the live camera\'s lateral deviation argmaxes at the leg\'s OWN designed crown read through the cabinet\'s smoothstep clock — q̂ = smoothstep⁻¹(tourArcPeakAt), the ease compresses a design 0.72 to a clock 0.65 — the crest can lag q̂ (the camrig chases, so late is allowed) by at most 0.20 of the leg and never more than 0.08 early, and where the law crowns PAST the floor (q > MIN + 0.02) the observed crest still lands at that leg\'s OWN design crown (ê ≥ q̂ − 0.04, #8041: per-leg, not the old absolute 0.62 — the constant measured the template lottery, and the flat-topped bell\'s ±1-sample argmax jitter is now refined to a sub-sample Lagrange vertex, so ê reads the crest, not the poll grid) — the adaptive tilt is visible in the page, not just in Node',
        crestObs.length >= 2 && crestObs.every((o) => o.e >= o.qh - 0.08 && o.e <= o.qh + 0.20)
        && crestObs.some((o) => o.q > TOUR_PEAK_MIN + 0.02 && o.e >= o.qh - 0.04),
        `crowns=[${crestObs.map((o) => `${o.q.toFixed(2)}/${o.qh.toFixed(2)}->${o.e.toFixed(2)}`).join(' ')}]`)
    const longSettles = settleObs.filter((q) => q.chord >= 20)
    r.check('#3941 slice 83 the card lands INSIDE its dwell (#4616 item 2, #4620-calibrated): tracking the live cardPx/near through each settled stop, the last frame still drifting past the settled size falls at least 0.15 s before the beat hands over — measured settle, not the paint table — so the clock never promises a beat the rig eats; the long-approach stop (chord ≥ 20 m) is observed and lands near-zero-drift; and the probe is LIVE through the SETTLED size (every observed card stands ≥ SETTLEREF px on the lens that ships and its near edge projects inside the frame) — a dead cardPx/near channel reads red here, not quietly green. (Slice 84\'s real-time tick #4620 landed even the cut-in card settled — drift measured 0.00 since — so the drift tolerance stands as feed-forward insurance for a lease that breaks, not rent this build charges.)',
        settleObs.length >= 2 && settleObs.every((q) => q.settle <= q.dwell - 0.15) && longSettles.length >= 1 && settleObs.every((q) => q.refCard >= SETTLEREF && q.refNear > 0.40 && q.refNear < 0.88),
        `settles=[${settleObs.map((q) => `i${q.i} chord${q.chord.toFixed(0)}m ${q.settle.toFixed(2)}/${q.dwell.toFixed(2)}s card${q.refCard}px near${q.refNear.toFixed(2)}`).join(', ')}]`)
}
{
    await page.goto(`${BASE}?seed=3`, { waitUntil: 'load' })
    await page.waitForFunction(() => !!window.__grindTest, { timeout: 15000 })
    await page.waitForFunction(() => window.__grindTest.tour().on && window.__grindTest.tour().i >= 1, { timeout: 90000 })
    await page.keyboard.press('ArrowLeft')
    await page.waitForFunction(() => !window.__grindTest.tour().on, { timeout: 5000 })
    // the chip fades on the NEXT view-loop frame — headless runs the card at
    // single-digit fps (slice-71 lesson), so wait on the presentation clock,
    // don't assume the paint already happened.
    await page.waitForFunction(() => getComputedStyle(document.querySelector('[data-q="tour-chip"]')).opacity === '0', { timeout: 8000 }).catch(() => {})
    const s15 = await tour()
    const st15 = await state()
    const chip15 = await chipTour()
    r.check('#3941 slice 72 skip law, arm 1: a lobby key mid-flight kills the tour AND keeps its own job — still on the attract (mode key, no drop-in), tour off, the tour chip dark',
        !s15.on && st15.screen === 'attract' && chip15 === '0',
        `on=${s15.on} screen=${st15.screen} chip=${chip15}`)
    await page.keyboard.press('Space')
    await page.waitForFunction(() => window.__grindTest.state().screen === 'play', { timeout: 10000 })
    const s15b = await tour()
    r.check('#3941 slice 72 skip law, arm 2: the next tap drops straight in — Space after a skipped tour starts the run with the tour still off (no swallowed, no delayed input)',
        !s15b.on)
}
{
    await page.goto(`${BASE}?seed=3`, { waitUntil: 'load' })
    await page.waitForFunction(() => !!window.__grindTest, { timeout: 15000 })
    await page.waitForFunction(() => window.__grindTest.tour().on, { timeout: 15000 })
    await page.keyboard.press('Space')
    await page.waitForFunction(() => window.__grindTest.state().screen === 'play', { timeout: 10000 })
    const s16a = await tour()
    await page.evaluate(() => window.__grindTest.teleport({ timeLeft: 0.05 }))
    await page.waitForFunction(() => window.__grindTest.state().screen === 'over', { timeout: 30000 })
    await page.keyboard.press('Space')
    await page.waitForFunction(() => window.__grindTest.state().screen === 'attract', { timeout: 10000 })
    const s16 = await tour()
    r.check('#3941 slice 72 tap-through and re-arm: Space on a live tour drops in immediately (tour off in play); returning to the plaza after a finished run re-flies the tour at stop 1 of the NEW lease the plaza armed',
        !s16a.on && s16.on && s16.i === 0 && s16.t < 0.6 && s16.stops.join(',') === EXPECT72(s16.seed),
        `play-off=${!s16a.on} back=${s16.on}@${s16.t} seed=${s16.seed}`)
}

// #3941 slice 73 — TOUR READ, legs 18–19. Node legislates the framing from
// the nominal pose (tourFrameAt); these measure the lens that ships: at each
// dwell the named station's letter must sit in the LOW THIRD of the viewport
// with clear air below the attract title's bottom edge, and the featured letter
// must actually pulse — glow beating above base while every other visible
// letter stays pinned at base, with a scale-pop at arrival. Accumulated IN the
// page on rAF because the presentation clock runs at headless frame rate and a
// node-side poll straddles the beats (slice-71 lesson: measure on the card's
// own clock). One dwell shot per pass for the human read (slice-72 lesson: a
// composed screenshot IS a test).
{
    await page.goto(`${BASE}?seed=3`, { waitUntil: 'load' })
    await page.waitForFunction(() => !!window.__grindTest, { timeout: 15000 })
    await page.evaluate(() => {
        const A = { stops: {}, minGap: 9, samples: 0, raf: 0 }
        window.__gc73 = A
        const step = () => {
            const t = window.__grindTest && window.__grindTest.tour && window.__grindTest.tour()
            if (t && t.on && t.dwell === 1 && t.frame && t.feat != null) {
                const el = document.querySelector('[data-q="attract-title"]')
                const bottom = el ? el.getBoundingClientRect().bottom / window.innerHeight : 0
                const f = t.frame[t.i]
                const rec = (A.stops[t.i] = A.stops[t.i] || { fracMin: 9, fracMax: -9, gmax: -1, gmin: 9, smax: -1, othersMax: -1 })
                rec.fracMin = Math.min(rec.fracMin, f); rec.fracMax = Math.max(rec.fracMax, f)
                A.minGap = Math.min(A.minGap, f - bottom)
                A.samples++
                t.letters.forEach((L) => {
                    if (L.k === t.feat) {
                        // only count the featured letter while it is still UP —
                        // the attract bot can bank it mid-dwell on slow headless
                        // frames, and a banked collapse (glow 0, scale → 0) is a
                        // different law, not a missing pulse.
                        if (L.s > 0.9) {
                            rec.nfeat = (rec.nfeat || 0) + 1
                            rec.gmax = Math.max(rec.gmax, L.g); rec.gmin = Math.min(rec.gmin, L.g)
                            rec.smax = Math.max(rec.smax, L.s)
                        }
                    } else if (L.s > 0.9) {
                        rec.othersMax = Math.max(rec.othersMax, L.g)
                    }
                })
            }
            A.raf = requestAnimationFrame(step)
        }
        A.raf = requestAnimationFrame(step)
    })
    await page.waitForFunction(() => !window.__grindTest.tour().on || Object.keys(window.__gc73.stops).length >= 3, { timeout: 150000 }).catch(() => {})
    const A = await page.evaluate(() => { cancelAnimationFrame(window.__gc73.raf); const { raf, ...R } = window.__gc73; return R })
    const vis = Object.entries(A.stops).filter(([, r]) => (r.nfeat || 0) >= 2 && r.gmax > 0.9)   // stops whose featured letter was up and sampled (bot may bank early)
    const swing = Math.max(0, ...vis.map(([, r]) => r.gmax - r.gmin))
    const fr = vis.map(([i, r]) => `#${i}:${r.fracMin.toFixed(2)}-${r.fracMax.toFixed(2)}`).join(' ')
    r.check('#3941 slice 73 the REAL camera frames low-third: over a fresh-load flight every settled dwell holds the named station\'s letter between 0.55 and 0.88 of viewport height, and its screen fraction never comes within 0.15 of the GRIND CITY title\'s bottom edge (measured gap ' + (A.minGap >= 0 ? '+' : '') + A.minGap.toFixed(2) + ' — the preview never stacks its label over the trick it names)',
        Object.keys(A.stops).length >= 3 && A.samples >= 6 && A.minGap >= 0.15
        && Object.values(A.stops).every((r) => r.fracMin >= 0.55 && r.fracMax <= 0.88),
        `stops=${Object.keys(A.stops).join(',')} ${fr} gap=${A.minGap.toFixed(2)} samples=${A.samples}`)
    r.check('#3941 slice 73 the named letter stars: at every visited dwell the featured letter\'s glow peaked above 1.05 and its whole-flight swing was ≥ 0.25 (a beat, not a step), it popped above 1.02 on arrival, and every other RISIBLE letter stayed pinned at the 0.6 base (the hunt pulse yields to the preview)',
        vis.length >= 1 && swing >= 0.25   // ≥1, not ≥2: the attract bot banks early letters mid-dwell on software-rendered frames (the stop ORDER law at leg 18 carries the multi-stop intent)
        && vis.every(([, r]) => r.gmax >= 1.05 && r.smax >= 1.02 && r.othersMax <= 0.61),
        `visits=${vis.map(([i, r]) => `${i}:g${r.gmax.toFixed(2)}/${r.gmin.toFixed(2)} s${r.smax.toFixed(2)} o${r.othersMax.toFixed(2)}`).join(' ')} swing=${swing.toFixed(2)}`)
    if (A.samples > 0) await page.screenshot({ path: '/tmp/forge/grindarc-tour73.png' })
}

// #3941 slice 74 — CHIP KICK, legs 20–21. The scoreboard legs above prove the
// card; these prove the RUN: after the card retires, exactly ONE chip box beats
// — the arrow's letter, in its lease-truth colour, breathing (min < max on the
// real transform) — and the ■ MOVED · ■ HELD legend rides the card, holds 4 s
// past it, fades, and dies. Measured IN the page on rAF against the chipKick
// hook's own clocks (slice-71 lesson), colours compared as rgb() strings.
{
    await page.goto(`${BASE}?seed=3`, { waitUntil: 'load' })
    await page.waitForFunction(() => !!window.__grindTest, { timeout: 15000 })
    await page.evaluate(() => {
        const A = { cardFull: false, afterFull: false, fadeSeen: false, deadSeen: false, pulse: {}, samples: 0, viol: 0, violWhy: [], raf: 0 }
        window.__gc74 = A
        const ORANGE = 'rgb(255, 138, 61)', GREEN = 'rgb(125, 255, 176)'
        const step = () => {
            const g = window.__grindTest
            const st = g && g.state && g.state()
            const ck = g && g.chipKick && g.chipKick()
            if (ck && st && st.screen === 'play') {
                const tk = document.querySelector('[data-q="movers-ticker"]')
                const op = tk ? parseFloat(tk.style.opacity || '0') : -1
                if (ck.card) { if (op >= 0.999) A.cardFull = true }
                else {
                    if (ck.teach > 0.75 && op >= 0.999) A.afterFull = true
                    if (ck.teach > 0 && ck.teach < 0.7 && op > 0 && op < 1) A.fadeSeen = true
                    if (ck.teach <= 0 && op === 0) A.deadSeen = true
                }
                if (!ck.card && ck.k && ck.movers) {
                    const boxes = [...document.querySelectorAll('[data-q="letters-chip"] b')]
                    const lit = boxes.filter((b) => b.style.color === ORANGE || b.style.color === GREEN)
                    A.samples++
                    if (lit.length !== 1 || lit[0].textContent !== ck.k) {
                        A.viol++
                        if (A.violWhy.length < 3) A.violWhy.push(`k=${ck.k} lit=${lit.map((b) => b.textContent).join('')}`)
                    } else {
                        const b = lit[0]
                        const want = ck.movers['SKATE'.indexOf(ck.k)] ? ORANGE : GREEN
                        if (b.style.color !== want) { A.viol++; if (A.violWhy.length < 3) A.violWhy.push(`colour ${b.style.color}!=${want} for ${ck.k}`) }
                        const sc = parseFloat((b.style.transform.match(/scale\(([0-9.]+)\)/) || [0, '1'])[1])
                        const rec = A.pulse[ck.k] = A.pulse[ck.k] || { min: 9, max: -9, n: 0 }
                        rec.min = Math.min(rec.min, sc); rec.max = Math.max(rec.max, sc); rec.n++
                    }
                }
            }
            A.raf = requestAnimationFrame(step)
        }
        A.raf = requestAnimationFrame(step)
    })
    await page.keyboard.press('Space')   // skip law: drop straight in (slice 72)
    let shotTaken = false, t0 = Date.now()
    while (Date.now() - t0 < 110000) {
        const s = await page.evaluate(() => {
            const g = window.__grindTest
            return { scr: g.state().screen, A: { samples: window.__gc74.samples, dead: window.__gc74.deadSeen, teach: g.chipKick().teach, card: g.chipKick().card } }
        })
        if (!shotTaken && s.A.samples >= 5 && !s.A.card && s.A.teach > 0.9) {
            await page.screenshot({ path: '/tmp/forge/grindarc-chipkick.png' })
            shotTaken = true
        }
        if (s.A.dead && s.A.samples >= 8) break
        if (s.scr === 'over') {
            await page.keyboard.press('Space')
            await page.waitForFunction(() => window.__grindTest.state().screen === 'attract', { timeout: 10000 }).catch(() => {})
            await page.keyboard.press('Space')
            await page.waitForFunction(() => window.__grindTest.state().screen === 'play', { timeout: 10000 }).catch(() => {})
        } else if (s.scr === 'attract') {
            await page.keyboard.press('Space')
            await page.waitForFunction(() => window.__grindTest.state().screen === 'play', { timeout: 10000 }).catch(() => {})
        }
        await page.waitForTimeout(300)
    }
    const B = await page.evaluate(() => { cancelAnimationFrame(window.__gc74.raf); const { raf, ...R } = window.__gc74; return R })
    const braced = Object.entries(B.pulse).filter(([, r]) => r.n >= 2)
    const swing = braced.length ? Math.max(...braced.map(([, r]) => r.max - r.min)) : 0
    const ps = braced.map(([k, r]) => `${k}:${r.min.toFixed(3)}-${r.max.toFixed(3)}n${r.n}`).join(' ')
    r.check('#3941 slice 74 exactly one chip box breathes and it is THE ARROW\'S LETTER, honestly coloured: over the run after the card retires every sample shows ONE box in the mover palette, its letter equals the hook\'s nx key, its colour equals leaseMoversAt for that letter (orange moved / green held), and at least one letter was watched long enough to measure a real breath (scale swing ≥ 0.04)',
        B.samples >= 8 && B.viol === 0 && braced.length >= 1 && swing >= 0.04,
        `samples=${B.samples} viol=${B.viol}[${B.violWhy.join(' ; ')}] ${ps} swing=${swing.toFixed(3)}`)
    r.check('#3941 slice 74 the legend lives and dies on schedule: full opacity while the card spells, still full on the far side of the retire edge, a mid-fade sample inside the 0.7 s tail, and zero once the teach is spent',
        B.cardFull && B.afterFull && B.fadeSeen && B.deadSeen,
        `card=${B.cardFull ? 'y' : 'n'} after=${B.afterFull ? 'y' : 'n'} fade=${B.fadeSeen ? 'y' : 'n'} dead=${B.deadSeen ? 'y' : 'n'}`)
}

// #3941 slice 75 — RECAP FLIGHT, legs 22–24. Node (grindcheck RECAPS75)
// legislates the table; here the crane must actually fly in the page after a
// finished run: stops = the letters the player banked, IN RIDE ORDER (the run
// banks K, S, E — the flight must visit K, S, E, never lease order), the chip
// naming each stop on arrival, the camera measurably relocating between stop
// poses, any key landing the flight onto the card (skip law), and a run with
// only one banked letter flying NOTHING (worthiness gate). Banks are fired by
// REAL proximity (the teleport parks the board on the station; the sim's own
// letter check pays) — never injected, so the ride record is proven truthful.
{
    const S75 = lettersAt(7)
    const spots75 = SESSIONS[7 % SESSIONS.length].spots
    const wordOf = {}
    S75.forEach((st, i) => { wordOf[st.k] = spots75[i] })
    const park75 = (k) => { const st = S75.find((s) => s.k === k); return { x: st.x, z: st.z, y: st.y - 1.0 } }
    const fly = () => page.evaluate(() => window.__grindTest.flight())
    await page.goto(`${BASE}?seed=7`, { waitUntil: 'load' })
    await page.waitForFunction(() => !!window.__grindTest, { timeout: 15000 })
    await page.evaluate(() => window.__grindTest.start())
    await page.waitForFunction(() => window.__grindTest.state().phase === 'play', null, { timeout: 8000 })
    for (const k of ['K', 'S', 'E']) {
        await page.evaluate((p) => window.__grindTest.teleport({ x: p.x, z: p.z, y: p.y, air: false, speed: 4 }), park75(k))
        await page.waitForFunction((kk) => Object.keys(window.__grindTest.state().letters || {}).includes(kk), k, { timeout: 5000 })
    }
    await page.evaluate(() => window.__grindTest.teleport({ timeLeft: 0.02 }))
    let sawFlight = false, sawDwell = false, sawFly = false, iMax = -1, chipOk = false
    let camA = null, camB = null, stopsStr = '', riddenStr = ''
    // #3941 slice 83 / #4616 item 3 — the recap flight shares tourFlyPoseAt
    // but slice 82 only witnessed the ARC on the attract. Same per-leg ratio
    // here: poll the real camera mid-flight, measure its bow off the chord of
    // the two BREATHED recap poses, and compare against THAT leg's design
    // (the recap chain bends on its own ride order — tourArcScaleAt rides the
    // recap table, so a straighter ridden line plans a shallower bow).
    const legRatioF = []
    let curDevF = 0, prevFI = -1
    // #3941 slice 85 / #4631 — the recap's own clock, read live off the hook:
    // each stop's dwellSec must equal the node re-derivation recapPathAt on
    // the observed ride order (not the tour-order inheritance).
    const dwellSecSeen = {}
    const t0 = Date.now()
    while (Date.now() - t0 < 30000) {
        const s = await state(); const f = await fly()
        if (f.on) {
            sawFlight = true
            if (f.stops) stopsStr = f.stops.join(' ')
            riddenStr = f.ridden.join('')
            if (f.i !== prevFI) {
                if (prevFI >= 0 && f.ridden.length >= 2) {
                    const RTh = recapPathAt(7, f.ridden)
                    if (RTh.length === f.n) legRatioF.push(curDevF / (TOUR_ARC * tourArcScaleAt(RTh, prevFI)))
                }
                curDevF = 0
                prevFI = f.i
            }
            if (f.i > iMax) iMax = f.i
            if (f.dwell === 1) sawDwell = true
            if (f.dwell === 1 && dwellSecSeen[f.i] === undefined) dwellSecSeen[f.i] = f.dwellSec
            if (f.dwell === 0) {
                sawFly = true
                if (f.i + 1 < f.n && f.ridden.length >= 2) {
                    const RT = recapPathAt(7, f.ridden)
                    if (RT.length === f.n && RT[f.i] && RT[f.i + 1]) {
                        const cF = await page.evaluate(() => window.__grindTest.camPos())
                        // #4645 slice 97 — the flight chord sits at each stop's breath ratio
                        const brF96 = (st, scX) => { let rx = st.cx - st.x, ry = st.cy - st.y, rz = st.cz - st.z; const rd = Math.hypot(rx, ry, rz) || 1; const dX = TOUR_DOLLY * scX; return { x: st.cx + rx / rd * dX, y: st.cy + ry / rd * dX, z: st.cz + rz / rd * dX } }
                        const A83 = brF96(RT[f.i], f.i > 0 ? tourArcPeakAt(RT, f.i - 1) / TOUR_PEAK_MIN : 1)
                        const B83 = brF96(RT[f.i + 1], tourArcPeakAt(RT, f.i) / TOUR_PEAK_MIN)
                        let wx = B83.x - A83.x, wz = B83.z - A83.z
                        const wd = Math.hypot(wx, wz) || 1
                        curDevF = Math.max(curDevF, Math.abs((cF.x - A83.x) * (wz / wd) - (cF.z - A83.z) * (wx / wd)))
                    }
                }
            }
            if (f.dwell === 1) {
                const chip = await page.evaluate(() => { const el = document.querySelector('[data-q="tour-chip"]'); return { t: el ? el.textContent : '', o: el ? Number(el.style.opacity || 0) : 0 } })
                const kNow = f.stops[f.i].split(':')[0]
                if (chip.o > 0.6 && chip.t.includes(kNow) && chip.t.includes(wordOf[kNow])) chipOk = true
            }
            if (f.i === 0 && f.dwell === 1 && !camA) camA = await page.evaluate(() => window.__grindTest.camPos())
            if (f.i === 2 && f.dwell === 1) camB = await page.evaluate(() => window.__grindTest.camPos())
        }
        if (s.screen === 'over') break
        await page.waitForTimeout(90)
    }
    r.check('#3941 slice 75 ride order beats lease order: banks K→S→E fly as K,S,E — stops K:… S:… E:…, ridden KSE, dwell AND fly phases seen, index walked 0→2',
        sawFlight && stopsStr === `K:${wordOf.K} S:${wordOf.S} E:${wordOf.E}` && riddenStr === 'KSE' && sawDwell && sawFly && iMax === 2,
        `flight=${sawFlight} stops=[${stopsStr}] ridden=${riddenStr} dwell=${sawDwell ? 'y' : 'n'} fly=${sawFly ? 'y' : 'n'} iMax=${iMax}`)
    r.check('#3941 slice 75 the crane moved and named: camera relocated >3 m between stop-K and stop-E dwell poses, chip showed the dwelling letter+word above 0.6 opacity',
        !!camA && !!camB && Math.hypot(camB.x - camA.x, camB.z - camA.z) > 3 && chipOk,
        `move=${camA && camB ? Math.hypot(camB.x - camA.x, camB.z - camA.z).toFixed(1) : 'n/a'}m chip=${chipOk ? 'y' : 'n'}`)
    // flush the flight's last leg (it ends with the flight, not an edge)
    const RTf = recapPathAt(7, ['K', 'S', 'E'])
    if (prevFI >= 0 && curDevF > 0 && prevFI + 1 < RTf.length) legRatioF.push(curDevF / (TOUR_ARC * tourArcScaleAt(RTf, prevFI)))
    r.check('#3941 slice 83 the recap flight CURVES too (#4616 item 3): mid-flight (dwell 0) on a finished run with three banked letters, the real camera bows off the chord between the two BREATHED RECAP poses — per-leg deviation over the recap table\'s OWN designed bow (tourArcScaleAt rides the ride-order chain, so a straighter ridden line plans a shallower bow) reaches at least LEGARC on every completed leg — the arc witness slice 82 built for the attract now flies the line the player actually rode',
        legRatioF.length >= 2 && legRatioF.every((q) => q >= LEGARC),
        `ratios=[${legRatioF.map((q) => q.toFixed(2)).join(' ')}]`)
    const T75 = tourPathAt(7), inh75 = ['K', 'S', 'E'].map((k) => T75.find((t) => t.k === k).dwell)
    r.check('#3941 slice 85 the recap clock is RE-MEASURED live (#4631): every banked stop\'s dwellSec on the hook equals the node re-derivation park.recapPathAt(7, KSE)[i].dwell (±half a report-step), all three stops observed, AND every observed dwell differs from what tour-order inheritance would have stamped (>0.005 s at every stop) — the flight holds its own ride chords, in the page, on the clock the crane actually runs',
        [0, 1, 2].every((i) => dwellSecSeen[i] !== undefined && Math.abs(RTf[i].dwell - dwellSecSeen[i]) <= 0.005 + 1e-9 && Math.abs(dwellSecSeen[i] - inh75[i]) > 0.005),
        `seen=[${[0, 1, 2].map((i) => dwellSecSeen[i]).join(' ')}] re-derived=[${RTf.map((s) => s.dwell.toFixed(3)).join(' ')}] inherit=[${inh75.map((q) => q.toFixed(3)).join(' ')}]`)
    // leg 23 — skip law: Space mid-flight lands it instantly onto the card
    await page.keyboard.press('Space')   // over → attract
    await page.waitForFunction(() => window.__grindTest.state().screen === 'attract', null, { timeout: 5000 })
    await page.keyboard.press('Space')   // drop in
    await page.waitForFunction(() => window.__grindTest.state().phase === 'play', null, { timeout: 8000 })
    for (const k of ['S', 'T']) {
        await page.evaluate((p) => window.__grindTest.teleport({ x: p.x, z: p.z, y: p.y, air: false, speed: 4 }), park75(k))
        await page.waitForFunction((kk) => Object.keys(window.__grindTest.state().letters || {}).includes(kk), k, { timeout: 5000 })
    }
    await page.evaluate(() => window.__grindTest.teleport({ timeLeft: 0.02 }))
    await page.waitForFunction(() => window.__grindTest.flight().on || window.__grindTest.state().screen === 'replay', null, { timeout: 10000 })
    if (await page.evaluate(() => window.__grindTest.state().screen === 'replay')) {
        await page.waitForFunction(() => window.__grindTest.flight().on, null, { timeout: 30000 })
    }
    await page.waitForFunction(() => window.__grindTest.flight().i >= 1, null, { timeout: 10000 })
    await page.keyboard.press('Space')
    const skip = await page.evaluate(() => ({ screen: window.__grindTest.state().screen, on: window.__grindTest.flight().on }))
    r.check('#3941 slice 75 skip law: Space during the flight lands it instantly — flight off, over card up, no swallowed input',
        skip.screen === 'over' && !skip.on, `screen=${skip.screen} on=${skip.on}`)
    // leg 24 — worthiness: one banked letter earns no flight, straight to card
    await page.keyboard.press('Space')   // over → attract
    await page.waitForFunction(() => window.__grindTest.state().screen === 'attract', null, { timeout: 5000 })
    await page.keyboard.press('Space')   // drop in
    await page.waitForFunction(() => window.__grindTest.state().phase === 'play', null, { timeout: 8000 })
    await page.evaluate((p) => window.__grindTest.teleport({ x: p.x, z: p.z, y: p.y, air: false, speed: 4 }), park75('A'))
    await page.waitForFunction(() => Object.keys(window.__grindTest.state().letters || {}).includes('A'), null, { timeout: 5000 })
    await page.evaluate(() => window.__grindTest.teleport({ timeLeft: 0.02 }))
    let everOn = false
    const t1 = Date.now()
    while (Date.now() - t1 < 15000) {
        if (await page.evaluate(() => window.__grindTest.flight().on)) everOn = true
        if (await page.evaluate(() => window.__grindTest.state().screen === 'over')) break
        await page.waitForTimeout(60)
    }
    r.check('#3941 slice 75 worthiness: one banked letter flies nothing — the run lands on the over card and the flight stayed off',
        !everOn, `everOn=${everOn}`)
}

// #3941 slice 76 — CHIP TICK, legs 25–27. Node (grindcheck CHIP76) legislates
// the table, the gates and the reset; here the voice must ride a REAL line:
// 25) first light is mute — through the lease card AND its retire edge the
//     climb sleeps (the card names all five words itself);
// 26) the bank the breath STANDS ON hands the breath over and pays EXACTLY
//     one tick, the tok naming the hook's new live target — banks driven in
//     ARROW order by REAL proximity, unpaid nearest-hops silent;
// 27) the ledger closes at ticks == banks (replay, recap flight and the over
//     card add nothing silent), and the next drop-in starts at zero again.
// The board is HELD on the far corner during the card (headless card-time is
// frame-time: ~190 frames ≈ 15 real s — long enough to ride a whole line; the
// hold keeps banks, bails and the voice itself honest to the leg's script).
    const S76 = lettersAt(7)
    const park76 = (k) => { const st = S76.find((s) => s.k === k); return { x: st.x, z: st.z, y: st.y - 1.0 } }
    const ck = () => page.evaluate(() => window.__grindTest.chipKick())
    // (Card-time has been REAL seconds since slice 84 (#4620) — the 3.2 s
    // card lives ~3.2 real s even on headless software rendering, not the
    // frame-tied era's 15–20 s. Slice-86 (#4621 item 3) keys the retire wait
    // below off the hook's own card flag and budgets the card's seconds:
    // envelope 30 s → 9 s. The board is still HELD on the far corner while
    // the card lasts — 3.2 world-seconds is still downhill travel that can
    // reach a station's payout — refreshed at ~4 Hz so no bank and no bail
    // can happen before the breath even lights.)
    const corner76 = (() => {
        let best = { x: 0, z: 0 }, bestD = -1
        for (let x = -34; x <= 34; x += 2) for (let z = -30; z <= 30; z += 2) {
            const d = Math.min(...S76.map((s) => Math.hypot(x - s.x, z - s.z)))
            if (d > bestD) { bestD = d; best = { x, z } }
        }
        return { ...best, y: parkHeight(best.x, best.z), clear: +bestD.toFixed(1) }
    })()
    const hold76 = () => page.evaluate((p) => window.__grindTest.teleport({ x: p.x, z: p.z, y: p.y, air: false, speed: 0 }), corner76)
    await page.goto(`${BASE}?seed=7`, { waitUntil: 'load' })
    await page.waitForFunction(() => !!window.__grindTest, { timeout: 15000 })
    // in-page rAF sampler (slice-74 pattern): the rAF loop IS the pump for
    // the waits below — pure Node-side polling starves the sim clock under
    // headless throttling. The trace carries every chipKick frame on the play
    // screen: the tick voice becomes a readable log the legs READ.
    await page.evaluate(() => {
        const A = { trace: [], raf: 0 }
        window.__gc76 = A
        const step = () => {
            const g = window.__grindTest
            const st = g && g.state && g.state()
            const c = g && g.chipKick && g.chipKick()
            if (c && st && st.screen === 'play') A.trace.push([c.card ? 1 : 0, c.ticks, c.tickTok, st.phase, Object.keys(st.letters || {}).join('')])
            A.raf = requestAnimationFrame(step)
        }
        A.raf = requestAnimationFrame(step)
    })
    await page.evaluate(() => window.__grindTest.start())
    await page.waitForFunction(() => window.__grindTest.state().phase === 'play', null, { timeout: 8000 })
    let cardGone76 = false
    const tc76 = Date.now()
    while (!cardGone76 && Date.now() - tc76 < 9000) {
        await hold76()
        cardGone76 = await page.evaluate(() => !window.__grindTest.chipKick().card)
        await page.waitForTimeout(250)
    }
    // leg 25 — first light mute: every traced frame from the card's first to
    // its retire plus ~1 s of lit breath shows the climb asleep (the card
    // names all five words itself; the first light after it names none).
    const ts76 = Date.now()
    while (Date.now() - ts76 < 1000) { await hold76(); await page.waitForTimeout(250) }
    let v25 = []
    {
        const bad = await page.evaluate(() => {
            const T = window.__gc76.trace
            const ret = T.findIndex((t) => t[0] === 0)
            if (ret < 1) return ['no-retire-frame']
            const win = T.slice(0, ret + 1)
            const b = []
            win.forEach((t, i2) => { if (t[1] !== 0 || t[2] !== null) b.push(`#${i2}:${JSON.stringify(t)}`) })
            if (win.length < 20) b.push(`short-window:${win.length}`)   // slice-85 (#4621): the card is 3.2 REAL s since #4620 — at software-rendered 10 fps that is ~32 frames; the old ≥30 assumed the frame-tied era's 15–20 s card. 20 still proves the window spans the card's own tempo.
            return b
        })
        v25 = bad
        r.check('#3941 slice 76 first light is mute: through the lease card AND its retire edge (+1 s of breath after) the climb sleeps — zero ticks and no tok on every traced frame (the card already names all five)',
            v25.length === 0 && cardGone76, v25.slice(0, 3).join(' ; '))
    }
    // leg 26 — bank in ARROW order: teleport onto the station the breath is
    // lit for, the bank pays, and the handoff sounds EXACTLY one tick naming
    // where the breath lands. (The arrow's order IS the ride order — this is
    // the line the scoreboard is pointing down.)
    let viol = [], seen = []
    for (let i = 0; i < 3 && viol.length === 0; i++) {
        const c0 = await ck()
        const k0 = c0.k
        if (!k0) { viol.push(`no-arrow-target:${JSON.stringify(c0.k)}/${c0.gap}`); break }
        await page.evaluate((p) => window.__grindTest.teleport({ x: p.x, z: p.z, y: p.y, air: false, speed: 4 }), park76(k0))
        await page.waitForFunction((kk) => Object.keys(window.__grindTest.state().letters || {}).includes(kk), k0, { timeout: 8000 })
        await page.waitForFunction((n) => window.__gc76.trace.some((t) => t[1] >= n), c0.ticks + 1, { timeout: 8000 }).catch(() => {})
        const c = await ck()
        seen.push(`${k0}->${c.tickTok}(+${c.ticks - c0.ticks})`)
        if (c.ticks !== c0.ticks + 1 || c.tickTok !== c.k) viol.push(`${k0}:got ${c.tickTok} +${c.ticks - c0.ticks} want ${c.k}`)
    }
    r.check('#3941 slice 76 the bank the breath stands on pays exactly ONE tick naming the new landing: three arrow-order banks by REAL proximity each advance ticks by one and tickTok equals the hook\'s live k — and unpaid nearest-hops (drift toward the next station) add nothing',
        viol.length === 0 && seen.length === 3, seen.join(' '))
    await page.evaluate(() => window.__grindTest.teleport({ timeLeft: 0.02 }))
    let overSeen = false
    const t76b = Date.now()
    while (Date.now() - t76b < 40000 && !overSeen) {
        if (await page.evaluate(() => window.__grindTest.flight().on)) await page.keyboard.press('Space')   // skip law straight to the card
        if (await page.evaluate(() => window.__grindTest.state().screen === 'over')) overSeen = true
        else await page.waitForTimeout(250)
    }
    const cEnd = await ck()
    r.check('#3941 slice 76 the ledger closes honest: over card up after three banks, ticks === 3 — replay, recap flight and the card add nothing silent',
        overSeen && cEnd.ticks === 3, `over=${overSeen} ticks=${cEnd.ticks} tok=${cEnd.tickTok}`)
    // leg 27 — the next line inherits silence
    await page.keyboard.press('Space')   // over → attract
    await page.waitForFunction(() => window.__grindTest.state().screen === 'attract', null, { timeout: 5000 })
    await page.keyboard.press('Space')   // drop in
    await page.waitForFunction(() => window.__grindTest.state().phase === 'play', null, { timeout: 8000 })
    const cNew = await ck()
    r.check('#3941 slice 76 a new line inherits silence: after the 3-tick line the next drop-in starts at ticks === 0, tok null — the climb is per-run, not per-session',
        cNew.ticks === 0 && cNew.tickTok === null, `ticks=${cNew.ticks} tok=${cNew.tickTok}`)
    await page.evaluate(() => { cancelAnimationFrame(window.__gc76.raf); window.__gc76 = null })

// #3941 slice 81 / #4587 — TOUR MARGIN + VOICE (#4555 items 1,2,3,5), legs 28–31.
// 28) the REAL camera breathes: the dolly rises 0→1 across each fly leg and
//     the plate NEAR edge settles at ≤ 0.87 of frame height, always below its
//     card (the new TOUR_EDGE_TARGET, measured on the lens that ships);
// 29) the preview keeps its #4566 voice: stop 1 is named by the arm rung and
//     every arrival after it rings exactly once (blip == stop index + 1, no
//     chatter — the shipped ladder, counted);
// 30) the very first input is never swallowed (#4555 item 3): Space on the
//     earliest driver-observable armed frame lands on play with the tour dead;
// 31) phone portrait 375×667 (#4555 items 2+6): the dwelling card stays
//     ≥ 40 px tall, ≥ 0.15 of screen clear of the title column, near ≤ 0.90.
{
    await page.goto(`${BASE}?seed=3`, { waitUntil: 'load' })
    await page.waitForFunction(() => !!window.__grindTest, { timeout: 15000 })
    await page.evaluate(() => {
        const A = { stops: {}, raf: 0, blipAt1: null, last: null, flyDmin: 9, flyDmax: -9 }
        window.__gc77 = A
        const step = () => {
            const t = window.__grindTest && window.__grindTest.tour && window.__grindTest.tour()
            if (t && t.on && t.near && t.frame) {
                if (t.dwell === 0) { A.flyDmin = Math.min(A.flyDmin, t.dolly); A.flyDmax = Math.max(A.flyDmax, t.dolly) }
                if (t.dwell === 1) {
                    if (t.i === 0 && A.blipAt1 === null) A.blipAt1 = t.blip
                    A.last = [t.i, t.blip]
                    const rec = (A.stops[t.i] = A.stops[t.i] || { dmin: 9, dmax: -9, nmin: 9, nmax: -9, gmin: 9, fmax: 0 })
                    rec.dmin = Math.min(rec.dmin, t.dolly); rec.dmax = Math.max(rec.dmax, t.dolly)
                    rec.fmax = Math.max(rec.fmax, t.fov || 0)
                    const nf = t.near[t.i], lf = t.frame[t.i]
                    rec.nmin = Math.min(rec.nmin, nf); rec.nmax = Math.max(rec.nmax, nf)
                    rec.gmin = Math.min(rec.gmin, nf - lf)
                }
            }
            A.raf = requestAnimationFrame(step)
        }
        A.raf = requestAnimationFrame(step)
    })
    await page.waitForFunction(() => Object.keys(window.__gc77.stops).length >= 4, { timeout: 90000 }).catch(() => {})
    const B = await page.evaluate(() => { const { raf, ...R } = window.__gc77; return R })
    const vs77 = Object.entries(B.stops).filter(([, r]) => r.dmax >= 0.9)   // dwells sampled on the breathed-wide hold
    r.check('#3941 slice 81 the real camera buys bottom margin (#4587): the fly leg sweeps dolly 0→1 (the brake), every visited dwell HOLDS the breathed pose (dolly === 1), and on the lens that ships the plate near edge never passes 0.87 of viewport height across the whole dwell — arrival included (the beat cut lands the composed frame) — sitting ≥ 0.02 BELOW the letter card it frames (measured max near ' + vs77.map(([, r]) => r.nmax.toFixed(2)).join(' ') + ')',
        Object.keys(B.stops).length >= 4 && vs77.length >= 3 && B.flyDmin <= 0.3 && B.flyDmax >= 0.8
        && vs77.every(([, r]) => r.nmax <= 0.87 && r.gmin >= 0.02 && r.dmin >= 0.9),
        Object.entries(B.stops).map(([i, r]) => `#${i}d${r.dmin.toFixed(2)}-${r.dmax.toFixed(2)}n${r.nmax.toFixed(2)}g${r.gmin.toFixed(2)}f${r.fmax.toFixed(1)}`).join(' ') + ` fly=${B.flyDmin.toFixed(2)}-${B.flyDmax.toFixed(2)}`)
    // the composed dwell shot (slice-72 lesson: a screenshot IS the test):
    // park the shutter on the in-page edge at full breath, end of a beat.
    await page.evaluate(() => new Promise((res) => {
        const tick = () => {
            const t = window.__grindTest && window.__grindTest.tour && window.__grindTest.tour()
            if (t && t.on && t.dwell === 1 && t.dolly >= 0.92) res(true); else requestAnimationFrame(tick)
        }
        tick()
    }).catch(() => false))
    await page.screenshot({ path: '/tmp/forge/grindarc-tour77-dwell.png' })
    // leg 29 — the voice: the ladder rings stop 1 at the arm and one rising
    // triangle per arrival; the counter tracks the stop index exactly.
    r.check('#3941 slice 81 the preview sounds its stops (#4555 item 5): the arm rung names stop 1 (blip === 1 during the opening dwell, per the shipped #4566 ladder) and after at least three arrivals the counter equals the stop index + 1 exactly — one rising triangle per hand-off, none double-tapped',
        B.blipAt1 === 1 && Array.isArray(B.last) && B.last[1] === B.last[0] + 1 && B.last[0] >= 3,
        `first=${B.blipAt1} last=${JSON.stringify(B.last)}`)
}
// leg 30 — the opening flash swallows nothing: Space the instant the driver can
// observe the armed tour (first rAF after mount, inside the cut-in beat).
{
    await page.goto(`${BASE}?seed=5`, { waitUntil: 'load' })
    const t30 = await page.evaluate(() => new Promise((res) => {
        const tick = () => {
            const g = window.__grindTest
            if (g && g.tour && g.tour().on) res(g.tour().t); else requestAnimationFrame(tick)
        }
        tick()
    }))
    await page.keyboard.press('Space')
    const ok30 = await page.waitForFunction(() => window.__grindTest.state().screen === 'play', null, { timeout: 8000 }).then(() => true).catch(() => false)
    const s30 = await page.evaluate(() => ({ on: window.__grindTest.tour().on, scr: window.__grindTest.state().screen }))
    r.check('#3941 slice 81 the first frame answers (#4555 item 3): Space on the earliest driver-observable armed frame (card-clock t ≤ 0.35, inside the opening hard-cut beat) still drops in — screen play, tour dead, nothing swallowed at the very start of the attract',
        ok30 && !s30.on && t30 <= 0.35, `t=${t30} scr=${s30.scr} on=${s30.on}`)
}
// leg 31 — phone portrait: the tour reads at 375×667 (its own page; the
// showcase shots below keep the driver's viewport).
{
    const p2 = await browser.newPage()
    p2.on('pageerror', () => { pageErrors++ })
    await p2.setViewportSize({ width: 375, height: 667 })
    await p2.goto(`${BASE}?seed=3`, { waitUntil: 'load' })
    await p2.waitForFunction(() => !!window.__grindTest, { timeout: 15000 })
    await p2.evaluate(() => {
        const A = { minGap: 9, minPx: 99999, maxNear: -9, samples: 0, raf: 0 }
        window.__gp77 = A
        const step = () => {
            const t = window.__grindTest && window.__grindTest.tour && window.__grindTest.tour()
            if (t && t.on && t.dwell === 1 && t.near && t.frame && t.cardPx > 0) {
                const el = document.querySelector('[data-q="attract-title"]')
                const bottom = el ? el.getBoundingClientRect().bottom / window.innerHeight : 0
                A.minGap = Math.min(A.minGap, t.frame[t.i] - bottom)
                A.minPx = Math.min(A.minPx, t.cardPx)
                A.maxNear = Math.max(A.maxNear, t.near[t.i])
                A.samples++
            }
            A.raf = requestAnimationFrame(step)
        }
        A.raf = requestAnimationFrame(step)
    })
    await p2.waitForFunction(() => !window.__grindTest.tour().on || window.__gp77.samples >= 150, { timeout: 90000 }).catch(() => {})
    const P = await p2.evaluate(() => { cancelAnimationFrame(window.__gp77.raf); const { raf, ...R } = window.__gp77; return R })
    await p2.screenshot({ path: '/tmp/forge/grindarc-tour77-portrait.png' })
    await p2.close()
    r.check('#3941 slice 81 the tour reads on a phone (#4555 items 2+6): at 375×667 every settled dwell holds the dwelling letter card ≥ 40 px tall (findable against the concrete), keeps ≥ 0.15 of screen height clear below the attract title column, and the plate near edge never drops under 0.90 of the frame (measured card ≥ minPx px, gap ≥ +minGap, near ≤ maxNear)',
        P.samples >= 40 && P.minPx >= 40 && P.minGap >= 0.15 && P.maxNear <= 0.90,
        `card≥${P.minPx}px gap≥${P.minGap.toFixed(2)} near≤${P.maxNear.toFixed(2)} samples=${P.samples}`)
}

r.check('zero page errors across the whole drive', pageErrors === 0, `${pageErrors}`)

// showcase plates for the human eye: reload seed 7 so every word is crisp
// again, park the rider a readable stone's throw from the carved words (the
// bank radius is ~1 m, well short of these poses) and let the chase cam
// settle. LAND reads north-flowing with its rows fanning left with the
// landing carve; RAIL reads east out of the pipe with its rows fanning right.
await page.goto(`${BASE}?seed=7`, { waitUntil: 'load' })
await page.waitForFunction(() => !!window.__grindTest, { timeout: 15000 })
await page.keyboard.press('Space')
// ── #4555 polish pass ────────────────────────────────────────────────────────
// The crane dwells CLEAN: the dwelled plate never buries its near edge below
// the frame line (live-corner evidence through the REAL camera), the arrival
// sting climbs 1..5 with the stops, an input in the very first flash frames
// still drops in un-swallowed, and on a 375×667 phone the lower-half attract
// text steps out so the low-third sits free for the letter it names.
{
    const per45 = {}
    for (let sd = 0; sd < 8; sd++) {
        await page.goto(`${BASE}?seed=${sd}`, { waitUntil: 'load' })
        await page.waitForFunction(() => !!window.__grindTest, { timeout: 15000 })
        await page.evaluate(() => {
            window.__p45 = {}; window.__b45 = []
            const f = () => { const t = window.__grindTest.tour()
                if (t.on && t.dwell === 1 && t.edges) window.__p45[t.i] = Math.max(window.__p45[t.i] ?? -9, ...t.edges)
                if (t.on && t.dwell === 1) window.__b45.push([t.i, t.blip])
                requestAnimationFrame(f) }
            requestAnimationFrame(f)
        })
        await page.waitForFunction(() => !window.__grindTest.tour().on && Object.keys(window.__p45).length >= 4, null, { timeout: 150000 }).catch(() => {})
        per45[sd] = await page.evaluate(() => ({ e: window.__p45, b: window.__b45 }))
    }
    const allE = Object.values(per45).flatMap((v) => Object.values(v.e))
    const worstE = allE.length ? Math.max(...allE) : 9
    const bl = Object.values(per45).flatMap((v) => v.b)
    const blipOk = bl.length >= 20 && bl.every(([i, n]) => n === i + 1)
    r.check('#4555/#4587 dwells never bury the paint: over fresh-load flights on all 8 seeds every settled dwell holds the dwelled plate\'s near corner from passing 0.87 of viewport height — TOUR_EDGE_TARGET, the very line the Node law legislates (tightened 0.93 -> 0.87 since #4587: the dwell BREATHES out TOUR_DOLLY, and the breath buys the depth), measured through the REAL camera (pre-pass the blind-side stance ran 0.89–1.46 and cut the paint at every arc stop) — and every dwell arrival has rung its blip (blip == stop+1 up the five-stop ladder)',
        allE.length >= 30 && worstE <= TOUR_EDGE_TARGET + 0.001 && blipOk,
        `worst=${worstE.toFixed(3)} blips=${bl.length}/${bl.filter(([, n], k) => n === k % 5 + 1).length}`)
}
{
    // frame-zero skip: Space dispatched the moment the hook exists — inside the
    // opening hard-cut flash (arm KICK still live) — drops straight into play.
    await page.goto(`${BASE}?seed=3`, { waitUntil: 'load' })
    await page.waitForFunction(() => !!window.__grindTest && window.__grindTest.tour().on, { timeout: 15000 })
    const k0 = await page.evaluate(() => window.__grindTest.tour().kick)
    await page.keyboard.press('Space')
    await page.waitForFunction(() => window.__grindTest.state().screen === 'play', null, { timeout: 15000 }).catch(() => {})
    const s0 = await page.evaluate(() => ({ scr: window.__grindTest.state().screen, on: window.__grindTest.tour().on }))
    r.check('#4555 frame-zero tap-in: Space pressed the instant the attract arms (arrival KICK still > 0 — the opening hard-cut window) is never swallowed by the preview: the tour drops AND the drop-in happens',
        k0 > 0 && s0.scr === 'play' && !s0.on, `kick0=${k0} screen=${s0.scr}`)
    // arrows keep their job in the same window
    await page.goto(`${BASE}?seed=3`, { waitUntil: 'load' })
    await page.waitForFunction(() => !!window.__grindTest && window.__grindTest.tour().on, { timeout: 15000 })
    const k1 = await page.evaluate(() => window.__grindTest.tour().kick)
    await page.keyboard.press('ArrowLeft')
    await page.waitForTimeout(400)
    const s1 = await page.evaluate(() => ({ scr: window.__grindTest.state().screen, on: window.__grindTest.tour().on }))
    r.check('#4555 frame-zero cycle: ArrowLeft in the same flash window drops the tour but keeps its usual attract job (mode cycles, still on the plaza — no accidental drop-in)',
        k1 > 0 && s1.scr === 'attract' && !s1.on, `kick0=${k1} screen=${s1.scr}`)
}
{
    // phone portrait: the flight clears the stage — sub-lines below the title
    // hide while the crane dwells and return after the board is handed over.
    const p45 = await openGame(browser, { url: `${BASE}?seed=3`, viewport: { width: 375, height: 667 }, dsf: 2, hook: '__grindTest', wait: 300, touch: true })
    await p45.waitForFunction(() => { const t = window.__grindTest.tour(); return t.on && t.dwell === 1 && t.i >= 1 }, null, { timeout: 150000 }).catch(() => {})
    const ph = await p45.evaluate(() => {
        const t = window.__grindTest.tour()
        const hide = document.querySelector('[data-q="attract-tourhide"]')
        let maxB = 0
        for (const el of document.querySelectorAll('[data-q="attract-title"],[data-q="stage-select"],[data-q="tour-chip"]')) {
            const r = el.getBoundingClientRect()
            if (getComputedStyle(el).visibility !== 'hidden' && r.height > 0) maxB = Math.max(maxB, r.bottom / innerHeight)
        }
        return { op: hide ? getComputedStyle(hide).opacity : '-1', fr: t.frame ? t.frame[t.i] : -1, i: t.i, maxB }
    })
    await p45.waitForFunction(() => !window.__grindTest.tour().on, null, { timeout: 150000 }).catch(() => {})
    await p45.waitForTimeout(1200)
    const back = await p45.evaluate(() => { const h = document.querySelector('[data-q="attract-tourhide"]'); return h ? getComputedStyle(h).opacity : '-1' })
    await p45.close()
    r.check('#4555 the phone gets a clean shot: at 375×667 portrait, while the crane dwells the coach-card/ticker cluster is faded to 0 and no attract text sits below 0.52 of the viewport (measured ' + ph.maxB?.toFixed?.(2) + '≤0.52 — the pre-pass column reached 0.705 and stacked on the letter zone), the dwelled letter still rides low-third ≥ 0.58, and the text returns to full once the flight is over',
        ph.op === '0' && ph.fr >= 0.58 && back === '1',
        `hide=${ph.op} letter=${ph.fr} back=${back} maxBottom=${ph.maxB}`)
}

{
    // #3941 slice 78 — leg 28, THE RIM LOOP IN THE PAGE. grindcheck pins v6's
    // line; here the RIM loop must actually ride the plaza behind the title.
    // ?style=6 origins the rotation at RIM (slice 124 kept "?style=n still
    // origins the ladder"): the corner chip names the rider, the rider is
    // drawn around the BACK of the halfpipe (x ≤ −45.4 on-screen), the run
    // banks at least S-K-A-T on the way, and the loop CYCLES onward — in
    // attract a run ends only when the sim is over, so the rotation itself is
    // the finish line: checkEnd returns to the plaza the same tick a win
    // lands, which is why the fifth bank is not observable from state by
    // design, and why this leg grades the ride, the rim and the cycle instead.
    // #8023 RE-AUTHOR (2026-12-16): the plate law below was written against
    // the 7-plate rotation AND the style-id chip (`LOOP ${attractV + 1}/…`,
    // so ?style=6 read LOOP 7/7 · RIM). Slice 124 (#5124) re-based the chip
    // to count the VISITOR's loops (attractLoop — the law grindattractrail
    // and every shout leg now pin: LOOP 1/13 · <NAME> on a fresh visit), and
    // the plaza grew 7→13 with HEEL (#5029), SPIN (slice 126), MEGA (slice
    // 128), BIG (slice 129), RUNG (slice 131) and DARE (slice 152). The page
    // stayed faithful through all of it — measured on BOTH boxes (#8023): a
    // fresh ?style=6 visit reads LOOP 1/13 · RIM, loop 1 of the visitor's
    // cycle, the seventh plate of the ladder, minx −45.68, banked 4, cycled.
    // Nightly does not run this advisory suite, which is why the stale
    // expectation sat unseen until #7966's second-box proof. The ride, the
    // rim and the cycle bars are untouched — same shape as #7966's slice-70
    // recalibration: bar/expectation stale, page faithful. Self-contained:
    // earlier legs leave waiting-line banks in storage and a re-ridden bank
    // is the player's line, not the bot's — clear it and reload so the plaza
    // starts on the RIM loop.
    const errBefore28 = pageErrors
    await page.goto(`${BASE}?style=6`, { waitUntil: 'load' })
    await page.waitForFunction(() => !!window.__grindTest, { timeout: 15000 })
    await page.evaluate(() => { try { localStorage.clear() } catch { /* private mode: fresh profile anyway */ } })
    await page.reload({ waitUntil: 'load' })
    await page.waitForFunction(() => !!window.__grindTest, { timeout: 15000 })
    await page.evaluate(() => {
        window.__r78 = { minx: 0, banked: 0, plate: '', ticks: 0, cycled: false, best: null }
        const f = () => {
            const s = window.__grindTest.state()
            if (s.attractStyle === 6 && s.phase === 'play') {
                window.__r78.ticks++
                if (typeof s.x === 'number') window.__r78.minx = Math.min(window.__r78.minx, s.x)
                window.__r78.banked = Math.max(window.__r78.banked, Object.keys(s.letters || {}).length)
                if (!window.__r78.plate) {
                    const el = document.querySelector('[data-q="attract-style"]')
                    if (el && el.textContent && getComputedStyle(el).opacity !== '0') window.__r78.plate = el.textContent
                }
            } else if (window.__r78.banked >= 4 && s.attractStyle !== 6) {
                window.__r78.cycled = true
                window.__r78.best = s.best ? s.best.score : null
            }
            requestAnimationFrame(f)
        }
        requestAnimationFrame(f)
    })
    await page.waitForFunction(() => window.__r78.cycled, null, { timeout: 90000, polling: 120 }).catch(() => {})
    const r78 = await page.evaluate(() => window.__r78)
    r.check('#3941 slice 78 the RIM loop rides the plaza for real (re-authored for #8023 against the shipped rotation): with the rotation origin at RIM the corner chip reads LOOP 1/13 · RIM — the visitor\'s first loop, the seventh plate of the thirteen-plate ladder (slice 78 was authored against LOOP 7/7 · RIM: the style-id chip of the 7-plate rotation, before slice 124 re-based the count to visitor loops and the plaza grew with HEEL/SPIN/MEGA/BIG/RUNG/DARE), the rider is drawn GROUNDed behind the halfpipe (x ≤ −45.4 on-screen — the coping the loop sings about is the ground it skates), at least S-K-A-T bank en route, and the loop FINISHES its run into the cycle (attract ends a run only when the sim is over, and checkEnd re-arms the plaza the very tick the win lands — five banks are never state-observable, so the rotation\'s next plate is the honest finish line), zero new page errors',
        r78.plate === 'LOOP 1/13 · RIM' && r78.banked >= 4 && r78.minx <= -45.4 && r78.ticks >= 120 && r78.cycled && pageErrors === errBefore28,
        `plate=${r78.plate} banked=${r78.banked} minx=${r78.minx} gated=${r78.ticks} cycled=${r78.cycled} best=${r78.best}`)
    await page.screenshot({ path: '/tmp/forge/grindarc-rim.png' })
}


// ── #3941 slice 84 (#4617): THE CARD LANDS ON TIME, measured under load ───
// The node laws prove the tick is real seconds; this leg watches the real
// renderer. With the CPU throttled 8× (the same software-rendered misery CI
// knows), the preview clock must still advance in near-real seconds and the
// 3.2 s lease card must live ~3.2 real seconds end to end — the frame-tied
// build rode that card 15–20 s (the slice-72 lesson) and crawled the tour at
// ~0.1× real tempo. Slope floor 0.7 leaves the 250 ms clamp honest at deep
// stalls but is unreachable by any frame-tied clock at this throttle.
{
    const page84 = await openGame(browser, { url: `${BASE}?seed=7`, hook: '__grindTest', wait: 400 })
    let errs84 = 0
    page84.on('pageerror', () => { errs84++ })
    const cdp84 = await page84.context().newCDPSession(page84)
    await page84.waitForFunction(() => window.__grindTest.tour().on && window.__grindTest.tour().t > 0.4, null, { timeout: 60000 })
    await cdp84.send('Emulation.setCPUThrottlingRate', { rate: 8 })
    await page84.waitForTimeout(500)
    const a84 = await page84.evaluate(() => window.__grindTest.tour().t)
    const wa84 = Date.now()
    await page84.waitForTimeout(1200)
    const b84 = await page84.evaluate(() => window.__grindTest.tour().t)
    const wb84 = Date.now()
    const slope84 = (b84 - a84) / ((wb84 - wa84) / 1000)
    // run out the lease card: born at the first play-mode sample above zero
    // (throttled round-trips can miss the 3.2 arming sample entirely), dead
    // at zero. Deep-stall clamping can shorten the measured span below 3.2;
    // nothing can stretch it toward the frame-tied 15–20 s this law hunts.
    let born84 = 0, dead84 = 0
    const t84 = Date.now()
    while (Date.now() - t84 < 14000) {
        const s84 = await page84.evaluate(() => ({ scr: window.__grindTest.state().screen, t: window.__grindTest.leaseSpell().t }))
        if (!born84) {
            if (s84.scr === 'play' && s84.t > 0) born84 = Date.now()
            else await page84.keyboard.press('Space')
        } else if (s84.t <= 0) { dead84 = Date.now(); break }
        await page84.waitForTimeout(40)
    }
    await cdp84.send('Emulation.setCPUThrottlingRate', { rate: 1 })
    const live84 = born84 && dead84 ? (dead84 - born84) / 1000 : 0
    r.check('#3941 slice 84 (#4617) presentation lands at designed tempo UNDER LOAD: with the CPU throttled 8× the preview clock still advances ≥0.7 s per real second (a frame-tied clock at this throttle crawls ~0.1×), and the 3.2 s lease card lives 2.4–4.4 real seconds from first play sample to zero (the frame-tied build rode it 15–20 s — slice-72\'s own measurement; clamped deep stalls and throttled sampling may shorten the observed span, never stretch it) — zero page errors',
        slope84 >= 0.7 && slope84 <= 1.15 && live84 >= 2.4 && live84 <= 4.4 && errs84 === 0,
        `slope=${slope84.toFixed(2)} card=${live84.toFixed(2)}s errs=${errs84}`)
    await page84.close()
}


// ── #3941 slice 86 (#4621): THE CLOCK WAITS WITH THE WORLD ─────────────────
// (1) PAUSE HOLDS THE CARD: drop in on seed 7, catch the lease card mid-spell,
// pause with Escape, sit 4 real seconds, resume — the card must be exactly
// where the player left it (its own t frozen within poll noise, viewClock
// reporting hold=true the whole time), still lit on resume, and only then
// spend its remaining designed seconds. Pre-pass it burned behind the overlay
// and died unseen (the issue's named asymmetry; scripts/lib/capture86.mjs
// keeps the photographic judgment).
// (2) THE TAPE READS ITS OWN SPELL: end a run while a live SPECIAL still
// burns — the frozen live sim.specialT used to pin slow84 at 0.5 and drag the
// WHOLE replay at half speed. The fixed build steps the fresh tape at full
// tempo: viewClock slow === 1 while the dead spell still sits on the frozen
// sim, and the replay input cursor advances ≥ 45 inputs/s (half-speed would
// crawl at ~30 — the gap is the law's teeth).
{
    const page86 = await openGame(browser, { url: `${BASE}?seed=7`, hook: '__grindTest', wait: 400 })
    // this tab must actually BREATHE: it joins the browser behind the suite's
    // main page, and a backgrounded tab's rAF stalls — viewClock would report
    // a stale frame (a stalled clock wearing the pause's clothes).
    await page86.bringToFront()
    let errs86 = 0
    page86.on('pageerror', () => { errs86++ })
    await page86.evaluate(() => window.__grindTest.start())
    await page86.waitForFunction(() => window.__grindTest.state().phase === 'play', null, { timeout: 8000 })
    await page86.waitForFunction(() => { const t = window.__grindTest.leaseSpell().t; return t > 0 && t <= 2.6 }, null, { timeout: 8000 })
    const pre86 = await page86.evaluate(() => ({ t: window.__grindTest.leaseSpell().t, vc: window.__grindTest.viewClock() }))
    await page86.keyboard.press('Escape')
    await page86.waitForTimeout(500)
    const p1 = await page86.evaluate(() => ({ t: window.__grindTest.leaseSpell().t, vc: window.__grindTest.viewClock() }))
    await page86.waitForTimeout(4000)
    const p2 = await page86.evaluate(() => ({ t: window.__grindTest.leaseSpell().t, vc: window.__grindTest.viewClock() }))
    await page86.keyboard.press('Escape')
    // resume is an EVENT, not a fixed wait: wait for the cabinet's own
    // hold to open (a foregrounded rAF resumes within a frame or two; a
    // throttled tab takes longer — the freeze numbers above are the law,
    // the resume just has to arrive and re-light the card).
    const resumed = await page86.waitForFunction(() => window.__grindTest.viewClock().hold === false, null, { timeout: 5000 })
        .then(() => true).catch(() => false)
    const r1 = await page86.evaluate(() => ({ t: window.__grindTest.leaseSpell().t, n: window.__grindTest.leaseSpell().n, vc: window.__grindTest.viewClock() }))
    const died86 = await page86.waitForFunction(() => window.__grindTest.leaseSpell().t <= 0, null, { timeout: 5000 })
        .then(() => true).catch(() => false)
    r.check('#3941 slice 86 (#4621 item 1) the PAUSE card waits with the world: mid-spell (t≤2.6, hold false) Escape freezes the lease card dead-still — its own clock moves ≤0.15 s across a 4.5 s overlay hold, viewClock reports hold=true at both holds, and on resume the card is STILL lit and then dies inside its remaining designed seconds (+5 s envelope) — zero page errors',
        pre86.t > 0 && pre86.vc.hold === false
        && Math.abs(p1.t - p2.t) <= 0.15 && p1.vc.hold === true && p2.vc.hold === true
        && resumed && r1.t > 0.2 && r1.n >= 1 && r1.vc.hold === false
        && died86 && errs86 === 0,
        `pre=${pre86.t} hold=${p1.vc.hold}/${p2.vc.hold}/${r1.vc.hold} holdΔ=${Math.abs(p1.t - p2.t).toFixed(3)} resume=${r1.t} n=${r1.n} resumed=${resumed ? 'y' : 'n'} died=${died86 ? 'y' : 'n'} errs=${errs86}`)
    // leg 2: end the run mid-spell — letters banked (replayWorthy by truth,
    // not padding), specialT lit, phase forced. checkEnd arms the replay from
    // the SAME run; the tape must run full tempo despite the dead spell.
    await page86.evaluate(() => window.__grindTest.start())
    await page86.waitForFunction(() => window.__grindTest.state().phase === 'play', null, { timeout: 8000 })
    await page86.waitForTimeout(2300)   // ≥ REPLAY_MIN (120) inputs on the log
    await page86.evaluate(() => window.__grindTest.teleport({ letters: { S: true }, specialT: 5, charge: 0 }))
    await page86.evaluate(() => window.__grindTest.teleport({ phase: 'over' }))
    await page86.waitForFunction(() => window.__grindTest.state().screen === 'replay', null, { timeout: 5000 })
    // let the derived view settle: the single frame whose top-of-frame derive
    // predates the mid-tick replay-arm legitimately reports the live spell —
    // the RATE below is what proves whose world is stepping.
    await page86.waitForTimeout(250)
    const q0 = await page86.evaluate(() => ({ i: window.__grindTest.state().replay.i, sp: window.__grindTest.state().specialT, vc: window.__grindTest.viewClock() }))
    const w0 = Date.now()
    await page86.waitForTimeout(1200)
    const q1 = await page86.evaluate(() => ({ i: window.__grindTest.state().replay ? window.__grindTest.state().replay.i : -1, vc: window.__grindTest.viewClock() }))
    const w1 = Date.now()
    const rate86 = (q1.i >= 0 ? q1.i - q0.i : 0) / ((w1 - w0) / 1000)
    r.check('#3941 slice 86 (#4621 item 2) the tape reads its OWN spell: a run ended mid-SPECIAL (live specialT 5.0 frozen on the sim) replays at FULL tempo — viewClock slow === 1 across the whole 1.2 s watch while the frozen sim still carries specialT > 0, and the input cursor advances ≥ 45 inputs/s (the pinned-half-speed build crawled at ~30) — zero page errors',
        q0.sp > 0 && q0.vc.slow === 1 && q1.vc.slow === 1 && q1.i >= 0 && rate86 >= 45 && errs86 === 0,
        `sp=${q0.sp} slow0=${q0.vc.slow} slow1=${q1.vc.slow} rate=${rate86.toFixed(1)}/s errs=${errs86}`)
    await page86.close()
}


await page.waitForTimeout(400)
const SHOTS = [
    { name: 'land', x: L.x, z: L.z - 3.5, heading: Math.PI / 2 },
    { name: 'rail', x: -30.5, z: -2.7, heading: 0 },
]
for (const sh of SHOTS) {
    await page.evaluate((p) => window.__grindTest.teleport({ x: p.x, z: p.z, y: p.y, air: false, heading: p.heading }),
        { ...sh, y: parkHeight(sh.x, sh.z) })
    await page.waitForTimeout(1500)
    await page.screenshot({ path: `/tmp/forge/grindarc-${sh.name}.png` })
}
r.exit(browser)
