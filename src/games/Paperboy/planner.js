// PAPERBOY — the route solver. A grid DP over (tick, x-slot) through the SAME
// blocked-geometry the sim uses (sweepBlock / the crate / dog / cart rules
// below are derived from CFG and levels.js only), so what the planner proves
// dodgeable IS dodgeable. It exploits the one honest fact of a scripted world:
// at a FIXED pedal the whole world is a pure timeline — s = v·t, every cart,
// dog and crate at an exact x for every tick.
//
// The DP keeps the reachable set of x-slots per tick (bang-bang steering =
// ±3 grid steps), blocks the interval every hazard would punish at that tick,
// and CONSTRAINS the set at each house's chosen throw tick to the lean side
// — that is the difference between "reachable" and "deliverable". Solved
// scripts are replayed through the real step() by papercheck; a planner that
// lies about geometry cannot survive that witness.

import { CFG, G, XMAX, PEDAL, cartAt, sweepBlock, mowerX, drunkX, houseList, makeGame, step } from './sim.js'
import { STAGES, WEEK } from './levels.js'

const N = Math.round((2 * XMAX) / G) + 1     // 161 slots, -64..64 step 0.8
const SLOT0 = (N - 1) / 2                     // slot of x=0

// one tick of blocked intervals in the DP's paranoid frame (padded a hair past
// the sim's hitboxes so the DP never promises a slot the sim might take)
function blocksAt(stage, v, t, t0, pad) {
    const s = v * t
    const out = []
    for (const c of stage.crates) {
        if (Math.abs(c.s - s) < CFG.crateS + pad) {
            const w = (c.w ?? CFG.crateW) + 5 + pad
            out.push([c.x - w, c.x + w])
        }
    }
    for (const d of stage.dogs) {
        if (Math.abs(d.s0 - s) >= 10 + pad) continue
        if (!CFG.dogLunge) { out.push([d.side * 60 - 9 - pad, d.side * 60 + 9 + pad]); continue }
        const tL = Math.ceil((d.s0 - CFG.dogR) / v)          // s-driven, like the sim
        if (t < tL) continue
        const k = Math.min(t - tL, CFG.dogTicks)
        const xd = d.side * (60 - CFG.dogSpd * k)
        out.push([xd - 9 - pad, xd + 9 + pad])
    }
    // riders (#12827 gap 1): the sweep is faster than the lunge and ends OFF
    // the road — past the far kerb the kid is gone and the slot is free again
    for (const r of stage.riders ?? []) {
        if (Math.abs(r.s - s) >= 10 + pad) continue
        if (!CFG.riderRoll) { out.push([r.side * 60 - 9 - pad, r.side * 60 + 9 + pad]); continue }
        const tC = Math.ceil((r.s - CFG.riderLead) / v)      // s-driven, like the sim
        if (t < tC) continue
        const k = t - tC
        // The sim's g.s accumulates in floats, so its commit can land a tick
        // LATER than this closed form: 3180/1.2 is exactly 2650.0, but the
        // accumulated s at 2650 is 3179.999999999883, short of the trigger.
        // The commit can only be late, never early, so block the union of k
        // and k-1 — the DP never promises a slot the sim might take.
        for (const kk of [k, k - 1]) {
            if (kk < 0) continue
            if (CFG.riderSpd * kk > 120) continue            // |x| > 60: gone, off the road
            const xr = r.side * (60 - CFG.riderSpd * kk)
            out.push([xr - 9 - pad, xr + 9 + pad])
        }
    }
    // the rolling tire (#12827): the one hazard that moves ALONG the street
    // toward the boy. It commits at tireLead, enters tireAhead past the anchor
    // and rolls back at tireSpd — so unlike every other block here its s is
    // LIVE: the slot is only closed on the ticks where the tire's s and the
    // boy's s are within tireS of each other, and free again once it passes.
    for (const tire of stage.tires ?? []) {
        if (!CFG.tireRoll) continue                        // inert: never enters the world
        // The LEVEL field is the anchor (s); the runtime object's s0 is the
        // same anchor — the planner rides the raw list, like the riders above.
        const tC = Math.ceil((tire.s - CFG.tireLead) / v)    // s-driven, like the sim
        // Same float-late-commit law as the riders above: the sim's g.s
        // accumulates in floats, so the commit can land a tick LATER than this
        // closed form — never early. Block the union of both commit ticks.
        const k = t - tC
        for (const kk of [k, k - 1]) {
            if (kk < 0) continue
            const ts = tire.s + CFG.tireAhead - CFG.tireSpd * kk
            if (ts < tire.s - CFG.tireTail) continue          // rolled past its tail: gone
            if (Math.abs(ts - s) >= CFG.tireS + pad) continue
            out.push([tire.x - CFG.tireHit - pad, tire.x + CFG.tireHit + pad])
        }
    }
    // the oncoming car (#12827 family five): the same LIVE-s law as the tire —
    // it commits at autoLead, enters autoAhead past the anchor and drives back
    // at autoSpd. The DP closes the lane only on the ticks where the car's s
    // and the boy's s are within autoS of each other, and frees again once it
    // passes (dodge-only: the car never turns toward the kerb).
    for (const car of stage.cars ?? []) {
        if (!CFG.autoDrive) continue                          // inert: never enters the world
        const cC = Math.ceil((car.s - CFG.autoLead) / v)      // s-driven, like the sim
        // Same float-late-commit law as the tire above: the sim's g.s
        // accumulates in floats, so the commit can land a tick LATER — block
        // the union of both commit ticks.
        const k = t - cC
        for (const kk of [k, k - 1]) {
            if (kk < 0) continue
            const cs = car.s + CFG.autoAhead - CFG.autoSpd * kk
            if (cs < car.s - CFG.autoTail) continue           // driven past its tail: gone
            if (Math.abs(cs - s) >= CFG.autoS + pad) continue
            out.push([car.x - CFG.autoHit - pad, car.x + CFG.autoHit + pad])
        }
    }
    // the drunkard (#12827 family six): the same s-trigger law as the tire and
    // the car — he commits drunkLead BEFORE the anchor, and from then on he
    // stagger-walks across the street on his own clock (walk drunkWalk ticks
    // at drunkSpd, stop drunkPause, repeat) until the far kerb takes him. The
    // DP closes the lane only on the ticks where his s and the boy's s are
    // within drunkS of each other, at his stagger x — the SAME closed form
    // drunkX gives the sim (the commit tick itself being walk slot 1), so the
    // form and the tick loop cannot disagree and the proven run routes around
    // the stagger.
    for (const d of stage.drunks ?? []) {
        if (!CFG.drunkWander) continue                          // inert: never commits
        const dC = Math.ceil((d.s - CFG.drunkLead) / v)
        // Same float-late-commit law as the tire above: the sim's g.s
        // accumulates in floats, so the commit can land a tick LATER — block
        // the union of both commit ticks, never early.
        const k = t - dC
        for (const kk of [k, k - 1]) {
            if (kk < 0) continue
            const xd = drunkX(d, kk + 1)                       // slot 1 = the commit tick
            if (Math.abs(xd) >= 60) continue                   // past the far kerb: gone
            if (Math.abs(d.s - s) >= CFG.drunkS + pad) continue
            out.push([xd - CFG.drunkHit - pad, xd + CFG.drunkHit + pad])
        }
    }
    // the lawn mower (#12827 family four): the hazard with NO trigger — its x
    // at the DP's absolute tick (t0 + t) is mowerX's closed form, the same one
    // the sim reads, so there is no commit and no union: while the boy's s is
    // within mowerS of the anchor, the machine's band position IS the block —
    // pure timeline, exactly what step() will make him feel.
    for (const m of stage.mowers ?? []) {
        if (!CFG.mowerMow) continue
        if (Math.abs(m.s - s) >= CFG.mowerS + pad) continue
        const mx = mowerX(m, t0 + t)
        out.push([mx - CFG.mowerHit - pad, mx + CFG.mowerHit + pad])
    }
    for (const c of stage.crossings) {
        // launches anchored to ph on the absolute tick grid (like the sim):
        // first launch at or after local time 0
        const tl = ((c.ph - t0) % c.P + c.P) % c.P
        for (let L = tl; L <= t; L += c.P) {
            const xc = cartAt(c, t, L)                        // local time is launch-invariant
            if (Math.abs(xc) > 84) continue
            if (Math.abs(c.s - s) < CFG.carBand + pad) {
                const [lo, hi] = CFG.carSweep
                    ? sweepBlock(xc, c.from)
                    : [xc - CFG.carW - 4, xc + CFG.carW + 4]
                out.push([lo - pad, hi + pad])
            }
        }
    }
    return out
}

// fixed pedal v, stage solved in LOCAL ticks (t0 = absolute tick the stage
// starts at, so cross-cart phase matches the chained game exactly)
export function solveStage(si, { v = PEDAL[1], t0 = 0, wwin = CFG.wwin } = {}) {
    const D = Math.max(1, Math.round(CFG.steer / G))   // slots per tick — CFG so mutants bite
    const stage = STAGES[si]
    const houses = houseList(stage)
    // #12798: the day's timeline is the SIM's timeline — accumulated additions
    // of PEDAL[v] from s=0 — not len/v. At an exact multiple (RADISH's 5600 at
    // MASH's 2.8: 5600/2.8 = 2000.0000000000002) float division ceil()s one
    // tick past the accumulated truth, and a one-tick t0 error slides the cart
    // phase off the chained game. The week's repeated days exposed it; MID
    // (v=2.0, exact in binary) never could. Count the day the way the sim
    // counts it and t0 lands on the real boundary, every day, every pedal.
    let acc = 0, tEnd = 0
    while (acc < stage.len) { acc += v; tEnd++ }

    // candidate throw ticks per house, centre-first (bumped on retry)
    const cand = houses.map((h) => {
        const lo = Math.max(1, Math.ceil((h.s - wwin) / v))
        const hi = Math.min(tEnd - 1, Math.floor((h.s + wwin) / v))
        const list = []
        for (let t = lo; t <= hi; t++) list.push(t)
        list.sort((a, b) => Math.abs(a - (lo + hi) / 2) - Math.abs(b - (lo + hi) / 2))
        return list
    })
    const pick = houses.map(() => 0)

    const reach = new Uint8Array(N)
    const next = new Uint8Array(N)
    const mask = new Uint8Array(N)
    const path = new Uint8Array((tEnd + 1) * N)

    for (let attempt = 0; attempt < 60; attempt++) {
        const throwAt = new Int32Array(houses.length).fill(-1)
        const thrown = new Set()
        reach.fill(0)
        reach[SLOT0] = 1
        let failHouse = -1

        for (let t = 1; t <= tEnd; t++) {
            mask.fill(0)
            for (const [lo, hi] of blocksAt(stage, v, t, t0, 0.35)) {
                const ja = Math.max(0, Math.ceil((lo + XMAX) / G))
                const jb = Math.min(N - 1, Math.floor((hi + XMAX) / G))
                for (let j = ja; j <= jb; j++) mask[j] = 1
            }
            next.fill(0)
            for (let j = 0; j < N; j++) {
                if (mask[j]) continue
                let p = -1
                if (j - D >= 0 && reach[j - D]) p = j - D
                else if (reach[j]) p = j
                else if (j + D < N && reach[j + D]) p = j + D
                if (p >= 0) { next[j] = 1; path[t * N + j] = p }
            }
            // house constraint at this tick?
            for (let hi = 0; hi < houses.length; hi++) {
                if (thrown.has(hi)) continue
                const cs = cand[hi]
                if (!cs.length || t !== cs[pick[hi]]) continue
                // THE ONE-TRUE EDGE: j 72 is x=-6.0, j 88 is x=+6.0, and the
                // sim's lean gate (x > -6 refuses left, x < +6 refuses right)
                // keeps EXACTLY those slots. Braces here are not cosmetics:
                // an `if (...) for (...) if (...) x++` / `else` chain dangles
                // the else onto the wrong if and the count silently lies.
                let cnt = 0
                const jA = houses[hi].side < 0 ? 0 : 88
                const jB = houses[hi].side < 0 ? 72 : N - 1
                for (let j = jA; j <= jB; j++) { if (next[j]) cnt++ }
                if (cnt === 0) continue                        // try another tick next attempt
                thrown.add(hi)
                throwAt[hi] = t
                if (houses[hi].side < 0) { for (let j = 73; j < N; j++) next[j] = 0 }
                else { for (let j = 0; j <= 87; j++) next[j] = 0 }
            }
            const any = next.some((r) => r)
            if (!any) {
                failHouse = hiLeft(thrown, throwAt)
                break
            }
            reach.set(next)
        }
        if (thrown.size === houses.length) {
            return extract(stage, houses, throwAt, path, reach, v, tEnd, t0)
        }
        failHouse = failHouse >= 0 ? failHouse : hiLeft(thrown, throwAt)
        if (failHouse < 0) return { ok: false, why: 'no reachable route' }
        // bump the earliest missing house's candidate tick and retry
        let bumped = false
        for (let hi = 0; hi < houses.length; hi++) {
            if (thrown.has(hi)) continue
            if (pick[hi] + 1 < cand[hi].length) { pick[hi]++; bumped = true }
            break
        }
        if (!bumped) {
            // widen: bump the LAST thrown house one slot outward (its tick may
            // have cornered the route)
            for (let hi = houses.length - 1; hi >= 0; hi--) {
                if (thrown.has(hi) && pick[hi] + 1 < cand[hi].length) { pick[hi]++; bumped = true; break }
            }
        }
        if (!bumped) return { ok: false, why: `window starved at house ${failHouse} (s=${houses[failHouse]?.s})` }
    }
    const starve = houses.findIndex((h, i) => throwMissing(pick, cand, i))
    return { ok: false, why: `retries exhausted (house ${starve} s=${houses[starve]?.s} pick=${pick[starve]}/${cand[starve]?.length})` }
}
const throwMissing = (pick, cand, i) => pick[i] >= cand[i].length

function hiLeft(thrown, throwAt) {
    for (let i = 0; i < throwAt.length; i++) if (throwAt[i] < 0 && !thrown.has(i)) return i
    for (let i = 0; i < throwAt.length; i++) if (!thrown.has(i)) return i
    return -1
}

function extract(stage, houses, throwAt, path, reach, v, tEnd, t0) {
    let j = -1
    for (let k = 0; k < N && j < 0; k++) {
        if (SLOT0 + k < N && reach[SLOT0 + k]) j = SLOT0 + k
        else if (SLOT0 - k >= 0 && reach[SLOT0 - k]) j = SLOT0 - k
    }
    if (j < 0) return { ok: false, why: 'end state unreachable' }
    const px = new Int16Array(tEnd + 1)
    let cur = j
    for (let t = tEnd; t >= 1; t--) { px[t] = cur; cur = path[t * N + cur] }
    px[0] = cur
    const script = []
    const throws = new Map()
    houses.forEach((h, i) => throws.set(throwAt[i], h.side))
    for (let t = 1; t <= tEnd; t++) {
        const dx = px[t] - px[t - 1]
        const steer = dx > 0 ? 1 : dx < 0 ? -1 : 0
        const inp = { steer, pedal: v === PEDAL[2] ? 2 : v === PEDAL[0] ? 0 : 1 }
        if (throws.has(t)) inp.throw = throws.get(t)
        script.push(inp)
    }
    return { ok: true, script, tEnd, t0, throws: houses.length }
}

// Replay a solved script through the REAL sim. The DP may model geometry;
// step() is the law. Returns receipts; papercheck refuses to believe a solve
// the DP does not honour (zero crashes, every door, every paper accounted).
// `g` lets a caller thread the chained game (stage 1 continuing from stage 0)
// through; otherwise a fresh game on this stage is made.
export function replay(si, solved, { wwin = CFG.wwin, g = null, expectDelivered } = {}) {
    const stage = STAGES[si]
    const own = !g
    if (own) g = makeGame(si)
    const saveW = CFG.wwin
    CFG.wwin = wwin
    let crashes = 0
    const d0 = g.delivered
    for (let t = 0; t < solved.script.length && !g.end; t++) {
        step(g, solved.script[t])
        for (const e of g.events) if (e.type === 'crash') crashes++
        g.events.length = 0
    }
    CFG.wwin = saveW
    const delivered = g.delivered - d0
    // #12718: a delivery is a WANT-house paper. The solver throws at every
    // door, so the non-want throws land as breakage — the receipt counts the
    // deliveries the route exists for, and papercheck pins the smash side too.
    const want = expectDelivered ?? stage.wantCount
    return {
        ok: delivered >= want && crashes === 0,
        delivered, crashes, papersLeft: g.papers, missed: g.missed,
        leaned: g.leaned, score: g.score, end: g.end, si: g.si, s: g.s,
    }
}

// Solve the WHOLE WEEK (seven chained days, the streets cycling day % 3 —
// #12798) at one pedal, and prove it by replaying the stitched script through
// one continuous makeGame(0). This is the attract demo's witness AND
// papercheck's proven run. Receipts are keyed by DAY — si cycles across the
// week (MAPLE rides three of its days), the day never repeats.
export function solveGame({ v = PEDAL[1], wwin = CFG.wwin } = {}) {
    const scripts = []
    let t0 = 0
    const days = Math.min(CFG.weekDays, WEEK.length)
    for (let d = 0; d < days; d++) {
        const si = WEEK[d]
        const s = solveStage(si, { v, t0, wwin })
        if (!s.ok) return { ok: false, why: `day ${d} ${STAGES[si].name}: ${s.why}` }
        scripts.push({ si, day: d, t0, script: s.script, tEnd: s.tEnd })
        t0 += s.tEnd
    }
    // one continuous run to the win — THE witness. (Per-day receipts come
    // from snapshots of this run: a day script solved with a t0 phase can
    // only be replayed inside the chained game, never in a fresh tick-0 one.)
    const g = makeGame(0)
    const saveW = CFG.wwin
    CFG.wwin = wwin
    const flat = []
    for (const part of scripts) for (const inp of part.script) flat.push(inp)
    let t = 0, crashes = 0
    const receipts = scripts.map((part) => ({ si: part.si, day: part.day, delivered: 0, crashes: 0, tStart: 0, tEnd: 0 }))
    let lastDay = 0, seen = 0, tPrev = 0
    while (!g.end && t < flat.length + 400) {
        step(g, flat[t] || {})
        for (const e of g.events) if (e.type === 'crash') crashes++
        g.events.length = 0
        if (g.day !== lastDay) {
            receipts[lastDay] = { si: WEEK[lastDay], day: lastDay, delivered: g.delivered - seen, crashes: 0, tStart: tPrev, tEnd: t }
            seen = g.delivered; tPrev = t; lastDay = g.day
        }
        t++
    }
    receipts[lastDay] = { si: WEEK[lastDay], day: lastDay, delivered: g.delivered - seen, crashes: 0, tStart: tPrev, tEnd: t }
    CFG.wwin = saveW
    const total = scripts.reduce((n, p) => n + STAGES[p.si].houseCount, 0)
    const wantTotal = scripts.reduce((n, p) => n + STAGES[p.si].wantCount, 0)
    const ok = g.end === 'win' && g.delivered === wantTotal && crashes === 0
    return { ok, g, script: flat, crashes, delivered: g.delivered, total, wantTotal, broken: g.broken, breakage: g.breakage, score: g.score, receipts }
}
