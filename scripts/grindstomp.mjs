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
//       Slice 144 adds THE STEEL HUNT: two named approaches latch a polished
//       lip (pipe coping) and the concrete spot lip, and the spark probe — which
//       now signs every reading with its own steel, page-side — must show each
//       steel's table hue live, ordering rail < coping < deck in blueness.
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
// #slice 144 — the probe now SIGNS its reading with the steel (one page-side
// call reads hue + steel from the same sim object — no cross-call race).
const spProbe = () => page.evaluate(() => window.__grindTest.sparkProbe())
// #3941 slice 145 — the gold chip's live text (the RISK pill's home) + samples
// pairing the wire's percent with what the chip wears.
const chipTxt = () => page.evaluate(() => { const el = document.querySelector('[data-q="speed-chip"]'); return el ? el.textContent : '' })
const pills = []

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
const atHue = []   // #slice 143 live spark-hue probes — taken WHILE grinding (pools decay in ~0.6 s); #slice 144 each probe carries its steel name
const aT0 = Date.now()
while (Date.now() - aT0 < 26000) { const s = await state(); if (s) { attract.push(s); if (s.grinding && atHue.length < 12) { const p = await spProbe(); if (p.sparks.n > 0) atHue.push(p) } } await page.waitForTimeout(25) }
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
            if (s.grinding) { latches++; if (stompThis) { stompL++; await setDown(true) } else bareL++; if (drHue.length < 12) { const p = await spProbe(); if (p.sparks.n > 0) drHue.push(p) } if (s.grindRisk > 0 && pills.length < 8) pills.push({ risk: s.grindRisk, y: s.y, steel: s.grindSteel, chip: await chipTxt() }); continue }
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

// 2b — THE STEEL HUNT (#slice 144): the roam above rides standard pipe only —
// its filter skips lip rails and coping (right for the toll law, wrong for the
// hue law: on pipe alone the spark pool can only ever speak amber). The hunt
// closes the caveat with the two approaches the park geometry hands a driver
// for free:
//   COPING — pipe-near sits 0.06 m above the flat east plaza, so a rolling
//     ollie down the lane beside it enters the airborne catch window (feet
//     ≤ p.y+0.42, along ≥ 1.6) on every hop; a 28 m ride along the lip.
//   DECK — THE SPOT's bank converts speed into the 1.2 m deck; an ollie at
//     the deck's south-facing lip crosses z=-5.5 near the apex, inside the
//     lip's extra downward reach (0.42+0.30 ≥ 0.65) with along-speed on rail.
// Each latched grind holds, and the probe signs hue AND steel in one page-side
// read >0.6 s into the ride — after the pipe amber from earlier rails has died.
const hunt = []
const huHue = []
const pollH = async () => { const s = await state(); if (s) hunt.push({ ...s, wall: Date.now() }); return s }
const steerToH = async (targetH) => {
    const s = hunt[hunt.length - 1]
    if (!s) return
    const err = wrapPi(targetH - s.heading)
    if (err > 0.15) await setSteer(RIGHT_ADDS ? 'ArrowRight' : 'ArrowLeft')
    else if (err < -0.18) await setSteer(RIGHT_ADDS ? 'ArrowLeft' : 'ArrowRight')
    else await setSteer(null)
}
const huntProbe = async (holdMs) => {
    await page.waitForTimeout(holdMs)
    const p = await spProbe()
    if (p.sparks.n > 0 && p.steel !== '') huHue.push(p)
    return p
}
const PIPE144 = RAILS.find((rd) => rd.id === 'pipe-near')
// The south QP wall rises right behind the pipe's north opening (z>8), so the
// stage sits on flat plaza just inside the span's south end (z=5.5 — east of
// the pipe line u>1 stays flat) — the northbound run then latches on the first
// hop and rides ~24 m to the far tip, so signed probes land mid-ride.
const LANE144 = { x: PIPE144.ax + 0.4, z: 5.5 }     // 0.4 m off the coping line, flat plaza
// THE SPOT approach (the bank faces NORTH — the lip z=-5.5 looks south): wp1
// pre-turns the rider east across the plaza (turn radius v/ω ≈ 5 m at the hunt
// speed), wp2 sits at the bank foot off-center-west so the deck diagonal and
// the lip ollie cross z=-5.5 mid-rail, inside the span and the lip reach.
const WP1 = { x: 11.5, z: -18.0 }
const WP2 = { x: 15.5, z: -13.5 }
let huntCop = 0, huntDeck = 0
const tHunt = Date.now()

// Phase A — coping: along pipe-near's east lane with low hops at the rail
for (let tries = 0; tries < 3 && huntCop < 1 && Date.now() - tHunt < 60000; tries++) {
    let armed = false, lastOllie = 0
    const tEnd = Date.now() + 25000
    while (Date.now() < tEnd && Date.now() - tHunt < 60000) {
        const s = await pollH()
        if (!s || s.screen !== 'play') break
        if (s.grinding) {
            if (s.grindSteel === 'coping') { huntCop++; await setSteer(null); await setPush(false); await huntProbe(650); await huntProbe(400); break }
            await setSteer(null); await setPush(false)
            continue
        }
        if (!armed) {
            const d = Math.hypot(s.x - LANE144.x, s.z - LANE144.z)
            if (d > 1.8) { await steerToH(Math.atan2(LANE144.z - s.z, LANE144.x - s.x)); if (s.speed < 5.5) await setPush(true) }
            else { armed = true; await setPush(false) }
        } else {
            // steer at a moving point on the lane six metres ahead — keeps the
            // lateral offset converging instead of freezing in stage error
            await steerToH(Math.atan2(s.z - 6 - s.z, LANE144.x - s.x))
            if (s.speed < 4.8) await setPush(true); else await setPush(false)
            if (s.speed >= 4 && Date.now() - lastOllie > 340) {
                lastOllie = Date.now()
                await page.keyboard.down('Space'); await page.waitForTimeout(40); await page.keyboard.up('Space')
            }
        }
        if (armed && s.z < -21) armed = false   // swept past the span — re-stage inside the try
        await page.waitForTimeout(20)
    }
    await setSteer(null); await setPush(false); await setDown(false)
}

// Phase B — deck: wp-hunt to the bank foot, locked climb, deck diagonal, ollie
// at the lip so the apex crosses z=-5.5 inside the rail span and the lip reach.
for (let tries = 0; tries < 3 && huntDeck < 1 && Date.now() - tHunt < 150000; tries++) {
    let stage = 0, ollieWall = 0
    const tEnd = Date.now() + 40000
    while (Date.now() < tEnd && Date.now() - tHunt < 150000) {
        const s = await pollH()
        if (!s || s.screen !== 'play') break
        if (s.grinding) {
            if (s.grindSteel === 'deck') { huntDeck++; await setSteer(null); await setPush(false); await huntProbe(500); await huntProbe(300); break }
            await setSteer(null); await setPush(false)
            continue
        }
        if (stage === 0) {
            const d = Math.hypot(s.x - WP1.x, s.z - WP1.z)
            if (d > 1.6) { await steerToH(Math.atan2(WP1.z - s.z, WP1.x - s.x)); if (s.speed < 5.0) await setPush(true) }
            else stage = 1
        } else if (stage === 1) {
            const d = Math.hypot(s.x - WP2.x, s.z - WP2.z)
            if (d > 1.6 && s.y < 0.9) { await steerToH(Math.atan2(WP2.z - s.z, WP2.x - s.x)); if (s.speed < 5.0) await setPush(true) }
            else if (s.y < 1.0) { await steerToH(1.55); if (s.speed < 5.0) await setPush(true) }   // locked climb
            else stage = 2
        } else {
            await steerToH(0.8)                                                     // deck diagonal toward the lip
            if (s.speed < 4.5) await setPush(true); else await setPush(false)
            if (s.z > -7.6 && s.z < -6.1 && s.speed >= 3.4 && Date.now() - ollieWall > 700) {
                ollieWall = Date.now()
                await page.keyboard.down('Space'); await page.waitForTimeout(40); await page.keyboard.up('Space')
            }
        }
        // fell past the spot? run the hunt again
        if (stage >= 1 && s.y < 0.4 && (s.z > -3.0 || Math.abs(s.x - 18) > 8 || s.z < -22)) { stage = 0 }
        await page.waitForTimeout(20)
    }
    await setSteer(null); await setPush(false); await setDown(false)
}
await setSteer(null); await setPush(false); await setDown(false)

// honesty of the signature — off a rail the probe must name NOTHING: sample it
// while the rider rolls free after the hunt.
let offSigned = 0, offBad = 0
{
    const t0 = Date.now()
    while (Date.now() - t0 < 5000 && offSigned < 3) {
        const s = await pollH()
        if (s && !s.grinding) { const p = await spProbe(); offSigned++; if (p.steel !== '') offBad++ }
        await page.waitForTimeout(30)
    }
}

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

// 4b — the hue on the real render (#slice 143, #slice 144 re-anchored): while
// the page grinds, live spark particles must carry the steel's color. The probe
// reads the mean of the spark pool's ACTIVE-slot vertex-color attribute (linear
// working space) and SIGNS it with the steel in the same page-side call, so the
// amber claim below runs on the probes the wire says were standard pipe — the
// honest claim gets stricter, not looser: steel-named rail readings only.
// Decoded sRGB 0xffc850 → linear (1.000, 0.578, 0.080).
const lin = (c) => { c /= 255; return c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4) }
const AMBER = [lin(0xff), lin(0xc8), lin(0x50)]
const signed = [...atHue, ...drHue, ...huHue]
const hueAll = signed.filter((p) => p.steel === 'rail')
const hueMean = hueAll.length ? hueAll.reduce((acc, p) => [acc[0] + p.sparks.r / hueAll.length, acc[1] + p.sparks.g / hueAll.length, acc[2] + p.sparks.b / hueAll.length], [0, 0, 0]) : null
const hueOk = hueAll.length >= 1 && Math.abs(hueMean[0] - AMBER[0]) <= 0.10 && Math.abs(hueMean[1] - AMBER[1]) <= 0.10 && Math.abs(hueMean[2] - AMBER[2]) <= 0.10
r.check('the sparks wear the steel — live spark-pool mean during standard-pipe grinds sits at the shipped amber decoded to linear (' + AMBER.map((v) => v.toFixed(3)).join(', ') + ') ±0.10/channel across ' + hueAll.length + ' steel-named grinding probes: the vertex-color channel renders on the real page, and the reading is now restricted by its own signature to the rail steel (white-hot and cold-blue readings can no longer ride the amber band by accident — and cannot be hidden from 4d either)',
    hueOk,
    `mean ${hueMean ? hueMean.map((v) => v.toFixed(3)).join(',') : 'none'} vs amber ${AMBER.map((v) => v.toFixed(3)).join(',')}, n=${hueAll.length} (attract ${atHue.filter((p) => p.steel === 'rail').length}, drive ${drHue.filter((p) => p.steel === 'rail').length}, hunt ${huHue.filter((p) => p.steel === 'rail').length})`)

// 4c — the signature itself (#slice 144): hue and steel are read in ONE call
// off the same sim object, so the name cannot be paired across a latch race;
// and OFF a rail the signed probe must fall silent.
const nameBad = signed.filter((p) => !STEELS.has(p.steel)).length
r.check('the probe signs its steel — every one of the ' + signed.length + ' live readings names a real steel (' + [...new Set(signed.map((p) => p.steel))].sort().join(',') + '), and ' + offSigned + ' off-rail readings named NOTHING (steel is read page-side from the grind object through the same exported steelOf the physics spends at the bite — identity, in the same call as the hue it labels)',
    nameBad === 0 && signed.length >= 1 && offSigned >= 3 && offBad === 0,
    `names [${[...new Set(signed.map((p) => p.steel))].sort().join(',')}] bad ${nameBad}, off-rail empty ${offSigned - offBad}/${offSigned}`)

// 4d — EVERY STEEL DYES ITS OWN SPARKS, LIVE (#slice 144): the hunt latched a
// polished lip and the concrete lip; each steel's signed probes must sit at its
// own table hue decoded to linear, and the three live means must order strictly
// in blueness rail < coping < deck — pipe white-hot 0xfff2d2 → linear
// (1.000, 0.879, 0.677), concrete 0xaec0e0 → (0.403, 0.502, 0.737).
const EXP144 = { coping: [lin(0xff), lin(0xf2), lin(0xd2)], rail: AMBER, deck: [lin(0xae), lin(0xc0), lin(0xe0)] }
const meanOf = (arr) => arr.length ? arr.reduce((acc, p) => [acc[0] + p.sparks.r / arr.length, acc[1] + p.sparks.g / arr.length, acc[2] + p.sparks.b / arr.length], [0, 0, 0]) : null
const mCop = meanOf(signed.filter((p) => p.steel === 'coping'))
const mDeck = meanOf(signed.filter((p) => p.steel === 'deck'))
const mRail = meanOf(hueAll)
const near144 = (m, e) => !!m && Math.abs(m[0] - e[0]) <= 0.12 && Math.abs(m[1] - e[1]) <= 0.12 && Math.abs(m[2] - e[2]) <= 0.12
const brOf = (m) => m[2] / m[0]
r.check('every steel dyes its own sparks LIVE — the hunt rode the polished lip (copings ' + huntCop + ') and the concrete lip (decks ' + huntDeck + '): coping pool mean ' + (mCop ? mCop.map((v) => v.toFixed(3)).join(',') : 'MISSING') + ' ≈ white-hot ±0.12, deck mean ' + (mDeck ? mDeck.map((v) => v.toFixed(3)).join(',') : 'MISSING') + ' ≈ cold steel-blue ±0.12, and the blueness orders strictly rail < coping < deck (' + [mRail, mCop, mDeck].map((m) => (m ? brOf(m).toFixed(2) : '–')).join(' < ') + ') with the deck inverting b>r — the per-steel hue renders end to end on the real page, closing slice-143\'s pipe-only caveat',
    huntCop >= 1 && huntDeck >= 1 && near144(mCop, EXP144.coping) && near144(mDeck, EXP144.deck) && !!mRail && near144(mRail, EXP144.rail) && brOf(mRail) < brOf(mCop) && brOf(mCop) < brOf(mDeck) && mDeck[2] > mDeck[0],
    `coping n=${signed.filter((p) => p.steel === 'coping').length} mean ${mCop ? mCop.map((v) => v.toFixed(3)).join(',') : 'none'} vs ${EXP144.coping.map((v) => v.toFixed(3)).join(',')}; deck n=${signed.filter((p) => p.steel === 'deck').length} mean ${mDeck ? mDeck.map((v) => v.toFixed(3)).join(',') : 'none'} vs ${EXP144.deck.map((v) => v.toFixed(3)).join(',')}; latches coping ${huntCop}/deck ${huntDeck}`)

// 4e — the drop pays on the page too (#slice 145): every grinding sample's
// grindRisk must equal the floor arithmetic over the height IT REPORTS
// (wire-vs-wire read = commit, ±1 cm rounding), and the hunt's signed probes —
// which since this slice carry the live premium AND the gold chip's text from
// the SAME page-side call — must catch the concrete lip paying above base
// (ledge crown 1.85 m is over the 1.2 floor → risk ≥20) with the chip wearing
// the matching `RISK ×N.N` pill. Off-rail silence lives in grindcheck T4
// (stateOf can't distinguish a stall from off-steel — y there is the lip's own
// height, and the premium is owed).
const riskOfY145 = (y) => Math.round(Math.max(0, Math.min(1, (y - 1.2) / 3)) * 100)
const riskBad145 = [...atSteel, ...drSteel].filter((s) => Math.abs(s.grindRisk - riskOfY145(s.y)) > 1).length
const premiumProbes = signed.filter((p) => p.risk >= 20)
const pillProbes = premiumProbes.filter((p) => p.chip === `RISK \u00d7${(1 + p.risk / 100).toFixed(1)}`)
r.check('the drop pays live — every grinding sample\'s grindRisk equals round(clamp((y\u22121.2)/3)\u00b7100) over its OWN reported height (±1, the wire reports cm) (bad ' + riskBad145 + ' of ' + (atSteel.length + drSteel.length) + '), and the hunt caught the premium ATOMICALLY: ' + premiumProbes.length + ' signed probes rode steel above the floor (risk \u226520), ' + pillProbes.length + ' of them with the gold chip wearing the matching RISK pill — hue, steel, percent and HUD read in one page-side call, so the drop, the money and the chip cannot disagree by race',
    riskBad145 === 0 && premiumProbes.length >= 1 && pillProbes.length === premiumProbes.length,
    `grinding samples ${atSteel.length + drSteel.length} bad ${riskBad145}; premium probes ${premiumProbes.length}/${signed.length} [${premiumProbes.map((p) => `${p.steel}:${p.risk}:${p.chip}`).join('|')}], pills ${pillProbes.length}`)

// 5 — clean session end to end.
r.check('zero page errors across boot / attract / start / rail drive / release',
    errors.length === 0, errors.slice(0, 3).join(' | '))

r.exit(browser)
