// grindstomp — STOMP THE LATCH, PROVEN ON THE PAGE (#3941 slice 140).
// grindcheck proves the law in Node: at the latch the rail skims RAIL_TOLL of
// along-speed, a held ↓ refuses most of it (STOMP_KEEP), the grab is forfeited
// and the manual/nollie forks decline. This drives the REAL render and proves
// what the page can show end to end:
//   (1) attract: the demo GRINDS (its pinned lines hit rails), every exit pays
//       the toll live, NOTHING ever exits faster than it entered, and the crouch
//       channel never charges — the attract never learns ↓ (play-only verb);
//   (2) play: the closed-loop rail driver hunts reachable rails at speed; when
//       it latches, a stomped attempt must keep MORE than a bare one and wear
//       the tuck on the rail. Slice 141 adds the FRESHNESS tell: the driver
//       presses ↓ on the descent, so a stomped rail must show its refused share
//       on the wire (`grindSq` > 0 while grinding) and the attract must never.
//       A roam that finds no rail says so honestly —
//       advisory: only the CI `static` job blocks merges (AGENTS.md rule 3);
//       the full two-sided law lives in the grindcheck wall.
//
// Run: DEV_PORT=5173 node scripts/grindstomp.mjs   (needs `npm run dev`)
import { launch, openGame, Report, requireDevServer } from './lib/harness.mjs'
import { RAIL_TOLL, STOMP_KEEP } from '../src/games/GrindCity/sim.js'
import { RAILS, parkHeight, railAt } from '../src/games/GrindCity/park.js'

const BASE = process.env.GRIND_URL || `http://localhost:${process.env.DEV_PORT || 5173}/retrogames/grind-city`
await requireDevServer(BASE)
const browser = await launch()
const page = await openGame(browser, { url: `${BASE}?seed=7`, hook: '__grindTest', wait: 500, viewport: { width: 1280, height: 720 }, dsf: 1 })
const r = new Report('grindstomp')
const errors = []
page.on('pageerror', (e) => errors.push(String(e)))
const state = () => page.evaluate(() => window.__grindTest.state())

// helper: pair grind exits with their entries from a sampled trace. Entry is
// the last pre-grind airborne speed (air holds speed constant), exit the first
// grounded speed after the rail (grind holds vt constant) — the pair brackets
// the toll exactly. Roam angles vary, so the honest read is the distribution:
// nothing beats its entry, and the best squared latch sits near `keep`.
function exits(trace) {
    const out = []
    let entry = null, sawG = false, rode = 0
    for (const s of trace) {
        if (s.grinding) { sawG = true; rode = Math.max(rode, s.crouch || 0); continue }
        if (s.air) { if (!sawG) entry = s.speed; continue }
        if (sawG && entry !== null && entry >= 4) out.push({ ratio: s.speed / entry, stomp: rode >= 0.4, entry })
        entry = null; sawG = false; rode = 0
    }
    return out
}
const mx = (a) => (a.length ? Math.max(...a) : NaN)

// 1 — attract: clean boot, channel asleep, and the demo's OWN rails pay live.
const attract = []
const atHue = []   // #slice 143 live spark-hue probes — taken WHILE grinding (pools decay in ~0.6 s)
const sparkProbe = () => page.evaluate(() => window.__grindTest.sparkProbe().sparks)
const aT0 = Date.now()
while (Date.now() - aT0 < 26000) { const s = await state(); if (s) { attract.push(s); if (s.grinding && atHue.length < 12) { const p = await sparkProbe(); if (p.n > 0) atHue.push(p) } } await page.waitForTimeout(25) }
r.check('boots clean into attract — live samples, channel asleep while the demo skates, no page errors',
    attract.length >= 8 && errors.length === 0 && Math.max(...attract.map((s) => s.crouch || 0)) <= 0.05,
    `${attract.length} attract samples, crouch max ${Math.max(...attract.map((s) => s.crouch || 0)).toFixed(2)}; errors: ${errors.slice(0, 2).join(' | ') || 'none'}`)
const aE = exits(attract).filter((p) => p.ratio >= 0.3)   // <0.3 = bail-killed run, not a skate
r.check('the rail charges on the real render — every attract grind exit came off SLOWER than it went in (all ratios ≤ 1.02: the page never shows a gift; the exact RAIL_TOLL/STOMP_KEEP values are proven in the grindcheck wall, which brackets them inside the sim where terrain-after-exit cannot pollute the sensor)',
    aE.length >= 1 && aE.every((p) => p.ratio <= 1.02),
    `${aE.length} attract exits, ratios ${aE.map((x) => x.ratio.toFixed(3)).join(' ')}`)
r.check('the attract never learns the key — across every airborne and grinding sample of the demo the crouch channel stayed at zero (play-only gate + the planner never presses ↓)',
    attract.every((s) => (s.crouch || 0) <= 0.05),
    `max ${Math.max(...attract.map((s) => s.crouch || 0)).toFixed(2)} over ${attract.length} samples`)

// 2 — play: closed-loop rail driver. Stage 7 m off a reachable rail, align,
// push past the floor, ollie into the span; ↓ is held ONLY on the descent of a
// stomped attempt (late-press domain: commit passed, ground left). Attempts
// alternate stomp/bare; odd attempts may also latch on the approach.
await page.keyboard.press('Space')
await page.waitForTimeout(700)
const wrapPi = (a) => ((a + Math.PI) % (2 * Math.PI) + 2 * Math.PI) % (2 * Math.PI) - Math.PI
const drive = []
const drHue = []   // #slice 143 — live hue probes on driven rails too
const poll = async () => { const s = await state(); if (s) drive.push({ ...s, wall: Date.now() }); return s }
let heldDown = false, heldPush = false, heldSteer = null
const setDown = async (v) => { if (v !== heldDown) { if (v) await page.keyboard.down('ArrowDown'); else await page.keyboard.up('ArrowDown'); heldDown = v } }
const setPush = async (v) => { if (v !== heldPush) { if (v) await page.keyboard.down('ShiftLeft'); else await page.keyboard.up('ShiftLeft'); heldPush = v } }
const setSteer = async (code) => { if (code !== heldSteer) { if (heldSteer) await page.keyboard.up(heldSteer); if (code) await page.keyboard.down(code); heldSteer = code } }

// calibrate steer sign on the ground
await setPush(true)
let RIGHT_ADDS = true
{
    const s0 = await poll(); await page.keyboard.down('ArrowRight'); await page.waitForTimeout(200)
    const s1 = await poll(); await page.keyboard.up('ArrowRight'); await setPush(false)
    RIGHT_ADDS = (s0 && s1) ? wrapPi(s1.heading - s0.heading) > 0 : true
}
const steerTo = async (targetH) => {
    const s = drive[drive.length - 1]
    if (!s) return
    const err = wrapPi(targetH - s.heading)
    if (err > 0.15) await setSteer(RIGHT_ADDS ? 'ArrowRight' : 'ArrowLeft')
    else if (err < -0.18) await setSteer(RIGHT_ADDS ? 'ArrowLeft' : 'ArrowRight')
    else await setSteer(null)
}
const targets = []
for (const rd of RAILS) {
    const L = Math.hypot(rd.bx - rd.ax, rd.bz - rd.az)
    if (L < 5 || rd.lip || rd.kind === 'coping') continue
    const hx = (rd.bx - rd.ax) / L, hz = (rd.bz - rd.az) / L
    const hDiff = railAt(rd, 0.5).y - parkHeight((rd.ax + rd.bx) / 2, (rd.az + rd.bz) / 2)
    if (hDiff < 0.1 || hDiff > 1.2) continue
    targets.push({ rd, L, h: Math.atan2(hz, hx), hx, hz })
}
const s0 = await poll()
targets.sort((A, B) => Math.min(Math.hypot(A.rd.ax - s0.x, A.rd.az - s0.z), Math.hypot(A.rd.bx - s0.x, A.rd.bz - s0.z))
    - Math.min(Math.hypot(B.rd.ax - s0.x, B.rd.az - s0.z), Math.hypot(B.rd.bx - s0.x, B.rd.bz - s0.z)))

let latches = 0, arms = 0, ollies = 0, attempt = 0, bareL = 0, stompL = 0
const tPlay = Date.now()
outer:
for (const dir of [1, -1]) {
    for (const T of targets.slice(0, 8)) {
        if (bareL >= 1 && stompL >= 1) break outer
        if (Date.now() - tPlay > 70000) break outer
        attempt++
        const stompThis = attempt % 2 === 1
        const ax = dir > 0 ? T.rd.ax : T.rd.bx, az = dir > 0 ? T.rd.az : T.rd.bz
        const bx = dir > 0 ? T.rd.bx : T.rd.ax, bz = dir > 0 ? T.rd.bz : T.rd.az
        const hx = (bx - ax) / T.L, hz = (bz - az) / T.L, h = Math.atan2(hz, hx)
        const stage = { x: ax - hx * 7, z: az - hz * 7 }
        const tEnd = Date.now() + 9000
        let ollieT = 0, armed = false
        while (Date.now() < tEnd && Date.now() - tPlay < 70000) {
            const s = await poll()
            if (!s || s.screen !== 'play') break
            if (s.grinding) { latches++; if (stompThis) { stompL++; await setDown(true) } else bareL++; if (drHue.length < 12) { const p = await sparkProbe(); if (p.n > 0) drHue.push(p) } continue }
            if (s.air) { if (stompThis && Date.now() - ollieT > 220) await setDown(true); await setPush(false); continue }
            await setDown(false); await setSteer(null)
            if (!armed) {
                const dStage = Math.hypot(s.x - stage.x, s.z - stage.z)
                if (dStage > 1.8) { await steerTo(Math.atan2(stage.z - s.z, stage.x - s.x)); if (s.speed < 6.2) await setPush(true) }
                else { armed = true; arms++ }
            } else {
                const prog = (s.x - ax) * hx + (s.z - az) * hz
                await steerTo(h)
                if (s.speed < 6.0) await setPush(true)
                else await setPush(false)
                if (Math.abs(wrapPi(h - s.heading)) < 0.3 && s.speed >= 5 && prog > -3.5 && prog < -0.5) {
                    ollieT = Date.now(); armed = false; ollies++
                    await setSteer(null)
                    await page.keyboard.down('Space'); await page.waitForTimeout(40); await page.keyboard.up('Space')
                    if (stompThis) await page.waitForTimeout(260)
                    if (stompThis) await setDown(true)
                }
            }
            await page.waitForTimeout(20)
        }
        await setSteer(null); await setPush(false); await setDown(false)
    }
}
await setSteer(null); await setPush(false); await setDown(false)

const dE = exits(drive)
const dStomp = dE.filter((p) => p.stomp).map((p) => p.ratio)
const dBare = dE.filter((p) => !p.stomp).map((p) => p.ratio)
const onRailCharge = Math.max(0, ...drive.filter((s) => s.grinding).map((s) => s.crouch || 0))
if (latches >= 1 && dStomp.length >= 1 && dBare.length >= 1) {
    r.check('the refusal is live — a stomped grind exit kept more than a bare one (toll RAIL_TOLL ' + RAIL_TOLL + ' vs keep ' + STOMP_KEEP + '), nothing beat its entry, and the rig wore the tuck on the rail (crouch channel ≥ 0.4 while grinding)',
        dE.every((p) => p.ratio <= 1.02) && mx(dStomp) >= mx(dBare) + 0.03 && onRailCharge >= 0.4,
        `bare n=${dBare.length} max ${mx(dBare).toFixed(3)}, stomped n=${dStomp.length} max ${mx(dStomp).toFixed(3)}, pose ${onRailCharge.toFixed(2)} over ${drive.filter((s) => s.grinding).length} grinding samples`)
} else {
    // honest advisory: the roam driver is a QA-grade actuator, not the law's
    // witness — the two-sided proof is grindcheck (driven sim, 5 mutants).
    r.check('play-drive advisory — the roam latched what it found; every observed exit still bled (ratio ≤ 1.02) and the channel stayed honest (charges only on stomped rails). Latches this seed: ' + latches + ' (stomped ' + stompL + ', bare ' + bareL + '; arms ' + arms + ', ollies ' + ollies + ') — full two-sided law: grindcheck slice-140 block',
        dE.every((p) => p.ratio <= 1.02) && drive.filter((s) => s.air).every((s) => (s.crouch || 0) <= 0.05),
        `${dE.length} play exits, air-channel max ${Math.max(0, ...drive.filter((s) => s.air).map((s) => s.crouch || 0)).toFixed(2)}, rail-channel max ${onRailCharge.toFixed(2)}`)
}

// 3 — the freshness byte on the wire (#slice 141): the driver presses ↓ on the
// descent (inside the compress window), so a stomped rail must show a refused
// share; the attract, which never touches ↓, must show zero everywhere.
const sqAttract = Math.max(0, ...attract.map((s) => s.grindSq || 0))
const sqDrive = Math.max(0, ...drive.filter((s) => s.grinding).map((s) => s.grindSq || 0))
r.check('the credit rides the wire — the attract never showed a refused share (grindSq 0 across every sample, planner-level honesty), and while driving, stomped rails charged it (max grindSq on the rail ' + sqDrive + (stompL >= 1 ? ' — must be > 0 after ' + stompL + ' stomped latch' + (stompL > 1 ? 'es' : '') : ' (no stomped latch this seed: advisory, grindcheck pins the curve)') + ')',
    sqAttract === 0 && (stompL >= 1 ? sqDrive > 0 : true),
    `attract max ${sqAttract}, drive-rail max ${sqDrive}, stomped latches ${stompL}`)

// 4 — the steel on the wire (#slice 142): the rail the rider is on names itself —
// grinding samples must present a real steel and off-rail samples must name
// nothing. Which steels the page actually grinds is reported honestly.
const STEELS = new Set(['coping', 'rail', 'deck'])
const atSteel = attract.filter((s) => s.grinding)
const drSteel = drive.filter((s) => s.grinding)
const steelBad = [...atSteel, ...drSteel].filter((s) => !STEELS.has(s.grindSteel)).length
const steelOff = [...attract, ...drive].filter((s) => !s.grinding && (s.grindSteel || '') !== '').length
r.check('the steel rides the wire — every grinding sample named a real steel (coping|rail|deck) and every off-rail sample named nothing (grindSteel is steelOf over the bitten rail: identity, and an empty lie is impossible)',
    steelBad === 0 && steelOff === 0 && atSteel.length + drSteel.length >= 1,
    `attract steels [${[...new Set(atSteel.map((s) => s.grindSteel))].sort().join(',')}] over ${atSteel.length} samples, drive steels [${[...new Set(drSteel.map((s) => s.grindSteel))].sort().join(',')}] over ${drSteel.length}, bad ${steelBad}, off-rail noise ${steelOff}`)

// 4b — the hue on the real render (#slice 143): while the page grinds, live
// spark particles must carry the steel's color. The probe reads the mean of the
// spark pool's vertex-color attribute (linear working space). Every rail the
// attract and the roam driver ride is standard pipe, so the honest live claim
// is the amber: decoded sRGB 0xffc850 → linear (1.000, 0.578, 0.080). White
// (coping's white-hot sits g/r≈0.95) and cold-blue (deck inverts b>r) are
// numerically excluded by the bands; coping/deck live hues wait on a
// coping-latching driver (the play-mode latch-hunt gap, reported honest).
const lin = (c) => { c /= 255; return c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4) }
const AMBER = [lin(0xff), lin(0xc8), lin(0x50)]
const hueAll = [...atHue, ...drHue]
const hueMean = hueAll.length ? hueAll.reduce((acc, p) => [acc[0] + p.r / hueAll.length, acc[1] + p.g / hueAll.length, acc[2] + p.b / hueAll.length], [0, 0, 0]) : null
const hueOk = hueMean !== null && Math.abs(hueMean[0] - AMBER[0]) <= 0.10 && Math.abs(hueMean[1] - AMBER[1]) <= 0.10 && Math.abs(hueMean[2] - AMBER[2]) <= 0.10
r.check('the sparks wear the steel — live spark-pool mean during grinds sits at the shipped amber decoded to linear (' + AMBER.map((v) => v.toFixed(3)).join(', ') + ') ±0.10/channel across ' + hueAll.length + ' grinding probes: the vertex-color channel renders on the real page, white-hot (g/r≈0.95) and cold grit (b>r) are numerically excluded; per-steel coping/deck live hues await the play-mode latch-hunt (grindcheck L1-L3 pin the table and the paint)',
    hueAll.length >= 1 && hueOk,
    `mean ${hueMean ? hueMean.map((v) => v.toFixed(3)).join(',') : 'none'} vs amber ${AMBER.map((v) => v.toFixed(3)).join(',')}, n=${hueAll.length} (attract ${atHue.length}, drive ${drHue.length})`)

// 5 — clean session end to end.
r.check('zero page errors across boot / attract / start / rail drive / release',
    errors.length === 0, errors.slice(0, 3).join(' | '))

r.exit(browser)
