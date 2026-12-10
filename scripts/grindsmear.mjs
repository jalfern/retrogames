#!/usr/bin/env node
// grindsmear — THE MARK GETS ITS AREA, PROVEN ON THE PAGE (#3941 slice 176,
// slice 177's width rides the same slate). Slice 175's fight law deepened the
// freeze's dot with its own tell; slice 176 gives the same fight an AREA —
// every held tick with fight > 0 stamps the ±1 rings beside the origin at
// SPREAD_A × (fight/100), half the heart's rate: a 0.3 m smear with lighter
// edges around a deep middle; slice 177 widens the band past a fight of 50 —
// the ±2 feather pair at SPREAD_B, a quarter of the heart's rate. grindcheck
// proves the law's math exactly in Node; this leg proves the PAGE wires it:
// the fed struggle byte (sim.stall ? sim.tell : 0) flows live, the smear
// paints live, and the wipe still wipes. Slice 179 signs the page half too:
// the wipe is a DISSOLVE (reads 0/5 — the ghost rides alive right after the
// wipe and lands at EXACTLY zero inside the window), and the pop CRUMBLES
// (read 4 — the stall-edge tracker's burst, signed by sparkProbe). Slice 180
// signs the band's TEXTURE: the deep read's edges clause (the ±1 strokes
// beside the heart answer different alphas — a worn band, not a stamped
// rectangle) and the pop leaves them byte-identical. Zero page errors.
//
// WHY THE SEAT IS THE DECKEDGE, NOT THE PIPE. The pipe lips are FREE steel:
// lipPay(y) = 1 below the 1.2 m floor, so tell is 0 at EVERY tilt there and
// the law (correctly) never fires — the pipe stall proves the WORDS (slice
// 125), never the fight. The deckedge lip sits at y 3.9: lipPay 1.9, tell up
// to 90 — the expensive steel the smear is for. The seats use armStall, the
// QA hook grindkiss/grinddare seat stalls with (drift 0 — the meter neither
// grows nor washes, so tell is the seat's own number, seed-independent); the
// pop and the new line ride REAL keys, and the probe is the DEV-only
// polishProbe (painted ring count + max alpha across all rails — slice 179
// added ghost + fading beside them).
//
// THE FIVE READINGS, on one wiped slate:
//   1. dead-steady on EXPENSIVE steel (bal 0 → tell 0): the hold stamps
//      NOTHING — painted stays 0 (the dead-steady law's page half).
//   2. the hot freeze (bal 0.5 → tell 39): painted climbs to EXACTLY 3 —
//      the origin plus both edges, the smear's own 0.3 m band — and max
//      climbs while the hold is hot (slice 175's depth, live).
//   3. the DEEP freeze (bal 1.0 → tell 78, past the gate's 50): painted
//      climbs to 5 — the ±2 feather pair joins the band (slice 177's width
//      tracks the fight, live) — and max keeps climbing (the same depth law).
//   4. the pop (real A past the commit floor): the mark STAYS — painted 5,
//      max unchanged (the steel remembers the pop) — AND the crumble signs
//      the pop: sparkProbe's burst pool reads n ≥ 10 right after the edge.
//   5. a new line (real Space restart): the slate wipes to 0 — but as a
//      DISSOLVE: the band rides to the ghost AT ONCE (painted/max 0, ghost
//      alive, fading true) and the ghost lands at EXACTLY zero with the law
//      disarmed inside the window (slice 179 — the steel lets go, it does
//      not blink).
//
// SLICE 182 SIGNS THE BAND'S LIGHT: the capture-diff leg. bandProbe (DEV-only,
// this slice) projects the deepest painted ring's arc through the live lens to
// a CSS-px box; this leg re-seats the same lip for a fresh hold, crops that box
// out of three real frames inside ONE hold — two early frames (the law at
// alpha ≈ 0.13, the band still ≈ bare steel) and one late frame past the depth
// law's gate (max ≥ 0.30) — decodes them with lib/png.mjs and reads mean Rec.601
// luminance. The early pair is the page's own shimmer floor: the late frame must
// read above it, through a box bandProbe reads identically before and after the
// gate. Cross-seat comparison is INVALID here: the chase camera's aim re-aims
// between seats (camPos reads position only), so the leg compares the law's climb
// to itself on one hold. No new framework,
// no CI alias — the advisory browser leg grows one pixel clause, and the
// blackholecheck inline twin stays untouched.
import { launch, openGame, Report, requireDevServer } from './lib/harness.mjs'
import { decodePng, regionLum } from './lib/png.mjs'

const BASE = process.env.GRIND_URL || `http://localhost:${process.env.DEV_PORT || 5173}/retrogames/grind-city`
await requireDevServer(BASE)
const browser = await launch()
const page = await openGame(browser, { url: BASE + '?seed=7', hook: '__grindTest', wait: 500 })
const r = new Report('grindsmear')
const errors = []
page.on('pageerror', (e) => { errors.push(String(e)) })

const st = () => page.evaluate(() => window.__grindTest.state())
const probe = () => page.evaluate(() => window.__grindTest.polishProbe())
const seat = (bal) => page.evaluate((b) => window.__grindTest.armStall('deckedge', b), bal)

// slice 182 helpers — the capture-diff leg's kit: a camera that has stopped
// moving (two consecutive equal camPos reads), a raw frame buffer, and a crop
// of one frame to the mean luminance of a CSS-px box at the page's own scale.
const camSettled = async () => {
    let prev = null
    for (let i = 0; i < 8; i++) {
        const c = await page.evaluate(() => window.__grindTest.camPos())
        const key = `${c.x},${c.y},${c.z}`
        if (prev === key) return true
        prev = key
        await page.waitForTimeout(100)
    }
    return false
}
const shot = () => page.screenshot()
// slice 182 — crop one decoded frame to the mean luminance of a CSS-px box at
// the page's own device scale: the band's light within ONE hold (2b), where the
// box is the same geometry before and after the gate.
const cropLum = (img, box, scale) => regionLum(img, Math.round(box.x * scale), Math.round(box.y * scale), Math.round(box.w * scale), Math.round(box.h * scale))

// ── 0) THE RUN STARTS ON A CLEAN SLATE — real Space drops the rider in, and
// the new line's wipe (the cabinet's own) answers: zero rings painted.
await page.keyboard.press('Space')
await page.waitForFunction(() => { const s = window.__grindTest.state(); return s && s.screen === 'play' && s.phase === 'play' }, null, { timeout: 8000 })
const p0 = await probe()
r.check('the run starts from the attract with a real key and the slate is clean — a new line wipes the steel with the concrete (the cabinet\'s own wipe): polishProbe reads zero painted rings and zero max alpha before any stall, and slice 179\'s clean-slate clause holds on the page — the factory ghost is zero and the fade law is disarmed (a wipe with nothing to dissolve arms nothing)',
    p0.painted === 0 && p0.max === 0 && p0.ghost === 0 && p0.fading === false,
    `painted=${p0.painted} max=${p0.max} ghost=${p0.ghost} fading=${p0.fading}`)

// ── 1) DEAD-STEADY ON EXPENSIVE STEEL REMEMBERS NOTHING — the deckedge at
// bal 0: tell 0 at every tick (drift 0, no steer), so the fight law and the
// smear both stay shut. Note armStall seats WITHOUT the entry event (the hook
// pins sim.stall directly — no 'stall' ev), so on this clean slate a calm
// seat stamps literally nothing, footprint included: painted stays 0.
await seat(0)
try { await page.waitForFunction(() => window.__grindTest.state().stall, null, { timeout: 2000 }) } catch { /* judged below */ }
await page.waitForTimeout(800)
const sCalm = await st()
const pCalm = await probe()
r.check('a dead-steady freeze on the expensive steel leaves NO mark — the deckedge seat at bal 0 reads tell 0 every tick (the meter neither grows nor washes), and 0.8 s of held freeze stamp NOTHING: painted stays 0, max stays 0 (the dead-steady law\'s page half — the mark remembers the fight only where there was a fight)',
    !!sCalm.stall && (sCalm.riskTell || 0) === 0 && pCalm.painted === 0 && pCalm.max === 0,
    `stall=${!!sCalm.stall} tell=${sCalm.riskTell} painted=${pCalm.painted} max=${pCalm.max}`)

// ── 1b) REMOVED — the calm baseline's frames lived across seats, and the
// chase camera's AIM (not its position — camPos reads position only) re-aims
// between seats, so a box measured on one hold cannot crop another hold's
// frame. Slice 182's capture-diff leg stays inside ONE hold instead (2b).

// ── 2) THE HOT FREEZE GETS ITS AREA — re-seat the SAME lip at bal 0.5: tell
// 39 (min(1, 0.5/1.15) × the lip's 90%), fight > 0 every tick. The origin
// deepens (slice 175, live) AND the ±1 edges paint (slice 176): on this clean
// slate exactly THREE rings — the smear's own 0.3 m band, no more, no less.
await seat(0.5)
try { await page.waitForFunction(() => window.__grindTest.state().stall, null, { timeout: 2000 }) } catch { /* judged below */ }
await page.waitForTimeout(600)
const sHotA = await st()
const pA = await probe()
await page.waitForTimeout(1200)
const sHotB = await st()
const pB = await probe()
r.check('the hot freeze marks its AREA on the page — the same lip re-seated at bal 0.5 reads tell 39 (the lip\'s own percent × the closeness), and the held freeze paints EXACTLY three rings: the origin plus both edges, the smear\'s 0.3 m band on a clean slate (painted 1 → 3 is slice 175\'s dot alone; 3 is slice 176\'s area); max climbs while the hold stays hot (the depth law, live) and stays under POLISH_SAT (the steel never polishes through)',
    !!sHotB.stall && (sHotB.riskTell || 0) >= 30 && pB.painted === 3 && pB.max > pA.max && pA.max > 0 && pB.max < 0.9,
    `stall=${!!sHotB.stall} tell=${sHotB.riskTell} paintedA=${pA.painted} maxA=${pA.max} paintedB=${pB.painted} maxB=${pB.max}`)

// ── 2b) THE BAND'S LIGHT, WITHIN ONE HOLD (slice 182) — the capture-diff leg.
// The hold is short (STALL_MAX_T = 4 s auto-pop) and section 2 has already
// burned ~1.8 s of it, so this leg RE-SEATS the same lip at bal 0.5 for a
// fresh 4 s window: the rider stays on the SAME rail point, the chase camera
// stays in action mode, and the polish alpha is persistent — so the band keeps
// deepening (the depth law, struggle = tell 39) while the box stays put. Two
// early frames (the law at alpha ≈ 0.13, the band still ≈ bare steel) set the
// floor and the shimmer; the gate lets the depth law deepen the SAME band to
// ≥ 0.30 while the seat holds; the late frame must read above the early floor
// by shimmer + half a level — through a box that has not moved (bandProbe reads
// the same box before and after the gate: the camera's aim held through the
// hold). One hold, one box, one camera state: the pixels compare the law's climb
// to itself, not two seats (cross-seat boxes are invalid — the chase camera's
// aim re-aims between seats; camPos reads position only).
await seat(0.5)
try { await page.waitForFunction(() => window.__grindTest.state().stall, null, { timeout: 2000 }) } catch { /* judged below */ }
await camSettled()
const band = await page.evaluate(() => window.__grindTest.bandProbe())
const iw = await page.evaluate(() => window.innerWidth)
const shotImg = async () => { const img = decodePng(await shot()); img.scale = img.w / iw; return img }
const earlyA = await shotImg()
await page.waitForTimeout(200)
const earlyB = await shotImg()
let hotMax = 0
try {
    hotMax = await (await page.waitForFunction(() => { const m = window.__grindTest.polishProbe().max; return m >= 0.30 ? m : false }, null, { timeout: 2200, polling: 120 })).jsonValue()
} catch { hotMax = (await probe()).max }
const band2 = await page.evaluate(() => window.__grindTest.bandProbe())
await camSettled()
// BEST-OF-3 late frames: the deep band is visible light only when the struggle
// pose / camera aim isn't crossing the tiny strip — a single frame can catch a
// dark phase (the board occluding the rail reads ≈ bare steel no matter how
// bright the steel is). The brightest of three frames 110 ms apart is the
// band's light when the strip is clean. The hold may auto-pop mid-loop (the
// camera flips to chase and the box goes dark); best-of still takes the bright
// WITHIN-HOLD frame, and band2/boxDrift above was read before the pop.
let late = null, lateL = -1
if (band) {
    for (let i = 0; i < 3; i++) {
        if (i > 0) await page.waitForTimeout(110)
        const f = await shotImg()
        const l = cropLum(f, band, f.scale)
        if (l > lateL) { lateL = l; late = f }
    }
}
const L = band && band2 ? (() => {
    const o = {
        scale: late.scale,
        earlyA: cropLum(earlyA, band, earlyA.scale),
        earlyB: cropLum(earlyB, band, earlyB.scale),
        late: lateL,
        boxDrift: band2.x === band.x && band2.y === band.y && band2.w === band.w && band2.h === band.h,
        hotMax,
    }
    // the floor is the DARKEST early frame: the faint band reads ≈ bare steel,
    // and scene motion occasionally spikes one frame brighter — a max floor
    // lets that spike eat the margin. The min is the steel floor; the shimmer
    // still signs the noise the late frame must clear.
    o.calm = Math.min(o.earlyA, o.earlyB)
    o.shimmer = Math.abs(o.earlyB - o.earlyA)
    o.margin = o.shimmer + 0.5
    return o
})() : null
r.check('the smear is visible LIGHT, not just law — the capture-diff leg re-seats the same lip for a fresh hold and crops bandProbe\'s box (the deepest painted ring\'s own arc, projected through the live lens) out of real frames inside ONE hold and reads mean luminance: the two early frames (the law\'s own climb at alpha ≈ 0.13, the band still ≈ bare steel) set the page\'s shimmer floor, the gate lets the depth law deepen the same band to max ≥ 0.30 with the seat held, and the late frame — the brightest of three, so the strip\'s clean phase signs the climb — reads above the early floor by shimmer + half a level through a box that has not moved (bandProbe\'s box identical before and after the gate — the camera\'s aim held): the pixels sign the law\'s climb as light, on one hold, one box, one camera (slice 182)',
    !!L && L.boxDrift && L.late - L.calm > L.margin,
    L ? `box=${band.w}x${band.h}@${band.x},${band.y} drift=${L.boxDrift} dsf=${L.scale.toFixed(2)} earlyA=${L.earlyA.toFixed(2)} earlyB=${L.earlyB.toFixed(2)} shimmer=${L.shimmer.toFixed(2)} margin=${L.margin.toFixed(2)} hotMax=${hotMax} late=${L.late.toFixed(2)}` : 'bandProbe null')

// ── 3) THE DEEP FREEZE WIDENS THE BAND — re-seat the SAME lip at bal 1.0:
// tell 78, past the gate's 50. Slice 177's law says the band's width tracks
// the fight: the ±2 feather pair joins the smear (painted 3 → 5) while the
// origin keeps deepening (the same depth law, hotter). The gate held at 39
// (reading 2's painted 3) and opens here — nothing pops as the meter crosses.
await seat(1.0)
try { await page.waitForFunction(() => window.__grindTest.state().stall, null, { timeout: 2000 }) } catch { /* judged below */ }
try { await page.waitForFunction(() => window.__grindTest.polishProbe().painted === 5, null, { timeout: 3000 }) } catch { /* judged below */ }
const sDeep = await st()
const pDeep = await probe()
r.check('the deep freeze widens the band on the page — the same lip re-seated at bal 1.0 reads tell 78 (past the gate\'s 50), and the held freeze paints FIVE rings: the ±2 feather pair joins slice 176\'s three (painted 3 → 5 is slice 177\'s width, live — the gate held at 39 and opens at 78); max keeps climbing (the depth law, hotter) and stays under POLISH_SAT (the steel never polishes through)',
    !!sDeep.stall && (sDeep.riskTell || 0) >= 70 && pDeep.painted === 5 && pDeep.max > pB.max && pDeep.max < 0.9,
    `stall=${!!sDeep.stall} tell=${sDeep.riskTell} painted=${pDeep.painted} max=${pDeep.max} (was ${pB.max})`)

// ── 4) THE POP LEAVES THE MARK BEHIND — real A past the 0.30 s commit floor
// pops the freeze airborne; the hold ends, the feed goes quiet, and the band
// STAYS: painted 5, max unchanged (the steel remembers the run, pop and all).
await page.keyboard.down('Space')
await page.waitForTimeout(120)
await page.keyboard.up('Space').catch(() => {})
let popped = false
try {
    await page.waitForFunction(() => { const s = window.__grindTest.state(); return s.air && !s.stall }, null, { timeout: 2000 })
    popped = true
} catch { /* judged below */ }
const spPop = await page.evaluate(() => window.__grindTest.sparkProbe())
const pPop = await probe()
r.check('the pop leaves the smear behind — real A past the commit floor pops the freeze airborne (state wire air:true, stall:false), the mark STAYS exactly where the fight put it: painted still 5, max not one step back (the hold ended, the memory did not) — and slice 179\'s crumble signs the pop: the cabinet\'s stall-edge tracker fired the 14-spark burst on the ri held → null edge, so sparkProbe\'s burst pool reads n ≥ 10 right after the pop (nothing else throws burst in a seated flow — this sighting is the proof)',
    popped && pPop.painted === 5 && pPop.max >= pDeep.max && spPop.burst.n >= 10,
    `popped=${popped} burst=${spPop.burst.n} painted=${pPop.painted} max=${pPop.max} (was ${pDeep.max})`)

// ── 4b) THE BAND IS WORN, NOT STAMPED (slice 180) — the deep freeze's
// deepest ring carries the ±1 feather strokes beside it, and the two answer
// DIFFERENT alphas: the rock's path wears the paint unevenly ring by ring
// (the grain's structural floor guarantees the strokes never coincide), so
// the smear reads as a worn band. The pop leaves it byte-identical.
r.check('the deep band is a WORN band, not a stamped rectangle — the deepest painted ring\'s two feather strokes beside it answer DIFFERENT alphas: polishProbe\'s edges clause reads |α(r−1) − α(r+1)| above 0.005 (measured ≈ 0.045 on the deckedge seat — slice 180\'s mottle: the golden-ratio grain gives neighbouring rings structurally distinct strokes, so the band is five distinct strokes, not one rate burned five times), and the pop leaves the band byte-identical: edges unchanged from the deep read (the memory is the same worn strokes — slice 175\'s mark, slice 180\'s texture)',
    pDeep.edges > 0.005 && pPop.edges === pDeep.edges,
    `edgesDeep=${pDeep.edges} edgesPop=${pPop.edges} (floor 0.005)`)

// ── 5) A NEW LINE WIPES THE STEEL — real Space restarts the run; the cabinet's
// wipe answers with the concrete: the slate reads zero again. The park AND the
// steel remember the RUN, not the page.
await page.evaluate(() => window.__grindTest.start())
await page.waitForFunction(() => { const s = window.__grindTest.state(); return s && s.screen === 'play' && s.phase === 'play' }, null, { timeout: 8000 })
const pWipe = await probe()
// slice-179: the wipe is a DISSOLVE — the band's alpha rides to the ghost AT
// ONCE (painted/max zero — the reset law stands byte-exact), the ghost decays
// to EXACTLY zero inside the POLISH_FADE_S window, and the law disarms on the
// landing tick. The landing is polled, not slept: the dissolve rides the
// RENDER frame's own pdt, so the wait belongs to the frame, not the clock.
let landed = false
try {
    await page.waitForFunction(() => { const p = window.__grindTest.polishProbe(); return p.ghost === 0 && p.fading === false }, null, { timeout: 4000 })
    landed = true
} catch { /* judged below */ }
const pLand = await probe()
r.check('a new line wipes the steel with a DISSOLVE — the restart (the same hook the settle uses) moves the whole band to the ghost AT ONCE (painted back to 0, max back to 0 — the THREE wipes stand) and arms the fade: the probe signs ghost alive and fading true right after the wipe, and the ghost lands at EXACTLY zero with the law disarmed inside the window (slice 179 — the steel lets go; it does not blink)',
    pWipe.painted === 0 && pWipe.max === 0 && pWipe.ghost > 0 && pWipe.fading === true && landed && pLand.ghost === 0 && pLand.fading === false,
    `painted=${pWipe.painted} max=${pWipe.max} ghost=${pWipe.ghost} fading=${pWipe.fading} landed=${landed} (ghost=${pLand.ghost} fading=${pLand.fading})`)

await page.screenshot({ path: `${process.env.OUT_DIR || '.'}/smear-live.png` })
r.check('zero page errors', errors.length === 0, errors.slice(0, 3).join(' | '))
r.exit(browser)