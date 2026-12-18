// gcmomentum — #8520: the momentum instrument. Measures what Jon says is
// missing ("still not fast enough … even small hills you lose too much
// momentum"), on the shipped sim, pure Node — no browser, no pins touched.
// Four ledgers:
//   A  speed ledger — push-to-cap, push steady state, ceiling, coast decay,
//                     the climbable-slope dead zone, and what each bot line
//                     actually cruises at
//   B  stall census — the game's own driving brains on every plaza card:
//                     every climb that bleeds, its entry speed, the hill's Δh,
//                     and whether the line crested it or rolled back
//   C  crest ledger — every hill each park holds (terrain scan): the entry
//                     speed that crests it coasting (energy + 1-D sim), and
//                     the speed left at the top from cruise / push cap / MAXV
//   D  recovery     — from a failed climb: seconds and B-held seconds back to
//                     cruise (the dead-stop law's true cost)
// Run: node scripts/gcmomentum.mjs [--json]
// The numbers this prints are the "before" of #8520 — they go on the issue
// before the move, and the move re-runs them for the "after".

import { makeGame, step, stateOf, G, MAXV, PUSH_CAP, PUSH_GAIN, PUMP_GAIN, PUMP_TRANS_GAIN, PUMP_HILL_SLOPE, ROLL, CRUISE_MIN, HILL_KEEP, HILL_SLOPE } from '../src/games/GrindCity/sim.js'
import { groundHeightAt, groundGradAt, MESH_RANGE, PARK2, PARK3, BOUND, EAST_BOUND, QUARRY_BOUND } from '../src/games/GrindCity/park.js'
import { makeBot, botPad } from '../src/games/GrindCity/planner.js'

const JSON_OUT = process.argv.includes('--json')
const dt = 1 / 60
const out = (s) => { if (!JSON_OUT) console.log(s) }
const r2 = (n) => Math.round(n * 100) / 100

// ── helpers ────────────────────────────────────────────────────────────────
function newRun(stage = 0, seed = 7) {
    const s = makeGame(seed, 'run', stage)
    s.phase = 'play'
    return s
}
// the flattest spot in a park band (for the ledger tests)
function flatSpot(x0, x1) {
    let best = null
    for (let x = x0; x <= x1; x += 1.5) {
        for (let z = -40; z <= 40; z += 1.5) {
            const g = groundGradAt(x, z)
            const gm = Math.hypot(g.gx, g.gz)
            if (!best || gm < best.gm) best = { x, z, gm }
            if (gm < 0.01) return best
        }
    }
    return best
}
const hAt = (x, z) => groundHeightAt(x, z)

// ── A: speed ledger ────────────────────────────────────────────────────────
const A = {}
{
    const spot = flatSpot(-40, 40)
    // push from a standstill: hold B, pinned to the flat spot (the ledger
    // asks the push LAW, not a road trip — unpinned the rider leaves the flat
    // in ~5 s and the "steady" number reads slope terrain instead)
    const s = newRun(0)
    s.x = spot.x; s.z = spot.z; s.y = hAt(spot.x, spot.z); s.heading = 0; s.speed = 0
    let tCap = null, t = 0
    const trace = []
    while (t++ < 60 * 25) {
        s.x = spot.x; s.z = spot.z; s.y = hAt(spot.x, spot.z); s.heading = 0
        step(s, { b: true })
        trace.push(s.speed)
        if (tCap === null && s.speed >= PUSH_CAP - 0.05) tCap = t / 60
    }
    A.push = {
        spotGm: r2(spot.gm),
        secondsToPushCap: tCap === null ? null : r2(tCap),
        steadyState: r2(trace[trace.length - 1]),
        cap: PUSH_CAP,
    }
    // coast decay from cruise and from the push cap (pinned the same way)
    A.coast = {}
    for (const [key, v0] of [['from65', 6.5], ['from80', 8.0]]) {
        const s2 = newRun(0)
        s2.x = spot.x; s2.z = spot.z; s2.y = hAt(spot.x, spot.z); s2.heading = 0; s2.speed = v0
        let half = null, t2 = 0
        const tr = []
        while (t2++ < 60 * 90) {
            s2.x = spot.x; s2.z = spot.z; s2.y = hAt(spot.x, spot.z); s2.heading = 0
            step(s2, {})
            tr.push(s2.speed)
            if (half === null && s2.speed <= v0 / 2) half = t2 / 60
        }
        A.coast[key] = { secondsToHalf: half === null ? '>90' : r2(half), at10s: r2(tr[600]), at30s: r2(tr[1800]) }
    }
    // the climbable-slope dead zone — #8520's two-tier law: push (flat-gated,
    // gm < 0.18) vs pump (hill tier gm ≤ 0.30 at PUMP_GAIN, transition tier
    // above at PUMP_TRANS_GAIN). Inside the hill band slope gravity rides at
    // HILL_KEEP, so the resistance is G·HILL_KEEP·slope in both verbs' domains.
    A.deadZone = {
        pushMaxClimbableSlope: r2(PUSH_GAIN / (G * HILL_KEEP)),   // above this, push cannot hold a climb (relieved gravity)
        pushOutClimbsFlatGate: PUSH_GAIN > G * HILL_KEEP * 0.18,  // the flat gate's whole width, with relief
        pumpMinSlope: 0.18,
        pumpHillTier: `${PUMP_GAIN} vs relieved gravity ${r2(G * HILL_KEEP * PUMP_HILL_SLOPE)} at the tier edge — out-climbs across the tier`,
        pumpTransTier: `${PUMP_TRANS_GAIN} vs relieved gravity ${r2(G * HILL_KEEP * PUMP_HILL_SLOPE)}+ — open by design (the earned line)`,
    }
}
// what each bot line cruises at (stage 0, seed 7)
A.lines = {}
for (const v of [0, 3, 4, 5, 10]) {
    const s = newRun(0)
    const bot = makeBot(v)
    const speeds = []
    let t = 0
    let maxSpeed = 0
    while (!s.done && t++ < 120 * 60) {
        step(s, botPad(stateOf(s), bot))
        const st = stateOf(s)
        if (!st.air && !st.grinding && st.speed > 0) speeds.push(st.speed)
        maxSpeed = Math.max(maxSpeed, st.speed)
    }
    speeds.sort((a, b) => a - b)
    const mean = speeds.reduce((a, b) => a + b, 0) / speeds.length
    A.lines[`v${v}`] = { median: r2(speeds[Math.floor(speeds.length / 2)]), mean: r2(mean), max: r2(maxSpeed), won: s.won, ticks: t }
}

// ── B: stall census — bot lines on every plaza card ───────────────────────
// A climb-bleed event: grounded, heading uphill (slope > 0.08), speed falling.
// Outcome: crested (cleared the local high point with speed to spare) or
// stalled (bled under 0.6 m/s on the climb — the dead-stop law then turns the
// rider around and the climb is lost).
function censusLine(stage, v, seed = 7) {
    const s = newRun(stage, seed)
    const bot = makeBot(v)
    const trace = []
    let t = 0
    while (!s.done && t++ < 120 * 60) {
        const pad = botPad(stateOf(s), bot)
        step(s, pad)
        const st = stateOf(s)
        trace.push({ x: st.x, z: st.z, sp: st.speed, sl: st.slope, air: st.air, gr: st.grinding, ma: st.manual, hd: st.heading, done: st.done, b: !!pad.b })
    }
    const events = []
    let i = 0
    while (i < trace.length) {
        const p = trace[i]
        const grounded = !p.air && !p.gr && !p.ma && !p.done
        if (grounded && p.sl > 0.08 && i > 0 && p.sp < trace[i - 1].sp - 0.02) {
            // a bleed: find its start speed and watch the outcome
            let j = i
            const entrySpeed = trace[Math.max(0, i - 6)].sp
            const entry = { x: p.x, z: p.z, hd: p.hd }
            // probe the hill ahead along the entry heading
            let hAhead = hAt(p.x, p.z), hMax = hAt(p.x, p.z)
            for (let d = 0.5; d <= 30; d += 0.5) {
                const hh = hAt(p.x + Math.cos(p.hd) * d, p.z + Math.sin(p.hd) * d)
                hMax = Math.max(hMax, hh)
            }
            hAhead = hAt(p.x, p.z)
            const dHill = r2(hMax - hAhead)
            // run the event to its end: crest, stall, or leave the climb
            let peakSp = p.sp, stalled = false, crested = false, endJ = i
            while (j < trace.length && j < i + 60 * 8) {
                const q = trace[j]
                if (q.air || q.gr || q.ma || q.done) break
                peakSp = Math.max(peakSp, q.sp)
                if (q.sp < 0.6 && q.sl > 0.08) { stalled = true; endJ = j; break }
                if (q.sl < -0.05 && q.sp > 1.2) { crested = true; endJ = j; break }
                j++
            }
            if (!crested && !stalled) { crested = true } // left the climb without stopping
            // recovery: from the stall tick, how long until the LINE is back at
            // cruise (6.5) under its own bot driving — seconds + B-held ticks
            let recSeconds = null, recBTicks = 0
            if (stalled) {
                for (let k = endJ; k < trace.length; k++) {
                    if (trace[k].b) recBTicks++
                    if (trace[k].sp >= 6.5) { recSeconds = r2((k - endJ) / 60); break }
                }
            }
            events.push({ tick: i, entrySpeed: r2(entrySpeed), dHill, stalled, crested, peakSp: r2(peakSp), x: r2(entry.x), z: r2(entry.z), recSeconds, recBTicks })
            i = endJ + 30
        } else i++
    }
    return { stage, v, events, won: s.won, ticks: t }
}
const B = []
for (const stage of [0, 1, 2, 3, 4, 5]) {
    for (const v of [0, 3, 4, 5, 10]) B.push(censusLine(stage, v))
}
// districts: the squad's own recorder feeds open-loop pads there — the bot's
// plaza waypoints do not exist east; run v5 anyway as a district sample.
for (const stage of [6, 7, 8, 9]) B.push(censusLine(stage, 5))

// ── C: crest ledger — every hill each park holds ──────────────────────────
function scanPark(name, x0, x1) {
    const peaks = []
    const seen = []
    for (let x = x0; x <= x1; x += 2) {
        for (let z = -44; z <= 44; z += 2) {
            const h = hAt(x, z)
            let above = true
            for (const [dx, dz] of [[2, 0], [-2, 0], [0, 2], [0, -2], [2, 2], [-2, -2], [2, -2], [-2, 2]]) {
                if (hAt(x + dx, z + dz) > h + 0.01) { above = false; break }
            }
            if (!above) continue
            // a real hill: at least 0.6 m above its 7 m ring
            let ringMin = h
            for (let a = 0; a < 8; a++) {
                const rr = 7
                const rx = x + Math.cos(a * Math.PI / 4) * rr, rz = z + Math.sin(a * Math.PI / 4) * rr
                ringMin = Math.min(ringMin, hAt(rx, rz))
            }
            if (h - ringMin < 0.6) continue
            if (seen.some(([sx, sz]) => Math.hypot(sx - x, sz - z) < 6)) continue
            seen.push([x, z])
            peaks.push({ x, z, h: r2(h), dRing: r2(h - ringMin) })
        }
    }
    // per peak: the worst and best approach — 16 radial walks of 20 m
    const ledger = []
    for (const pk of peaks) {
        let worst = null, best = null
        for (let a = 0; a < 16; a++) {
            const ang = a * Math.PI / 8
            const cx = Math.cos(ang), cz = Math.sin(ang)
            const prof = []
            for (let d = 20; d >= 0; d -= 0.5) prof.push({ d: 20 - d, h: hAt(pk.x - cx * d, pk.z - cz * d) })
            const climb = pk.h - Math.min(...prof.map((p) => p.h))
            if (!worst || climb > worst.climb) worst = { climb, prof }
            if (!best || climb < best.climb) best = { climb, prof }
        }
        const vNeed = (dh) => Math.sqrt(2 * G * Math.max(0, dh))
        // #8520: the crest verdicts ride the sim's OWN law now — coastCrest
        // integrates the hill band's relieved slope gravity (HILL_KEEP inside
        // HILL_SLOPE, full G above), so these are the numbers a rider actually
        // faces. worstV/bestV keep the full-G energy law as the conservative
        // reference the before-move was measured against.
        ledger.push({
            x: pk.x, z: pk.z, dRing: pk.d,
            worstDh: r2(worst.climb), bestDh: r2(best.climb),
            worstV: r2(vNeed(worst.climb)), bestV: r2(vNeed(best.climb)),
            crestAt65: coastCrest(worst.prof, 6.5).crested, crestAtLine: coastCrest(worst.prof, 8.2).crested, crestAtPushCap: coastCrest(worst.prof, PUSH_CAP).crested,
            crestAtMaxV: coastCrest(worst.prof, MAXV).crested,
            worstProf: worst.prof,
        })
    }
    ledger.sort((p, q) => q.worstV - p.worstV)
    return { name, peaks: peaks.length, ledger }
}
const C = [
    scanPark('plaza', -46, 46),
    scanPark('east', MESH_RANGE + 2, EAST_BOUND - 2),
    scanPark('quarry', EAST_BOUND + 2, QUARRY_BOUND - 2),
]
// 1-D coast simulation: the energy law verified against the sim's own drag.
// profile = [{d, h}] from the approach foot to the peak; coasting rider, no B.
function coastCrest(prof, v0) {
    const H = (d) => {
        const i = Math.max(0, Math.min(prof.length - 2, Math.floor(d / 0.5)))
        const f = (d - prof[i].d) / 0.5
        return prof[i].h * (1 - f) + prof[i + 1].h * f
    }
    const peakD = prof[prof.length - 1].d
    let v = v0, d = 0, vTop = null
    for (let i = 0; i < 60 * 60; i++) {
        const e = 0.25
        const slope = (H(d + e) - H(d - e)) / (2 * e)
        // #8520: the sim's hill band — slope gravity rides at HILL_KEEP inside
        // HILL_SLOPE, full G above (the band is energy-conserving, both ways)
        const slopeK = Math.abs(slope) <= HILL_SLOPE ? HILL_KEEP : 1
        v -= G * slopeK * slope * dt
        v -= v * ROLL * dt
        if (v <= 0.05) return { crested: false, vTop }
        d += v * dt
        if (vTop === null && d >= peakD) vTop = v
        if (d >= peakD) return { crested: true, vTop: vTop ?? v }
    }
    return { crested: false, vTop }
}
// verify the problem band (v_need between 5 and 13) on the ledger's own worst
// profile — the sim's drag against the energy law
for (const park of C) {
    park.verified = []
    for (const pk of park.ledger) {
        if (pk.worstV < 5 || pk.worstV > 13) continue
        let lo = 1, hi = 13
        for (let k = 0; k < 14; k++) {
            const mid = (lo + hi) / 2
            if (coastCrest(pk.worstProf, mid).crested) hi = mid; else lo = mid
        }
        const at65 = coastCrest(pk.worstProf, 6.5)
        park.verified.push({
            x: pk.x, z: pk.z, worstDh: pk.worstDh,
            simMinCrestV: r2(hi), energyV: pk.worstV,
            crestAtCruise65: at65.crested, vLeftAtTopAt65: at65.crested ? r2(at65.vTop) : null,
        })
    }
    // the bands that matter: a "small hill" is a climb a rider expects to make
    // (≤ 3 m on the worst approach); walls and pit faces are not hills
    const small = park.ledger.filter((p) => p.worstDh <= 3.0)
    park.bands = {
        smallHills: small.length,
        smallStopCruise: small.filter((p) => !p.crestAt65).length,
        smallStopLine: small.filter((p) => !p.crestAtLine).length,
        smallStopPushCap: small.filter((p) => !p.crestAtPushCap).length,
        smallStopMaxV: small.filter((p) => !p.crestAtMaxV).length,
    }
}

// ── D: recovery from failed climbs — measured on the line ─────────────────
// The census already carries it: from each stall tick, how long the line took
// to get back to cruise (6.5) under its own bot driving, and how many B-held
// ticks (push/pump presses) that cost. A null = the run never got back.
const D = { samples: [] }
{
    const stalls = []
    for (const line of B) for (const e of line.events) if (e.stalled) stalls.push({ ...e, stage: line.stage, v: line.v })
    const rec = stalls.filter((s) => s.recSeconds !== null)
    const secs = rec.map((s) => s.recSeconds).sort((a, b) => a - b)
    const bt = rec.map((s) => s.recBTicks).sort((a, b) => a - b)
    D.summary = {
        stallsFound: stalls.length,
        recoveredInRun: rec.length,
        neverInRun: stalls.length - rec.length,
        medianSecondsToCruise: secs.length ? r2(secs[Math.floor(secs.length / 2)]) : null,
        maxSecondsToCruise: secs.length ? r2(secs[secs.length - 1]) : null,
        medianBTicks: bt.length ? bt[Math.floor(bt.length / 2)] : null,
        maxBTicks: bt.length ? bt[bt.length - 1] : null,
    }
    D.samples = stalls.slice(0, 8).map((s) => ({ stage: s.stage, lineV: s.v, x: s.x, z: s.z, entrySpeed: s.entrySpeed, dHill: s.dHill, recSeconds: s.recSeconds, recBTicks: s.recBTicks }))
}

// ── report ─────────────────────────────────────────────────────────────────
if (JSON_OUT) {
    console.log(JSON.stringify({ A, B: B.map(({ events, ...rest }) => ({ ...rest, stallCount: events.filter((e) => e.stalled).length, crestCount: events.filter((e) => e.crested).length })), C: C.map(({ ledger, ...rest }) => ({ ...rest, worst: ledger.slice(0, 8) })), D }, null, 1))
} else {
    out('── A: speed ledger ──')
    out(`push from standstill: ${A.push.secondsToPushCap ?? '>25'}s to cap ${PUSH_CAP}, steady ${A.push.steadyState} m/s (flat gm=${A.push.spotGm})`)
    out(`coast: from 6.5 → half in ${A.coast.from65.secondsToHalf}s (10s: ${A.coast.from65.at10s}, 30s: ${A.coast.from65.at30s}); from 8.0 → half in ${A.coast.from80.secondsToHalf}s (10s: ${A.coast.from80.at10s}, 30s: ${A.coast.from80.at30s})`)
    out(`dead zone (#8520 law): push climbs at most slope ${A.deadZone.pushMaxClimbableSlope} (relieved) — flat gate ${A.deadZone.pushOutClimbsFlatGate ? 'FULLY climbable' : 'NOT climbable'}; pump hill tier ${A.deadZone.pumpHillTier}; transition tier ${A.deadZone.pumpTransTier}`)
    out(`MAXV ${MAXV} · lines (stage 0):`)
    for (const [k, v] of Object.entries(A.lines)) out(`  ${k}: median ${v.median}, mean ${v.mean}, max ${v.max}, won=${v.won}, ${v.ticks} ticks`)
    out('── B: stall census (bot lines) ──')
    for (const line of B) {
        const st = line.events.filter((e) => e.stalled).length
        const cr = line.events.filter((e) => e.crested).length
        out(`  stage ${line.stage} v${line.v}: ${line.events.length} climbs, ${st} stalled, ${cr} crested, won=${line.won}`)
        for (const e of line.events.filter((e) => e.stalled).slice(0, 4)) out(`    STALL @(${e.x},${e.z}) entry ${e.entrySpeed} m/s, hill Δh ${e.dHill} m`)
    }
    out('── C: crest ledger (every hill per park) ──')
    for (const park of C) {
        const notAt65 = park.ledger.filter((p) => !p.crestAt65).length
        const notAtCap = park.ledger.filter((p) => !p.crestAtPushCap).length
        const notAtMax = park.ledger.filter((p) => !p.crestAtMaxV).length
        out(`  ${park.name}: ${park.peaks} hills — ${notAt65} stop a cruise-6.5 rider, ${notAtCap} stop the push cap ${PUSH_CAP}, ${notAtMax} stop MAXV ${MAXV}`)
        out(`    small hills (worst Δh ≤ 3 m): ${park.bands.smallHills} — ${park.bands.smallStopCruise} stop cruise-6.5, ${park.bands.smallStopLine} stop the line cruise 8.2, ${park.bands.smallStopPushCap} stop the push cap, ${park.bands.smallStopMaxV} stop MAXV`)
        for (const p of park.ledger.filter((q) => q.worstDh <= 3.0).slice(0, 6)) out(`    small peak @(${p.x},${p.z}) worst Δh ${p.worstDh} m → v ${p.worstV} m/s (best approach ${p.bestDh} m → ${p.bestV})`)
        for (const v of park.verified.slice(0, 6)) out(`    sim @(${v.x},${v.z}) Δh ${v.worstDh}: min crest v ${v.simMinCrestV} (energy ${v.energyV}) — cruise-6.5 crests: ${v.crestAtCruise65}, v at top ${v.vLeftAtTopAt65}`)
    }
    out('── D: recovery from failed climbs (on the line, bot-driven) ──')
    out(`  stalls: ${D.summary.stallsFound} — back to cruise in-run: ${D.summary.recoveredInRun}, never in-run: ${D.summary.neverInRun}`)
    out(`  median ${D.summary.medianSecondsToCruise ?? '—'}s (${D.summary.medianBTicks ?? '—'} B-ticks), max ${D.summary.maxSecondsToCruise ?? '—'}s (${D.summary.maxBTicks ?? '—'} B-ticks)`)
    for (const d of D.samples) out(`  stage ${d.stage} v${d.lineV} @(${d.x},${d.z}) entry ${d.entrySpeed} m/s Δh ${d.dHill}: ${d.recSeconds === null ? 'NEVER back to cruise in the run' : `${d.recSeconds}s / ${d.recBTicks} B-ticks`}`)
}