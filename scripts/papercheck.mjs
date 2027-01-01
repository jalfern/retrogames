// PAPERBOY — the Node gate. No browser, no dev server: this file is the
// reason the attract demo is a PROVEN route and not theatre.
//
//   npm run papercheck             # audit + proven run + slack rule
//   npm run papercheck -- --mutate # re-break the load-bearing rules; every
//                                  # mutant MUST turn something red
//
// Sections: no-random · route audit (a window the geometry would steal is a
// build failure) · engine pins (the door window edge, the lean gate, the cart
// sweep, the dog lunge, the crash ledger, the F-throw, stage clear) · the
// breakage layer (#12718: non-want doors are targets — smash, pay, never
// rebuild the streak) · the route's paper resupply (#12763: bundles on the
// walk reset the stack to full, witnessed through papers) · the proven run (all three stages, at MID) · THE SLACK
// RULE (every stage re-solved at FULL THROTTLE and at a CRAWL with the door
// windows 2px tighter per side AND with zero spare papers) · the coach pins
// (#10841: door 1's window is unchanged with the coach on, and the miss event
// names an honest cause) · determinism · the street choice (#12774: Easy
// Street ×1, Middle Road ×2, Hard Way ×3 — one pay() rule, witnessed at every
// money site) · the mutations.

import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { dirname, join } from 'node:path'
import { CFG, XMAX, PEDAL, PAPERSPD, makeGame, makeCourse, step, stateHash, cartAt, sweepBlock, mowerX, drunkX, houseList } from '../src/games/Paperboy/sim.js'
import { STAGES, COURSE, STREETS, DAYS, WEEK } from '../src/games/Paperboy/levels.js'
import { makeCoursePolicy, COURSE_PLAN } from '../src/games/Paperboy/witness.js'
import { solveGame, solveStage } from '../src/games/Paperboy/planner.js'
import { routeMapFor } from '../src/games/Paperboy/routeMap.js'

const HERE = dirname(fileURLToPath(import.meta.url))
const MUT = process.argv.includes('--mutate')

let pass = 0
const fails = []
const ok = (c, m) => { if (c) pass++; else fails.push(m) }
const section = (s) => console.log(`\x1b[1m${s}\x1b[0m`)

const run = (g, input, n = 1) => {
    const ev = []
    for (let i = 0; i < n && !g.end; i++) {
        step(g, input)
        for (const e of g.events) ev.push(e)
        g.events.length = 0
    }
    return ev
}
const drive = (g, sTick, input) => {
    while (g.s < sTick && !g.end) run(g, input)
}


// ---------------------------------------------------------------- math is banned ----
section('MATH.RANDOM IS A SIM CRIME')
for (const f of ['sim.js', 'levels.js', 'planner.js', 'routeMap.js']) {
    const raw = readFileSync(join(HERE, '../src/games/Paperboy', f), 'utf8')
    const src = raw.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/.*$/gm, '')
    ok(!/Math\s*\.\s*random/.test(src), `${f} contains Math.random — nothing here may be luck`)
}
const realRandom = Math.random
Math.random = () => { throw new Error('Math.random called during sim/planner') }
let froze = false
try {
    const g = makeGame(0)
    for (let i = 0; i < 400 && !g.end; i++) step(g, { steer: 0, pedal: 1 })
    froze = true
} catch (e) {
    fails.push(`frozen Math.random was hit: ${e.message}`)
}
Math.random = realRandom
ok(froze, 'a 400-tick ride and the whole route audit run with Math.random THROWN at the call site')

// --------------------------------------------------------- readability overlay ----
section('READABILITY OVERLAY (#4238 art pass)')
{
    // The fixed JALFERN.COM footer watermark + label (App.jsx Layout) centres
    // at the bottom of the viewport and paints OVER the road's bottom band —
    // attract and play, every viewport. PAPERBOY owns its canvas bottom band
    // (the lane where the player rides), so the entry opts the footer off —
    // the same opt-out Bards' Tale / Frogger / MYST use (bardscheck idiom).
    const reg = readFileSync(join(HERE, '..', 'src', 'config', 'games.js'), 'utf8').replace(/\/\/.*$/gm, '')
    const at = reg.indexOf("path: '/paperboy'")
    ok(at >= 0, 'paperboy missing from the registry')
    const nextPath = reg.indexOf("path: '", at + 1)
    const block = reg.slice(at, nextPath < 0 ? undefined : nextPath)
    ok(/footer:\s*'none'/.test(block), "paperboy footer over the road's bottom band: entry must set footer: 'none' (drops the JALFERN.COM watermark + label off the playfield)")
}

// ---------------------------------------------------------------- route audit ----
section('ROUTE AUDIT')
{
    for (let i = 0; i < STAGES.length; i++) {
        const st = STAGES[i]
        const hs = houseList(st)
        ok(hs.length >= 15 && hs.length <= 30, `stage ${i}: ${hs.length} houses (want 15..30 — a route of ${hs.length} is not a paper route)`)
        ok(st.len / PEDAL[1] >= 2200 && st.len / PEDAL[1] <= 5200, `stage ${i}: a ${Math.round(st.len / PEDAL[1] / 60)} s route (want 37..87 s)`)
        // houses: strictly ahead, spaced beyond two windows
        let prev = -1e9, prevSide = 0
        for (const h of hs) {
            ok(h.s > prev + 2 * CFG.wwin + 40 || h.side !== prevSide, `stage ${i}: house s=${h.s} too close to the previous same-side door (window collision)`)
            ok(h.s >= st.houseBase && h.s <= st.len - 320, `stage ${i}: house s=${h.s} has no run-out before the route end`)
            prev = h.s; prevSide = h.side
        }
        // crates: never seal the road — a >=20px lane must stay open on some side
        for (const c of st.crates) {
            const lo = c.x - (c.w ?? CFG.crateW) - 5, hi = c.x + (c.w ?? CFG.crateW) + 5
            ok(lo > -XMAX && hi < XMAX, `stage ${i}: crate at x=${c.x} touches a kerb — the road is sealed`)
            ok(Math.max(lo + XMAX, XMAX - hi) >= 20, `stage ${i}: crate at x=${c.x} leaves less than a 20px lane`)
            const near = hs.find((h) => Math.abs(h.s - c.s) <= CFG.wwin + 2)
            if (near) {
                const doorOk = near.side < 0 ? lo > -6 : hi < 6
                ok(doorOk, `stage ${i}: crate at s=${c.s} sits inside the door window of house s=${near.s} (that paper is unthrowable)`)
            }
        }
        // riders (#12827 gap 1): the skateboarder parks on a clean stretch —
        // far enough from doors, crates and the other hazard families that its
        // roll has room to cross, and no door window of its OWN side inside the
        // trigger (the boy answers the roll, not the paper)
        for (const r of st.riders ?? []) {
            ok(r.s >= 400 && r.s <= st.len - 200, `stage ${i}: rider at s=${r.s} has no run-out on the street`)
            ok(r.side === -1 || r.side === 1, `stage ${i}: rider at s=${r.s} has side=${r.side} — the kerb is -1 or +1`)
            for (const h of hs) {
                ok(Math.abs(h.s - r.s) >= 60, `stage ${i}: rider at s=${r.s} is ${Math.abs(h.s - r.s)}px from house s=${h.s} (need >= 60)`)
                ok(!(Math.abs(h.s - r.s) <= CFG.wwin && h.side === r.side), `stage ${i}: rider at s=${r.s} waits inside the door window of house s=${h.s} on its own side`)
            }
            for (const c of st.crates) {
                ok(Math.abs(c.s - r.s) >= 60, `stage ${i}: rider at s=${r.s} is ${Math.abs(c.s - r.s)}px from crate s=${c.s} (need >= 60)`)
            }
            for (const d of st.dogs) {
                ok(Math.abs(d.s0 - r.s) >= 80, `stage ${i}: rider at s=${r.s} is ${Math.abs(d.s0 - r.s)}px from dog s=${d.s0} (need >= 80)`)
            }
            for (const c of st.crossings) {
                ok(Math.abs(c.s - r.s) >= 80, `stage ${i}: rider at s=${r.s} is ${Math.abs(c.s - r.s)}px from crossing s=${c.s} (need >= 80)`)
            }
            for (const b of st.bundles) {
                ok(Math.abs(b.s - r.s) >= 80, `stage ${i}: rider at s=${r.s} is ${Math.abs(b.s - r.s)}px from bundle s=${b.s} (need >= 80)`)
            }
            for (const o of st.riders) {
                if (o !== r) ok(Math.abs(o.s - r.s) >= 100, `stage ${i}: riders at s=${r.s} and s=${o.s} share the street too closely (need >= 100)`)
            }
        }
        // tires (#12827): the tire's anchor sits on a clean stretch — its roll
        // runs tireAhead up the street and tireTail back down it, the lane is
        // fully on the road, and the family-spacing laws match the rider's
        for (const t of st.tires ?? []) {
            ok(t.s >= 400 + CFG.tireLead && t.s <= st.len - 200, `stage ${i}: tire at s=${t.s} has no run-out on the street`)
            ok(Math.abs(t.x) + CFG.tireHit < XMAX, `stage ${i}: tire lane x=${t.x} is not fully on the road`)
            for (const h of hs) {
                ok(Math.abs(h.s - t.s) >= 60, `stage ${i}: tire at s=${t.s} is ${Math.abs(h.s - t.s)}px from house s=${h.s} (need >= 60)`)
            }
            for (const c of st.crates) {
                ok(Math.abs(c.s - t.s) >= 60, `stage ${i}: tire at s=${t.s} is ${Math.abs(c.s - t.s)}px from crate s=${c.s} (need >= 60)`)
            }
            for (const d of st.dogs) {
                ok(Math.abs(d.s0 - t.s) >= 80, `stage ${i}: tire at s=${t.s} is ${Math.abs(d.s0 - t.s)}px from dog s=${d.s0} (need >= 80)`)
            }
            for (const c of st.crossings) {
                ok(Math.abs(c.s - t.s) >= 80, `stage ${i}: tire at s=${t.s} is ${Math.abs(c.s - t.s)}px from crossing s=${c.s} (need >= 80)`)
            }
            for (const b of st.bundles) {
                ok(Math.abs(b.s - t.s) >= 80, `stage ${i}: tire at s=${t.s} is ${Math.abs(b.s - t.s)}px from bundle s=${b.s} (need >= 80)`)
            }
            for (const r of st.riders ?? []) {
                ok(Math.abs(r.s - t.s) >= 80, `stage ${i}: tire at s=${t.s} is ${Math.abs(r.s - t.s)}px from rider s=${r.s} (need >= 80)`)
            }
            for (const o of st.tires) {
                if (o !== t) ok(Math.abs(o.s - t.s) >= 100, `stage ${i}: tires at s=${t.s} and s=${o.s} share the street too closely (need >= 100)`)
            }
        }
        // mowers (#12827 family four): the band is fully on the road (its ends
        // inside the kerbs — the machine's hitbox reaches mowerHit past them),
        // the anchor sits on a clean stretch, and the family-spacing laws
        // match the tire's
        for (const m of st.mowers ?? []) {
            ok(m.s >= 400 && m.s <= st.len - 200, `stage ${i}: mower anchor at s=${m.s} has no run-out on the street`)
            ok(m.x0 >= -60 && m.x1 <= 60 && m.x1 - m.x0 > 0, `stage ${i}: mower band [${m.x0}, ${m.x1}] is not fully on the road`)
            for (const h of hs) {
                ok(Math.abs(h.s - m.s) >= 60, `stage ${i}: mower at s=${m.s} is ${Math.abs(h.s - m.s)}px from house s=${h.s} (need >= 60)`)
            }
            for (const c of st.crates) {
                ok(Math.abs(c.s - m.s) >= 60, `stage ${i}: mower at s=${m.s} is ${Math.abs(c.s - m.s)}px from crate s=${c.s} (need >= 60)`)
            }
            for (const d of st.dogs) {
                ok(Math.abs(d.s0 - m.s) >= 80, `stage ${i}: mower at s=${m.s} is ${Math.abs(d.s0 - m.s)}px from dog s=${d.s0} (need >= 80)`)
            }
            for (const c of st.crossings) {
                ok(Math.abs(c.s - m.s) >= 80, `stage ${i}: mower at s=${m.s} is ${Math.abs(c.s - m.s)}px from crossing s=${c.s} (need >= 80)`)
            }
            for (const b of st.bundles) {
                ok(Math.abs(b.s - m.s) >= 80, `stage ${i}: mower at s=${m.s} is ${Math.abs(b.s - m.s)}px from bundle s=${b.s} (need >= 80)`)
            }
            for (const r of st.riders ?? []) {
                ok(Math.abs(r.s - m.s) >= 80, `stage ${i}: mower at s=${m.s} is ${Math.abs(r.s - m.s)}px from rider s=${r.s} (need >= 80)`)
            }
            for (const t of st.tires ?? []) {
                ok(Math.abs(t.s - m.s) >= 80, `stage ${i}: mower at s=${m.s} is ${Math.abs(t.s - m.s)}px from tire s=${t.s} (need >= 80)`)
            }
            for (const o of st.mowers ?? []) {
                if (o !== m) ok(Math.abs(o.s - m.s) >= 100, `stage ${i}: mowers at s=${m.s} and s=${o.s} share the street too closely (need >= 100)`)
            }
        }
        // cars (#12827 family five): the car's anchor sits on a clean stretch —
        // its drive runs autoAhead up the street and autoTail back down it, the
        // lane is fully on the road, and the family-spacing laws match the
        // tire's (the horn commits autoLead BEFORE the anchor, so the run-out
        // floor carries the lead too)
        for (const c of st.cars ?? []) {
            ok(c.s >= 400 + CFG.autoLead && c.s <= st.len - 200, `stage ${i}: car at s=${c.s} has no run-out on the street`)
            ok(Math.abs(c.x) + CFG.autoHit < XMAX, `stage ${i}: car lane x=${c.x} is not fully on the road`)
            for (const h of hs) {
                ok(Math.abs(h.s - c.s) >= 60, `stage ${i}: car at s=${c.s} is ${Math.abs(h.s - c.s)}px from house s=${h.s} (need >= 60)`)
            }
            for (const w of st.crates) {
                ok(Math.abs(w.s - c.s) >= 60, `stage ${i}: car at s=${c.s} is ${Math.abs(w.s - c.s)}px from crate s=${w.s} (need >= 60)`)
            }
            for (const d of st.dogs) {
                ok(Math.abs(d.s0 - c.s) >= 80, `stage ${i}: car at s=${c.s} is ${Math.abs(d.s0 - c.s)}px from dog s=${d.s0} (need >= 80)`)
            }
            for (const x of st.crossings) {
                ok(Math.abs(x.s - c.s) >= 80, `stage ${i}: car at s=${c.s} is ${Math.abs(x.s - c.s)}px from crossing s=${x.s} (need >= 80)`)
            }
            for (const b of st.bundles) {
                ok(Math.abs(b.s - c.s) >= 80, `stage ${i}: car at s=${c.s} is ${Math.abs(b.s - c.s)}px from bundle s=${b.s} (need >= 80)`)
            }
            for (const r of st.riders ?? []) {
                ok(Math.abs(r.s - c.s) >= 80, `stage ${i}: car at s=${c.s} is ${Math.abs(r.s - c.s)}px from rider s=${r.s} (need >= 80)`)
            }
            for (const t of st.tires ?? []) {
                ok(Math.abs(t.s - c.s) >= 80, `stage ${i}: car at s=${c.s} is ${Math.abs(t.s - c.s)}px from tire s=${t.s} (need >= 80)`)
            }
            for (const m of st.mowers ?? []) {
                ok(Math.abs(m.s - c.s) >= 80, `stage ${i}: car at s=${c.s} is ${Math.abs(m.s - c.s)}px from mower s=${m.s} (need >= 80)`)
            }
            for (const o of st.cars ?? []) {
                if (o !== c) ok(Math.abs(o.s - c.s) >= 100, `stage ${i}: cars at s=${c.s} and s=${o.s} share the street too closely (need >= 100)`)
            }
        }
        // drunks (#12827 family six): the drunkard's anchor needs a run-out too
        // — the trigger window (drunkLead) opens BEFORE the anchor, so the
        // floor carries the lead — his kerb start (from * 60) must sit on the
        // road, and the family spacing laws are the tire's: >= 80 vs every
        // other hazard, >= 100 vs another drunkard sharing the street
        for (const dr of st.drunks ?? []) {
            ok(dr.s >= 400 + CFG.drunkLead && dr.s <= st.len - 200, `stage ${i}: drunkard at s=${dr.s} has no run-out on the street`)
            ok(Math.abs(dr.from * 60) < XMAX, `stage ${i}: drunkard kerb start x=${dr.from * 60} is off the road`)
            ok(dr.from === 1 || dr.from === -1, `stage ${i}: drunkard from=${dr.from} is not a kerb side (+1 right, -1 left)`)
            for (const h of hs) {
                ok(Math.abs(h.s - dr.s) >= 80, `stage ${i}: drunkard at s=${dr.s} is ${Math.abs(h.s - dr.s)}px from house s=${h.s} (need >= 80)`)
            }
            for (const w of st.crates) {
                ok(Math.abs(w.s - dr.s) >= 80, `stage ${i}: drunkard at s=${dr.s} is ${Math.abs(w.s - dr.s)}px from crate s=${w.s} (need >= 80)`)
            }
            for (const dg of st.dogs) {
                ok(Math.abs(dg.s0 - dr.s) >= 80, `stage ${i}: drunkard at s=${dr.s} is ${Math.abs(dg.s0 - dr.s)}px from dog s=${dg.s0} (need >= 80)`)
            }
            for (const x of st.crossings) {
                ok(Math.abs(x.s - dr.s) >= 80, `stage ${i}: drunkard at s=${dr.s} is ${Math.abs(x.s - dr.s)}px from crossing s=${x.s} (need >= 80)`)
            }
            for (const b of st.bundles) {
                ok(Math.abs(b.s - dr.s) >= 80, `stage ${i}: drunkard at s=${dr.s} is ${Math.abs(b.s - dr.s)}px from bundle s=${b.s} (need >= 80)`)
            }
            for (const r of st.riders ?? []) {
                ok(Math.abs(r.s - dr.s) >= 80, `stage ${i}: drunkard at s=${dr.s} is ${Math.abs(r.s - dr.s)}px from rider s=${r.s} (need >= 80)`)
            }
            for (const t of st.tires ?? []) {
                ok(Math.abs(t.s - dr.s) >= 80, `stage ${i}: drunkard at s=${dr.s} is ${Math.abs(t.s - dr.s)}px from tire s=${t.s} (need >= 80)`)
            }
            for (const m of st.mowers ?? []) {
                ok(Math.abs(m.s - dr.s) >= 80, `stage ${i}: drunkard at s=${dr.s} is ${Math.abs(m.s - dr.s)}px from mower s=${m.s} (need >= 80)`)
            }
            for (const c of st.cars ?? []) {
                ok(Math.abs(c.s - dr.s) >= 80, `stage ${i}: drunkard at s=${dr.s} is ${Math.abs(c.s - dr.s)}px from car s=${c.s} (need >= 80)`)
            }
            for (const o of st.drunks ?? []) {
                if (o !== dr) ok(Math.abs(o.s - dr.s) >= 100, `stage ${i}: drunkards at s=${dr.s} and s=${o.s} share the street too closely (need >= 100)`)
            }
        }
        // crossings: a sweep is 2*84/carSpd ticks; the gap between carts must be
        // long enough to enter, and spawns must not land inside a door window
        const sweep = (2 * 84) / CFG.carSpd
        for (const c of st.crossings) {
            ok(c.P - sweep >= 30, `stage ${i}: crossing s=${c.s} has a ${c.P - sweep} tick gap (need >= 30 to answer)`)
            for (const h of hs) {
                const wLo = (h.s - CFG.wwin) / PEDAL[1], wHi = (h.s + CFG.wwin) / PEDAL[1]
                const first = ((c.ph % c.P) + c.P) % c.P
                let bad = false
                for (let L = first; L <= wHi + sweep; L += c.P) {
                    // a cart is on the road during [L, L+sweep]; if any of that
                    // overlaps the throw window on the cart's side-of-door, the
                    // window still has ticks left only if the sweep misses it
                    if (L + sweep > wLo && L < wHi && Math.abs(c.s - h.s) < CFG.carBand) bad = true
                }
                ok(!bad, `stage ${i}: crossing s=${c.s} sweeps THROUGH door window s=${h.s} on its own side`)
            }
        }
        // dogs: the lunge (dogR + dogTicks*dogSpd) must threaten a lane, and a
        // dog must not live inside a door window on the side it kerbs at
        for (const d of st.dogs) {
            ok(d.s0 >= 400 && d.s0 <= st.len - 200, `stage ${i}: dog s=${d.s0} outside the sane band`)
            for (const h of hs) {
                if (Math.abs(h.s - d.s0) > CFG.wwin + 6) continue
                ok(h.side !== d.side, `stage ${i}: dog s=${d.s0} kerbs exactly at its own door s=${h.s}`)
            }
        }
    }
    const total = STAGES.reduce((n, s) => n + houseList(s).length, 0)
    ok(total === 77, `the series plants ${total} doors (77 is the shipped contract)`)
    console.log(`  ..    3 stages, ${total} doors, ${STAGES.reduce((n, s) => n + s.crossings.length, 0)} crossings, ${STAGES.reduce((n, s) => n + s.dogs.length, 0)} dogs`)
}

// ------------------------------------------------------------------ engine pins ----
section('ENGINE PINS')
{
    // 1. THE DOOR WINDOW — inside centre delivers; outside by a pixel misses.
    const g1 = makeGame(0)
    const h0 = houseList(STAGES[0])[0]
    drive(g1, h0.s - 8, {})
    g1.x = -20
    run(g1, { throw: -1 })
    for (let i = 0; i < 30 && g1.flights.length; i++) run(g1, {})
    ok(g1.delivered === 1 && g1.streak === 1 && g1.score >= 50, `a centre throw at s=${g1.s.toFixed(0)} for house s=${h0.s} delivered=${g1.delivered} (want exactly the paper landing on the mat)`)

    const g1b = makeGame(0)
    drive(g1b, h0.s - CFG.wwin - 5, {})     // throw resolves at s+PEDAL: lands 18px out
    g1b.x = -20
    run(g1b, { throw: -1 })
    for (let i = 0; i < 30 && g1b.flights.length; i++) run(g1b, {})
    ok(g1b.missed === 1 && g1b.delivered === 0, `a throw 1px past the window missed=${g1b.missed} delivered=${g1b.delivered} (the window must have an EDGE)`)

    // 2. THE LEAN GATE — a left throw from centre is wasted paper and a dead streak.
    const g2 = makeGame(0)
    drive(g2, h0.s - 4, {})
    g2.streak = 3
    g2.x = 0
    const ev2 = run(g2, { throw: -1 })
    ok(ev2.some((e) => e.type === 'lean') && g2.streak === 0 && g2.delivered === 0, 'a throw without the lean should bounce off the gate with a lean event')

    // 3. EMPTY — no papers left, the throw is a click, not a flight.
    const g3 = makeGame(0)
    g3.papers = 0
    const ev3 = run(g3, { throw: 1 })
    ok(ev3.some((e) => e.type === 'empty') && g3.flights.length === 0, 'throwing on an empty stack must answer EMPTY')

    // 4. CART GEOMETRY closed forms: enters at the kerb, the swept span is the
    //    body PLUS carAhead in the direction of travel (not behind it).
    {
        const c = { s: 0, P: 150, ph: 0, from: -1 }
        ok(Math.abs(cartAt(c, 0, 0) + 84) < 1e-9, 'a cart does not enter at |x|=84')
        const [lo, hi] = sweepBlock(-20, -1)       // moving right from x=-20
        ok(lo === -20 - CFG.carW - 4 && hi === -20 + CFG.carW + 4 + CFG.carAhead, `the swept span behind the front is wrong: [${lo},${hi}]`)
        const [lo2, hi2] = sweepBlock(20, 1)       // moving left from x=+20 (mirror)
        ok(lo2 === 20 - CFG.carW - 4 - CFG.carAhead && hi2 === 20 + CFG.carW + 4, `mirror swept span wrong: [${lo2},${hi2}]`)
    }
    // 5. THE SWEEP KILLS AHEAD OF THE FRONT: a boy ~20px in front of an
    //    onrushing cart's nose is ALREADY overtaken (cart 3 > steer 2.4).
    {
        const g = makeGame(1)
        const c = g.crossings[0]
        drive(g, c.s - 8, {})                       // inside the crossing band
        c.launched.length = 0                       // silence the real grid for the pin
        c.nextL = g.tick + 300
        g.x = 30
        c.launched.push(g.tick - 25)                // cart body at -9, nose at +9
        g.events.length = 0                         // the crash must be THIS geometry, not history
        const ev = run(g, {}, 2)
        ok(ev.some((e) => e.type === 'crash' && e.what === 'cart'), 'a cart nose 21px behind a straight-line boy never swept him — the sweeper must close, not just touch')
    }
    // 6. THE DOG: its lunge lands INSIDE the s-band and crosses from its own
    //    kerb PAST centre — the doomed lane is between the dog's body and the
    //    middle; the far side is the free one.
    {
        const d = STAGES[0].dogs[0]                 // side +1: from the right kerb
        const g = makeGame(0)
        g.x = 25                                    // the dog swings THROUGH here
        drive(g, d.s0 + 12, {})
        ok(g.lives < CFG.lives, `riding x=25 into the dog at s=${d.s0} paid no life (lives=${g.lives}) — the lunge geometry is a decoration`)
        const g2 = makeGame(0)
        g2.x = -25                                  // its body owns 3..45 at band time; the left is free
        drive(g2, d.s0 + 12, {})
        ok(g2.lives === CFG.lives, 'the far side of a crossing dog got bitten anyway')
    }
    // 6b. THE SKATEBOARDER (#12827 gap 1): the s-trigger commits the roll, the
    //     roll sweeps the whole road and is GONE past the far kerb (it does not
    //     park like the dog), and the sweep owns a lane — a boy mid-band at the
    //     rider's x pays a life. The trigger has an EDGE: 4px outside the lead,
    //     the kid waits at the kerb. Dodge-only: no scare reaches the rider.
    {
        const r = STAGES[0].riders[0]              // side -1: rolls from the LEFT kerb
        const g = makeGame(0)
        g.s = r.s - 60                             // a clean stretch: no crate, dog or cart in between
        g.x = 0
        g.inv = 0
        drive(g, r.s - 44, {})                     // in the street, outside the lead
        ok(g.riders[0].tC === null && g.riders[0].x === r.side * 60,
            `a rider 4px outside the lead rolled anyway (tC=${g.riders[0].tC}, x=${g.riders[0].x}) — the trigger has no edge`)
        g.events.length = 0
        const ev = []
        while (g.s < r.s + 40 && !g.end) ev.push(...run(g, {}))   // drive() drops events — capture them here
        ok(ev.some((e) => e.type === 'roll' && e.s === r.s && e.side === r.side),
            'the rider committed with no roll event — the close-range tell is a lie')
        ok(!ev.some((e) => e.type === 'scare'),
            'a forward scare reached the skateboarder — the fwd-scare loop is dogs-only by design')
        ok(g.lives < CFG.lives,
            `pedalling into the rider's sweep at x=0 paid no life (lives=${g.lives}) — the roll is a decoration`)
        ok(g.riders[0].gone && Math.abs(g.riders[0].x) > 60,
            `the rider never left the road after the sweep (gone=${g.riders[0].gone}, x=${g.riders[0].x}) — it parks like a dog, and #12827 says it does not`)
    }
    // 6c. THE ROLLING TIRE (#12827): the hazard that moves ALONG the street.
    //     It commits on the rider's s-trigger (4px outside the lead it waits,
    //     dormant — the collision guards on tC keep it off the road until the
    //     commit), the 'tire' event is the close-range tell, and it rolls back
    //     down the street at tireSpd until its tail. Dodge-only like the rider:
    //     a boy outside the x lane pedals past free, a boy parked in the lane
    //     pays a life.
    {
        const t = STAGES[2].tires[0]               // IRON HILL: the tire owns the x=-18 lane
        // the edge: 4px outside the lead, the tire waits at the top of the hill
        const g = makeGame(2)
        g.s = t.s - CFG.tireLead - 4
        g.x = 0
        g.inv = 0
        run(g, {}, 1)
        ok(g.tires[0].tC === null && g.tires[0].s === t.s + CFG.tireAhead,
            `a tire 4px outside the lead rolled anyway (tC=${g.tires[0].tC}, s=${g.tires[0].s}) — the trigger has no edge`)
        g.events.length = 0
        const ev = driveCollect(g, t.s - CFG.tireLead, {})
        ok(ev.some((e) => e.type === 'tire' && e.s === t.s && e.x === t.x),
            'the tire committed with no tire event — the close-range tell is a lie')
        ok(g.tires[0].tC !== null,
            'the tire committed but tC never got set — the collision guard would keep it off the road forever')
        // the dodge leg: outside the lane the pedal past is free, and the tire
        // is GONE past its tail (it does not park on the hill)
        const g2 = makeGame(2)
        g2.s = t.s - CFG.tireLead - 4
        g2.x = 0
        g2.inv = 0
        drive(g2, t.s + 240, {})
        ok(g2.lives === CFG.lives,
            `pedalling past the tire's lane at x=0 paid a life (lives=${g2.lives}) — the tire hits whoever it likes, and #12827 says it hits a lane`)
        ok(g2.tires[0].gone,
            `the tire never left the hill after rolling its tail (gone=${g2.tires[0].gone}) — it parks like a dog, and #12827 says it does not`)
        // the pay leg: parked in the lane, the tire takes a life
        const g3 = makeGame(2)
        g3.s = t.s - CFG.tireLead - 4
        g3.x = t.x
        g3.inv = 0
        const ev3 = driveCollect(g3, t.s + 80, {})
        const cr = ev3.find((e) => e.type === 'crash' && e.what === 'tire')
        ok(!!cr && g3.lives < CFG.lives,
            `parked in the tire's lane at x=${t.x} and nothing happened (lives=${g3.lives}) — the roll is a decoration`)
    }
    // 6d. THE LAWN MOWER (#12827 family four): the hazard with NO trigger —
    //     every family before it waits on the boy's s (the dog's lunge, the
    //     rider's commit, the tire's roll); the mower mows its band on its own
    //     clock from tick 0. Three legs: the machine runs with nobody near and
    //     still turns at the kerb (the 'engine' tell fires on the band
    //     reversal alone), a boy crawling through the band at the machine's own
    //     x pays exactly what the closed form says, and a boy outside the
    //     band's reach pedals past free.
    {
        const m = STAGES[0].mowers[0]
        // leg 1 — PURE TIMELINE: the boy crawls at s=0, far short of the
        // anchor; over one full band period the machine must reverse at both
        // kerb ends (two 'engine' events) and touch nothing. A trigger-driven
        // hazard makes ZERO of these events with the boy this far away.
        const span = m.x1 - m.x0
        const period = Math.ceil((2 * span) / CFG.mowerSpd) + 2
        const g1 = makeGame(0)
        const ev1 = run(g1, { pedal: 0 }, period)
        const eng = ev1.filter((e) => e.type === 'engine')
        ok(eng.length >= 2,
            `the mower ran ${period} ticks with the boy far away and turned ${eng.length} time(s) — it is trigger-driven after all, and #12827 says it is not`)
        ok(eng.every((e) => e.s === m.s), "the mower's 'engine' tell is not its own anchor")
        ok(!ev1.some((e) => e.type === 'crash'),
            `the boy crawling at s <= ${Math.round(period * PEDAL[0])} was hit by a mower anchored at s=${m.s} — the band reached outside itself`)
        // the machine really walks its band: mid-period it is off the start,
        // and it never leaves [x0, x1]
        const xm = mowerX(m, Math.floor(period / 2))
        ok(xm !== mowerX(m, 0) && xm >= m.x0 && xm <= m.x1,
            `the mower never left its band (x=${xm}) — the patrol is a lie`)
        // leg 2 — THE PAY: the boy crawls through the anchor's window (pedal
        // 0: the window is open on ticks 27..39) with his lane set to the
        // machine's x at the crossing tick — the closed form and the collision
        // agree to the pixel, and the pay is a life.
        const g2 = makeGame(0)
        g2.s = m.s - 40
        g2.x = mowerX(m, 34)
        g2.inv = 0
        const ev2 = driveCollect(g2, m.s + 40, { pedal: 0 })
        const cr2 = ev2.find((e) => e.type === 'crash' && e.what === 'mower')
        ok(!!cr2 && g2.lives < CFG.lives,
            `crawled through the mower's band at its own x and nothing happened (lives=${g2.lives}) — the patrol is a decoration`)
        // leg 3 — THE DODGE: the same crawl, the boy's lane OUTSIDE the band's
        // reach (the deck ends at x1, its hitbox at x1 + mowerHit) — the
        // machine passes him by, and the clean stretch pays nothing else.
        const g3 = makeGame(0)
        g3.s = m.s - 40
        g3.x = m.x1 + CFG.mowerHit + 8
        g3.inv = 0
        const ev3 = driveCollect(g3, m.s + 40, { pedal: 0 })
        ok(!ev3.some((e) => e.type === 'crash'),
            `a boy outside the band paid a life at the mower's anchor (${ev3.filter((e) => e.type === 'crash').map((e) => e.what).join(',') || 'nothing'}) — the band owns more road than it mows`)
        ok(g3.lives === CFG.lives, 'the dodge leg lost a life somewhere else on the clean stretch')
    }
    // 6e. THE ONCOMING CAR (#12827 family five): the fastest hazard on the
    //     roster, and the only one with a TWO-STAGE sound — the commit horn
    //     (soft) fires autoLead before the anchor, the car spawns autoAhead past
    //     it and comes back at autoSpd, and the second, louder horn fires once
    //     it is within 90px. Dodge-only like the tire: a boy outside the lane
    //     pedals past free, a boy parked in the lane pays a life.
    {
        const c = STAGES[2].cars[0]                  // IRON HILL: the car owns the x=18 lane
        // the edge: 4px outside the lead, the car waits at the top of the hill
        // — dormant, no horn, no drive (the collision guards on tC keep it off
        // the road until the commit)
        const g = makeGame(2)
        g.s = c.s - CFG.autoLead - 4
        g.x = 0
        g.inv = 0
        run(g, {}, 1)
        ok(g.cars[0].tC === null && g.cars[0].s === c.s + CFG.autoAhead,
            `a car 4px outside the lead drove anyway (tC=${g.cars[0].tC}, s=${g.cars[0].s}) — the trigger has no edge`)
        // the two-stage horn: the first fires AT the commit (close: false), the
        // second once the car is within 90px (close: true) — both on the car's
        // own anchor and lane
        g.events.length = 0
        const ev = driveCollect(g, c.s + 200, {})
        const horns = ev.filter((e) => e.type === 'carhorn')
        ok(horns.length >= 2 && horns[0].close === false && horns.some((h) => h.close === true),
            `the car's two-stage horn did not fire (horns=${horns.length}, first close=${horns[0] && horns[0].close}) — the close-range tell is a lie`)
        ok(horns.every((h) => h.s === c.s && h.x === c.x),
            "the car's horn is not its own anchor/lane")
        ok(g.cars[0].tC !== null,
            'the car committed but tC never got set — the collision guard would keep it off the road forever')
        // the dodge leg: outside the lane the pedal past is free, and the car
        // is GONE past its tail (it does not park on the hill)
        const g2 = makeGame(2)
        g2.s = c.s - CFG.autoLead - 4
        g2.x = 0
        g2.inv = 0
        drive(g2, c.s + 240, {})
        ok(g2.lives === CFG.lives,
            `pedalling past the car's lane at x=0 paid a life (lives=${g2.lives}) — the car hits whoever it likes, and #12827 says it hits a lane`)
        ok(g2.cars[0].gone,
            `the car never left the hill after driving its tail (gone=${g2.cars[0].gone}) — it parks like a dog, and #12827 says it does not`)
        // the pay leg: parked in the lane, the car takes a life
        const g3 = makeGame(2)
        g3.s = c.s - CFG.autoLead - 4
        g3.x = c.x
        g3.inv = 0
        const ev3 = driveCollect(g3, c.s + 80, {})
        const cr = ev3.find((e) => e.type === 'crash' && e.what === 'car')
        ok(!!cr && g3.lives < CFG.lives,
            `parked in the car's lane at x=${c.x} and nothing happened (lives=${g3.lives}) — the drive is a decoration`)
    }
    // 6f. THE DRUNKARD (#12827 family six): the pedestrian with the stagger —
    //     the only hazard that walks the street on his own clock. The laws
    //     pinned here: the s-trigger has an edge (dormant outside the window —
    //     no commit, no walk, nothing to render, nothing to hit), the closed
    //     form drunkX agrees with the tick loop slot for slot (the commit tick
    //     itself being walk slot 1 — the planner rides the same form), the
    //     stagger's walk/pause cadence is the witnessable rule (the sway you
    //     SEE is render-only), the far kerb takes him, and a boy parked in his
    //     path pays a life.
    {
        const d = STAGES[0].drunks[0]                  // MAPLE: from=-1, left kerb to right
        // the edge: 4px outside the lead, the drunkard stays on his kerb —
        // the dormant law: tC stays null, x stays on the kerb, no mumble
        const g = makeGame(0)
        g.s = d.s - CFG.drunkLead - 4
        g.x = 0
        g.inv = 0
        run(g, {}, 1)
        ok(g.drunks[0].tC === null && g.drunks[0].x === d.from * 60,
            `a drunkard 4px outside the lead staggered anyway (tC=${g.drunks[0].tC}, x=${g.drunks[0].x}) — the trigger has no edge`)
        // the commit: 2px further, inside the lead — tC IS the commit tick,
        // the commit tick is walk slot 1, and the mumble fires exactly once,
        // on his anchor (the s-trigger IS the distance guarantee)
        const ev = run(g, {}, 1)
        const dr = g.drunks[0]
        const mumbles = ev.filter((e) => e.type === 'drunk')
        ok(dr.tC === g.tick && Math.abs(dr.x - drunkX(dr, 1)) < 1e-9,
            `the commit tick was not walk slot 1 (tC=${dr.tC}, tick=${g.tick}, x=${dr.x.toFixed(3)}, drunkX=${drunkX(dr, 1).toFixed(3)}) — the form and the loop disagree at the origin`)
        ok(mumbles.length === 1 && mumbles[0].s === d.s,
            `the commit mumble fired ${mumbles.length} times (want exactly 1, on the anchor) — the tell is lying about distance`)
        // the cadence + the closed form over two full stagger cycles: drunkWalk
        // walk slots, drunkPause frozen slots, repeat — and EVERY tick the
        // tick loop's x equals drunkX's closed form (the planner routes around
        // that form, so the two can never drift)
        let moved = 0
        let froze = 0
        let agreed = true
        let lastX = dr.x
        for (let i = 0; i < 2 * (CFG.drunkWalk + CFG.drunkPause) && !dr.gone; i++) {
            run(g, {})
            if (dr.x !== lastX) moved++
            else froze++
            if (Math.abs(dr.x - drunkX(dr, g.tick - dr.tC + 1)) > 1e-9) agreed = false
            lastX = dr.x
        }
        ok(moved === 2 * CFG.drunkWalk && froze === 2 * CFG.drunkPause,
            `two stagger cycles gave ${moved} walk + ${froze} pause slots (want ${2 * CFG.drunkWalk}/${2 * CFG.drunkPause}) — the stagger is not the law`)
        ok(agreed, 'drunkX and the tick loop disagreed somewhere in the cycles — the planner routes around a drunkard the sim does not walk')
        // the far kerb takes him: gone, and gone PAST the kerb — he never parks
        while (!dr.gone && !g.end) run(g, {})
        ok(dr.gone && -d.from * dr.x >= 60,
            `the drunkard ${dr.gone ? `went gone at x=${dr.x.toFixed(1)}` : 'never went gone'} — he parks like a dog, and #12827 says he does not`)
        // the collision leg: committed and parked in his path, the stagger
        // takes a life — dodge-only like every other street hazard
        const g2 = makeGame(0)
        g2.s = d.s - CFG.drunkLead - 4
        g2.x = 0
        g2.inv = 0
        drive(g2, d.s - 10, {})                        // ride into the window: he commits
        g2.x = g2.drunks[0].x                         // stand in his lane
        const ev2 = driveCollect(g2, d.s + 10, {})
        const cr = ev2.find((e) => e.type === 'crash' && e.what === 'drunk')
        ok(!!cr && g2.lives < CFG.lives,
            `parked in the drunkard's path and nothing happened (lives=${g2.lives}) — the stagger is a decoration`)
    }
    // 7. THE CRASH LEDGER: a crash costs a life, kills the streak, freezes the
    //    scroll (stun) and hops the boy off the hazard.
    {
        const g = makeGame(1)
        const c = STAGES[1].crates[1]
        g.streak = 4
        g.x = c.x
        g.events.length = 0
        const ev = driveCollect(g, c.s - 2, {})
        const cr = ev.find((e) => e.type === 'crash')
        ok(!!cr, 'straight into a named crate and nothing happened')
        ok(g.lives === CFG.lives - 1 && g.streak === 0, `crash ledger: lives=${g.lives} streak=${g.streak}`)
        const sDuring = g.s
        run(g, {}, 10)
        ok(g.s === sDuring, `the stun froze ${g.s - sDuring}px of scroll (want 0 while stunned)`)
    }
    // 8. THE F-THROW: one paper down the lane meets the dog in its own band.
    {
        const g = makeGame(0)
        const d = STAGES[0].dogs[0]
        g.x = 18
        drive(g, d.s0 - 55, {})
        drive(g, d.s0 - 12, { pedal: 0 })            // crawl so the flight meets the band mid-lunge
        const ev = run(g, { throw: 2, pedal: 0 }, 1)
        for (let i = 0; i < 6; i++) ev.push(...run(g, { pedal: 0 }))
        ok(ev.some((e) => e.type === 'scare') || g.scared > 0, 'a paper thrown down the lane at a lunging dog missed — F has no answer')
    }
    // 9. STAGE CLEAR + the week (#12798): a mid-week clear turns the day and
    //    loads the next day's street; SUNDAY's clear is the week's win.
    {
        const g = makeGame(1)                       // TUE on RADISH DOWNTOWN
        const before = g.score
        g.s = STAGES[1].len - 20          // teleport to the run-out: the PIN is the handoff, not the drive
        run(g, { pedal: 1 }, 15)
        ok(g.end === null && g.day === 2 && g.si === 2 && g.score > before,
            `a mid-week clear turns the day, not the end: day=${g.day} si=${g.si} end=${g.end} score+=${g.score - before}`)
        ok(g.s < 100 && g.papers === STAGES[2].houseCount + CFG.sparePapers,
            `the next day restocks its own street: s=${g.s.toFixed(0)} papers=${g.papers}`)
        const gw = makeGame(0, 1, 6)               // SUNDAY — the morning paper round back on MAPLE
        const bw = gw.score
        gw.s = STAGES[0].len - 20
        run(gw, { pedal: 1 }, 15)
        ok(gw.end === 'win' && gw.win && gw.day === 6 && gw.score > bw,
            `Sunday's clear wins the week: end=${gw.end} day=${gw.day} score+=${gw.score - bw}`)
    }
}
function driveCollect(g, sTick, input) {
    const ev = []
    while (g.s < sTick && !g.end) {
        const e = run(g, input)
        ev.push(...e)
    }
    return ev
}

// ------------------------------------------------------- the breakage layer ----
section('BREAKAGE (#12718) — non-want doors are targets, not deliveries')
{
    // slot 2 of MAPLE STREET is '.' — a house that never ordered the paper
    const nw = houseList(STAGES[0]).find((h) => !h.want)
    ok(!!nw, 'MAPLE STREET has at least one non-want house to smash')
    const g = makeGame(0)
    drive(g, nw.s - 8, {})
    g.x = nw.side * 20                       // lean toward the target's kerb
    g.streak = 2
    const ev = run(g, { throw: nw.side })
    for (let i = 0; i < 30 && g.flights.length; i++) ev.push(...run(g, {}))
    ok(ev.some((e) => e.type === 'break'), 'a centre throw at a non-want house did not smash')
    ok(g.broken === 1 && g.breakage === CFG.breakPts, `breakage ledger: broken=${g.broken} points=${g.breakage}`)
    ok(g.delivered === 0 && g.streak === 2, `a smash is not a delivery: delivered=${g.delivered} streak=${g.streak} (breakage never builds the streak)`)
    ok(g.score >= CFG.breakPts, `the smash paid: score=${g.score}`)
    // a second paper at the same window misses SMASHED and pays nothing more
    const score2 = g.score
    const ev2 = run(g, { throw: nw.side })
    for (let i = 0; i < 30 && g.flights.length; i++) ev2.push(...run(g, {}))
    ok(ev2.some((e) => e.type === 'miss' && e.cause === 'smashed'), `a second throw at the broken window must miss SMASHED: ${JSON.stringify(ev2.map((e) => e.type + (e.cause ? ':' + e.cause : '')))}`)
    ok(g.broken === 1 && g.score === score2, `the broken window paid twice: broken=${g.broken} score+=${g.score - score2}`)
    // the hash must SEE a broken house
    const h1 = makeGame(0)
    const h2 = makeGame(0)
    h2.houses[h2.houses.findIndex((h) => !h.want)].broken = true
    ok(stateHash(h1) !== stateHash(h2), 'stateHash ignores smashed windows')
    // every stage plants both economies: wants to serve AND doors to smash
    for (let i = 0; i < STAGES.length; i++) {
        ok(STAGES[i].wantCount > 0 && STAGES[i].wantCount < houseList(STAGES[i]).length,
            `stage ${i}: ${STAGES[i].wantCount} wants of ${houseList(STAGES[i]).length} doors — both economies must exist on the route`)
    }
}

// ------------------------------------------------------- the mailbox layer ----
section('MAILBOX (#12827 gap 2) — an earlier, richer target on the want houses')
{
    // the window law EXTENDS, never overlaps: the mailbox sits strictly
    // before the door. The mbOff=0 mutant (windows share ground) dies here
    // and again on the door regression below.
    ok(CFG.mbOff - CFG.mbWin > CFG.wwin,
        `the mailbox window [s-${CFG.mbOff + CFG.mbWin}, s-${CFG.mbOff - CFG.mbWin}] must not touch the door window s±${CFG.wwin}: mbOff=${CFG.mbOff} mbWin=${CFG.mbWin} wwin=${CFG.wwin}`)

    const h0 = houseList(STAGES[0])[0]          // slot 0 of MAPLE STREET: a want house
    ok(h0.want, 'MAPLE STREET slot 0 is a want house — the mailbox target')

    // 1. THE MAILBOX HIT — thrown at the box's own window it lands, pays the
    //    box price, and the event carries the DOOR's s (#10841's coach beat
    //    rides e.s === coachDoor.s) plus mb:true for the render layer
    const g = makeGame(0)
    drive(g, h0.s - CFG.mbOff, {})              // s0 lands dead-centre on the box
    g.x = h0.side * 20                          // leaned toward the box's kerb
    const ev = run(g, { throw: h0.side })
    for (let i = 0; i < 30 && g.flights.length; i++) ev.push(...run(g, {}))
    const d = ev.find((e) => e.type === 'deliver')
    ok(!!d, `a throw at the mailbox window must deliver: ${JSON.stringify(ev.map((e) => e.type))}`)
    ok(d.mb === true, 'the mailbox delivery event must carry mb:true')
    ok(d.s === h0.s, `the event carries the DOOR's s (${h0.s}) so the coach beat survives, got s=${d.s}`)
    ok(g.delivered === 1 && g.streak === 1, `the mailbox delivery counts like any delivery: delivered=${g.delivered} streak=${g.streak}`)
    ok(d.pts >= CFG.mbPts, `the mailbox paid its own price: pts=${d.pts} (mbPts=${CFG.mbPts})`)

    // 2. THE DOOR IS STILL THE DOOR — the same throw one window later
    //    delivers unflagged (the mailbox must never steal the door's paper),
    //    and it pays LESS: the original's rule — "delivering to a mailbox is
    //    worth more than landing a paper on the porch" (MobyGames)
    const gd = makeGame(0)
    drive(gd, h0.s - 8, {})
    gd.x = h0.side * 20
    const evd = run(gd, { throw: h0.side })
    for (let i = 0; i < 30 && gd.flights.length; i++) evd.push(...run(gd, {}))
    const dd = evd.find((e) => e.type === 'deliver')
    ok(dd && !dd.mb, `the door throw still delivers unflagged: ${JSON.stringify(evd.map((e) => e.type + (e.mb ? ':mb' : '')))}`)
    ok(g.score > gd.score, `the mailbox paid MORE than the door: ${g.score} vs ${gd.score}`)

    // 3. ONE PAPER PER HOUSE — box and door are the same consumable: after
    //    the box, the door misses DONE
    const score2 = g.score
    drive(g, h0.s, {})
    g.x = h0.side * 20
    const ev2 = run(g, { throw: h0.side })
    for (let i = 0; i < 30 && g.flights.length; i++) ev2.push(...run(g, {}))
    ok(ev2.some((e) => e.type === 'miss' && e.cause === 'done'), `the door after the box must miss DONE: ${JSON.stringify(ev2.map((e) => e.type + (e.cause ? ':' + e.cause : '')))}`)
    ok(g.delivered === 1 && g.score === score2, `the mailbox did not pay twice: delivered=${g.delivered} score+=${g.score - score2}`)

    // 4. NO BOX AT THE NON-WANT HOUSES — the breakage layer stays pure: the
    //    box region only exists where the paper was ordered; a throw there at
    //    a house that never ordered misses early and smashes nothing
    const nw = houseList(STAGES[0]).find((h) => !h.want)
    const gn = makeGame(0)
    drive(gn, nw.s - CFG.mbOff, {})
    gn.x = nw.side * 20
    const evn = run(gn, { throw: nw.side })
    for (let i = 0; i < 30 && gn.flights.length; i++) evn.push(...run(gn, {}))
    ok(evn.some((e) => e.type === 'miss' && e.cause === 'early'), `the box region at a non-want house misses early: ${JSON.stringify(evn.map((e) => e.type + (e.cause ? ':' + e.cause : '')))}`)
    ok(gn.broken === 0 && gn.delivered === 0, `no smash, no delivery at a phantom box: broken=${gn.broken} delivered=${gn.delivered}`)

    // 5. the hash sees a mailbox delivery like any delivery — the house is done
    const h1 = makeGame(0)
    const h2 = makeGame(0)
    h2.houses[0].done = true
    ok(stateHash(h1) !== stateHash(h2), 'stateHash ignores delivered houses')
}

// ---------------------------------------------------------------- bundles on the walk ----
section('BUNDLES (#12763) — paper resupply on the walk')
{
    // Every stage carries four bundles standing on the walk between doorways
    // (the original's mid-route resupply), and every s obeys the same law as
    // the route audit above: clear of the geometry that could steal a
    // collection — houses, dogs, carts, crates.
    for (let si = 0; si < STAGES.length; si++) {
        const st = STAGES[si]
        ok((st.bundles || []).length === 4, `${st.name}: four bundles on the route (found ${(st.bundles || []).length})`)
        const houses = houseList(st)
        for (const b of st.bundles || []) {
            ok(b.side === 1 || b.side === -1, `${st.name} bundle@${b.s}: side must be ±1`)
            for (const h of houses) ok(Math.abs(b.s - h.s) >= 40, `${st.name} bundle@${b.s} is too close to house@${h.s}`)
            for (const d of st.dogs) ok(Math.abs(b.s - d.s0) >= 80, `${st.name} bundle@${b.s} is too close to dog@${d.s0}`)
            for (const c of st.crossings) ok(Math.abs(b.s - c.s) >= 80, `${st.name} bundle@${b.s} is too close to crossing@${c.s}`)
            for (const c of st.crates) ok(Math.abs(b.s - c.s) >= 40, `${st.name} bundle@${b.s} is too close to crate@${c.s}`)
        }
        // sides alternate — the ride reads left-right-left-right down the walk
        const sides = (st.bundles || []).map((b) => b.side)
        ok(sides.every((sd, i) => i === 0 || sd !== sides[i - 1]), `${st.name}: bundle sides must alternate`)
        // the stack stands on the WALK: outside the road (54), inside the doors (70)
        ok(Math.abs(CFG.bundleX) > 54 && Math.abs(CFG.bundleX) < 70, `bundleX ${CFG.bundleX} is not on the walk band`)
    }

    // the collection itself: MAPLE STREET's first bundle (s=760, side +1).
    // Spend papers first so the reset is observable, ride the walk line over
    // it, and the deal snaps back to full with a bundle event naming the spot.
    {
        const st = STAGES[0]
        const b = st.bundles[0]
        const full = st.houseCount + CFG.sparePapers
        const g = makeGame(0)
        g.papers = 3
        g.x = b.side * CFG.bundleX                  // the walk line — safe all the way in
        const ev = driveCollect(g, b.s + 20, {})
        ok(ev.some((e) => e.type === 'bundle' && e.s === b.s && e.x === b.side * CFG.bundleX),
            'riding over a bundle did not fire the bundle event')
        ok(g.papers === full, `the bundle did not reset the stack to full: papers=${g.papers} (want ${full})`)
        ok(g.bundles[0].got === true, 'the collected stack was not marked got')
        // never recollect: ride the same band again — the stack is gone
        const papers2 = g.papers
        g.s = b.s - 16
        const ev2 = driveCollect(g, b.s + 16, {})
        ok(!ev2.some((e) => e.type === 'bundle'), 'a collected bundle fired twice')
        ok(g.papers === papers2, 'a second ride over a collected bundle moved the papers')
        // a miss costs nothing: a fresh ride on the OPPOSITE side passes the
        // same s with no event and no paper movement
        const g2 = makeGame(0)
        g2.x = -b.side * CFG.bundleX
        const papers3 = g2.papers
        const ev3 = driveCollect(g2, b.s + 20, {})
        ok(!ev3.some((e) => e.type === 'bundle'), 'riding the wrong side collected the bundle')
        ok(g2.papers === papers3, 'a missed bundle moved the papers')
    }

    // the reset is a CEILING, never a floor: a full stack stays full (papers
    // only ever move TOWARD full — a throw spends them, a bundle refills)
    {
        const st = STAGES[0]
        const b = st.bundles[0]
        const g = makeGame(0)
        const full = g.papers
        g.x = b.side * CFG.bundleX
        const ev = driveCollect(g, b.s + 20, {})
        ok(ev.some((e) => e.type === 'bundle'), 'a full-stack ride did not fire the bundle event')
        ok(g.papers === full, `a bundle over a full stack changed the count: ${g.papers} vs ${full}`)
    }

    // the witness hash stays honest WITHOUT a bundle term: two rides on the
    // IDENTICAL s/x trace — one takes the stack (papers 3 -> full), one meets
    // it already collected (papers still 3). The only hash input that moves
    // is `papers`, so a differing hash proves the collection is witnessed
    // through the economy, not through a bundle term. (A collection over a
    // FULL stack is a papers no-op by design — papers only ever move TOWARD
    // full — and the hash is blind to it on purpose: given the hashed s/x
    // trace, the got flags are a pure function of it.)
    {
        const g1 = makeGame(0)
        const g2 = makeGame(0)
        g1.papers = 3
        g2.papers = 3
        g1.x = STAGES[0].bundles[0].side * CFG.bundleX
        g2.x = g1.x                            // same trace — only the stack differs
        g2.bundles[0].got = true               // met it already collected
        driveCollect(g1, STAGES[0].bundles[0].s + 20, {})
        driveCollect(g2, STAGES[0].bundles[0].s + 20, {})
        ok(g1.papers === STAGES[0].houseCount + CFG.sparePapers && g2.papers === 3,
            'the witness pair did not diverge the way the pin assumes')
        ok(stateHash(g1) !== stateHash(g2), 'stateHash is blind to a bundle collection')
    }
}

// ------------------------------------------------------------------- the proven run ----
section('THE PROVEN RUN (the attract demo replays exactly this)')
let proven = null
{
    const t0 = Date.now()
    proven = solveGame({})
    ok(proven.ok, `the autopilot did NOT win the series: ${proven.why}`)
    ok(proven.delivered === proven.wantTotal, `the proven run delivered ${proven.delivered}/${proven.wantTotal} subscriptions`)
    ok(proven.broken === proven.total - proven.wantTotal, `the proven run smashed ${proven.broken} windows (want ${proven.total - proven.wantTotal} — the solver throws at every door, so every non-want door is a smash)`)
    ok(proven.breakage === proven.broken * CFG.breakPts, `breakage ledger: ${proven.breakage} pts != ${proven.broken} x ${CFG.breakPts}`)
    ok(proven.crashes === 0, `the proven run crashed ${proven.crashes} times — the demo must be perfect`)
    console.log(`  ..    ${proven.script.length} ticks, ${proven.delivered}/${proven.wantTotal} subs, ${proven.broken} smashed, score ${proven.score}, ${Date.now() - t0} ms`)
}

// ------------------------------------------------------------------- the slack rule ----
section('SLACK RULE — tighter windows, full throttle, a crawl, zero spare papers')
{
    const wTight = CFG.wwin - 4            // -2px PER SIDE: one tick less per edge at MID
    const hi = solveGame({ v: PEDAL[2], wwin: wTight })
    ok(hi.ok && hi.delivered === hi.wantTotal && hi.crashes === 0, `FULL THROTTLE with windows ${wTight}: ${hi.ok ? 'won' : hi.why}`)
    console.log(`  ..    hi (v=${PEDAL[2]}, w=${wTight}): ${hi.ok ? 'WINS ' + hi.delivered + '/' + hi.wantTotal : 'loses'}`)
    const lo = solveGame({ v: PEDAL[0], wwin: wTight })
    ok(lo.ok && lo.delivered === lo.wantTotal && lo.crashes === 0, `CRAWL with windows ${wTight}: ${lo.ok ? 'won' : lo.why}`)
    console.log(`  ..    lo (v=${PEDAL[0]}, w=${wTight}): ${lo.ok ? 'WINS ' + lo.delivered + '/' + lo.wantTotal : 'loses'}`)
    const mid = solveGame({ wwin: wTight })
    ok(mid.ok, `MID with windows ${wTight}: ${mid.ok ? 'won' : mid.why}`)

    // zero spare papers: the exact number of doors, not one more. Solve at MID
    // (that is the witness the demo uses) then replay IT with no spares.
    const saveSpare = CFG.sparePapers
    CFG.sparePapers = 0
    const g = makeGame(0)
    let crashed = 0, t = 0
    while (!g.end && t < proven.script.length + 400) {
        // this replay measures the ROUTE'S OWN paper count, so the resupply is
        // off for it: the solver's kerb-hug line (it rides out to ±62 past a
        // lunging dog) would collect the walk bundles and refill the stack
        // mid-audit. The bundle mechanic itself is pinned in the BUNDLES
        // section; emptying before each step keeps this audit about the budget.
        g.bundles.length = 0
        step(g, proven.script[t] || {})
        for (const e of g.events) if (e.type === 'crash') crashed++
        g.events.length = 0
        t++
    }
    CFG.sparePapers = saveSpare
    ok(g.end === 'win' && g.delivered === proven.wantTotal && crashed === 0 && g.papers === 0,
        `zero-spare replay: end=${g.end} delivered=${g.delivered}/${proven.wantTotal} papersLeft=${g.papers} crashes=${crashed} — the route must fit its own paper count with NONE spare`)
    console.log(`  ..    zero-spare: ${g.delivered} subs + ${g.broken} smashed on exactly ${proven.total} papers, ${g.papers} left`)
}

// ------------------------------------------------------------------- the week ----
section('THE WEEK (#12798) — seven days MON→SUN, the streets cycling, Sunday the win')
{
    // 1. the law: WEEK is the schedule the sim, the planner and the JSX all
    //    read — seven days, the streets cycling day % 3, Sunday the morning
    //    paper round back on MAPLE (the original's week — Wikipedia/manuals).
    ok(WEEK.length === CFG.weekDays && CFG.weekDays === 7,
        `WEEK.length === CFG.weekDays === 7 (got ${WEEK.length}/${CFG.weekDays})`)
    ok(DAYS.length === 7 && DAYS[0] === 'MON' && DAYS[6] === 'SUN',
        `DAYS names the week MON..SUN (${DAYS.join(',')})`)
    ok(WEEK.every((si, d) => si === d % 3), `the streets cycle day % 3 (${WEEK.join(',')})`)
    ok(WEEK[6] === 0, 'Sunday is the morning paper round — back on MAPLE STREET')

    // 2. the walk: a straight-line ride (invincibility re-armed every tick —
    //    loadStage re-arms each day's grace) turns every day in order and
    //    wins on SUNDAY only. No throws: stageclear is the s-law, not the
    //    delivery law — the walk proves the FRAME, the proven run the route.
    const g = makeGame(0)
    const daySeq = []
    let guard = 0
    while (!g.end && guard++ < 60000) {
        g.inv = 1e9
        step(g, {})
        for (const e of g.events) if (e.type === 'stageclear') daySeq.push(e.day)
        g.events.length = 0
    }
    ok(g.end === 'win' && g.win && g.day === 6, `the walk wins on SUNDAY (end=${g.end} day=${g.day})`)
    ok(daySeq.join() === '0,1,2,3,4,5,6', `every day turned in order — and no earlier day ended it: ${daySeq.join(',')}`)

    // 3. the hash sees the day: the same street on two days of the week hashes
    //    differently (#10037: the witnesses re-pin, the law never loosens)
    const ha = makeGame(0), hb = makeGame(0, 1, 3)
    ok(stateHash(ha) !== stateHash(hb), 'stateHash sees the day — MON and THU on MAPLE are not the same state')

    // 4. Sunday's heavier papers (the original's Sunday rule): the door-throw
    //    flies at half speed — FEEL only. The hit law is the throw's s0 window
    //    judged at the crossing, and it does not move: both days deliver.
    const flight = (day) => {
        const gg = makeGame(0, 1, day)
        gg.inv = 1e9
        const h0 = houseList(STAGES[WEEK[day]])[0]
        let gd = 0
        while (gg.s < h0.s - 8 && gd++ < 5000) step(gg, {})
        gg.x = -20
        step(gg, { throw: -1 })
        let n = 0
        while (gg.flights.length && n < 300) { step(gg, {}); n++ }
        return { n, delivered: gg.delivered }
    }
    const mon = flight(0), sun = flight(6)
    ok(mon.delivered === 1 && sun.delivered === 1,
        `the slower Sunday paper still lands (MON ${mon.delivered}, SUN ${sun.delivered}) — the hit law is the window, not the flight`)
    ok(sun.n > mon.n, `Sunday's papers fly heavier and slower (MON ${mon.n} ticks, SUN ${sun.n})`)

    // 5. the receipts are keyed by DAY: si cycles across the week (MAPLE rides
    //    three of its days), the day never repeats; each day pays its own
    //    street's wants, and the segments tile the run without a gap.
    const rec = proven.receipts
    ok(rec.length === 7, `seven day receipts (got ${rec.length})`)
    ok(rec.map((r) => r.day).join() === '0,1,2,3,4,5,6', `the receipts run MON..SUN (${rec.map((r) => r.day).join(',')})`)
    ok(rec.map((r) => r.si).join() === '0,1,2,0,1,2,0', `the streets cycle across the receipts (${rec.map((r) => r.si).join(',')})`)
    ok(rec.every((r, d) => r.delivered === STAGES[WEEK[d]].wantCount),
        `every day delivered its own street's wants (${rec.map((r) => r.delivered).join(',')})`)
    ok(rec.every((r, d) => d === 0 || r.tStart === rec[d - 1].tEnd), 'the day segments tile the proven run without a gap')

    // 6. the solver's timeline IS the sim's timeline: at an exact multiple —
    //    RADISH's 5600 at MASH's 2.8 — float division ceil()s one tick past
    //    the accumulated truth and slides the cart phase off the chained game
    //    (#12798's build lesson; MID, exact in binary, could never see it).
    ok(solveStage(1, { v: PEDAL[2], t0: 0 }).tEnd === 2000,
        `RADISH at MASH ends at tick 2000 — the accumulated truth, not ceil(5600/2.8) = ${Math.ceil(5600 / PEDAL[2])}`)
    console.log(`  ..    the week: ${proven.script.length} ticks, ${rec.length} days, ${proven.delivered}/${proven.wantTotal} subs, Sunday-only win`)
}

// ------------------------------------------------------------- the route map ----
section('THE ROUTE MAP (#12807) — the day\'s plan, read from the ride\'s own data')
{
    // 1. the data link: every day's map IS that day's street — the week's own
    //    schedule, the same doors, the same wants, the same resupply. A map
    //    that disagrees with the ride is a lie the player pays for at speed.
    for (let d = 0; d < CFG.weekDays; d++) {
        const m = routeMapFor(d)
        const st = STAGES[WEEK[d]]
        ok(m.dayName === DAYS[d] && m.si === WEEK[d] && m.street === st.name && m.len === st.len && m.theme === st.theme,
            `day ${d} names its street (${m.dayName} · ${m.street})`)
        const hl = houseList(st)
        ok(m.houses.length === hl.length && m.houses.every((h, i) => h.i === hl[i].i && h.s === hl[i].s && h.side === hl[i].side && h.want === hl[i].want),
            `day ${d}: the map's doors are the ride's doors (s, side, want — all ${hl.length})`)
        ok(m.wantCount === st.wantCount && m.houseCount === st.houseCount,
            `day ${d}: the map's counts are the street's (${m.wantCount} wants of ${m.houseCount} doors)`)
        ok(m.bundles.length === st.bundles.length && m.bundles.every((b, i) => b.s === st.bundles[i].s && b.side === st.bundles[i].side),
            `day ${d}: the map's resupply is the route's (${m.bundles.length} bundles)`)
        ok(m.crossings.length === st.crossings.length && m.crossings.every((c, i) => c.s === st.crossings[i].s && c.from === st.crossings[i].from),
            `day ${d}: the map's crossings are the route's (${m.crossings.length})`)
        ok(m.dogs.length === st.dogs.length && m.dogs.every((g2, i) => g2.s0 === st.dogs[i].s0 && g2.side === st.dogs[i].side),
            `day ${d}: the map's dog lines are the route's (${m.dogs.length})`)
        ok(m.riders.length === (st.riders ?? []).length && m.riders.every((r, i) => r.s === st.riders[i].s && r.side === st.riders[i].side),
            `day ${d}: the map's skateboarders are the route's (${m.riders.length})`)
        ok(m.tires.length === (st.tires ?? []).length && m.tires.every((t, i) => t.s === st.tires[i].s && t.x === st.tires[i].x),
            `day ${d}: the map's tires are the route's (${m.tires.length})`)
        ok(m.mowers.length === (st.mowers ?? []).length && m.mowers.every((m2, i) => m2.s === st.mowers[i].s && m2.x0 === st.mowers[i].x0 && m2.x1 === st.mowers[i].x1),
            `day ${d}: the map's mowers are the route's (${m.mowers.length})`)
        ok(m.cars.length === (st.cars ?? []).length && m.cars.every((c, i) => c.s === st.cars[i].s && c.x === st.cars[i].x),
            `day ${d}: the map's cars are the route's (${m.cars.length})`)
        ok(m.drunks.length === (st.drunks ?? []).length && m.drunks.every((d2, i) => d2.s === st.drunks[i].s && d2.from === st.drunks[i].from),
            `day ${d}: the map's drunkards are the route's (${m.drunks.length})`)
        ok(m.crates.length === st.crates.length && m.crates.every((c, i) => c.s === st.crates[i].s && c.x === st.crates[i].x),
            `day ${d}: the map's wrecks are the route's (${m.crates.length})`)
        ok(m.weekDays === CFG.weekDays, `day ${d}: the map carries the week's own length`)
    }
    // 2. the deal: the map's PAPERS line is the sim's own deal — the shipped
    //    contract (+6 spare, the README's "houseCount + 6"), read from the
    //    same CFG key loadStage deals with. The contract number is the pin;
    //    the CFG key is the link (the sparePapers=0 mutant dies on it).
    ok(CFG.sparePapers === 6, `the shipped deal is houseCount + 6 (CFG.sparePapers=${CFG.sparePapers})`)
    ok(routeMapFor(0).papers === STAGES[0].houseCount + 6 && routeMapFor(1).papers === STAGES[1].houseCount + 6 && routeMapFor(2).papers === STAGES[2].houseCount + 6,
        `the map's PAPERS line is the deal the sim hands (${routeMapFor(0).papers}/${routeMapFor(1).papers}/${routeMapFor(2).papers})`)
    ok(routeMapFor(0).smashCount === STAGES[0].houseCount - STAGES[0].wantCount,
        `the map's SMASH line is the non-want doors (${routeMapFor(0).smashCount})`)
    // 3. the live agreement: a fresh makeGame on each day deals the SAME
    //    papers, wants and bundles the map prints — map and ride cannot
    //    drift, because neither owns its numbers.
    for (let d = 0; d < CFG.weekDays; d++) {
        const m = routeMapFor(d)
        const g = makeGame(WEEK[d], 1, d)
        ok(g.papers === m.papers && g.houses.length === m.houses.length && g.houses.every((h, i) => h.want === m.houses[i].want && h.side === m.houses[i].side),
            `day ${d}: the fresh ride deals what the map prints (papers ${g.papers}/${m.papers}, every want aligned)`)
        ok(g.bundles.length === m.bundles.length && g.bundles.every((b, i) => b.s === m.bundles[i].s && b.x === m.bundles[i].side * CFG.bundleX),
            `day ${d}: the fresh ride stands the map's bundles (${g.bundles.length})`)
    }
    // 4. the JSX-resident rules (the source-regex idiom): the sheet has
    //    exactly TWO doors — the week's opening and a mid-week course end —
    //    and every door is gated so the demo never sees paper.
    const srcMap = readFileSync(join(HERE, '../src/games/Paperboy/index.jsx'), 'utf8')
    ok((srcMap.match(/setMode\('map'\)/g) || []).length === 2,
        `exactly two doors onto the map — startPlay and the course end (found ${(srcMap.match(/setMode\('map'\)/g) || []).length})`)
    ok(/courseThen === 'resume' && screenRef\.current === 'play'[\s\S]{0,400}setMode\('map'\)/.test(srcMap),
        'the day boundary: a mid-week course end on the player screen folds into the next day\'s map (Sunday and the demo never)')
    ok(/const rideFromMap = \(\) => \{[\s\S]{0,400}setMode\('play'\)[\s\S]{0,200}from === 'start'[\s\S]{0,200}say\(/.test(srcMap),
        'the fold hands the street back — and the Monday toast rides the fold, not the opening sweep')
    ok(/if \(sc === 'map'\) \{[\s\S]{0,300}rideFromMap\(\)/.test(srcMap),
        'the map owns its keys — Space/Enter/Z fold the sheet (onDown)')
    ok(/if \(sc === 'map'\) \{ rideFromMap\(\); return \}/.test(srcMap),
        'a tap folds the sheet too (onPointer — the phone law)')
    ok(/sc === 'over' \|\| sc === 'choose' \|\| sc === 'map'\) return/.test(srcMap),
        'the sheet rides quiet air — the wind bed stands down under it (wind)')
    ok(/screenRef\.current === 'map'\) \{ paintMap\(\); return \}/.test(srcMap),
        'the sheet replaces the street entirely (paint branch)')
    ok(/const m = routeMapFor\(mapDay\)/.test(srcMap),
        'the painter reads the map\'s data through routeMapFor — one source of truth at the paint site')
    ok(/map: screenRef\.current === 'map' \? \{ day: mapDay/.test(srcMap),
        'the probe exposes the sheet\'s vitals (day, from, note) — the harness can prove the boundary')
    console.log(`  ..    the map: ${CFG.weekDays} days named off the week, the doors/wants/bundles witnessed against makeGame, the JSX doors pinned`)
}

// ------------------------------------------------------------------ determinism ----
section('DETERMINISM')
{
    const stream = () => {
        const g = makeGame(0)
        const hs = []
        for (let t = 0; t < proven.script.length && !g.end; t++) {
            step(g, proven.script[t])
            if (t % 900 === 0) hs.push(stateHash(g))
        }
        return { hs, end: g.end, score: g.score }
    }
    const a = stream(), b = stream()
    ok(JSON.stringify(a) === JSON.stringify(b), 'two identical runs of the proven script diverged')
    ok(a.end === 'win', `the determinism run ended ${a.end}`)

    // the hash must SEE the world — and one dropped throw must change it
    const g1 = makeGame(0), g2 = makeGame(0)
    for (let t = 0; t < 130; t++) { step(g1, proven.script[t]); step(g2, proven.script[t]) }
    const h1 = stateHash(g1), h2 = stateHash(g2)
    ok(h1 === h2, 'fresh identical states hash differently')
    const g3 = makeGame(0)
    for (let t = 0; t < 130; t++) step(g3, { ...proven.script[t], throw: undefined })
    drive(g3, 300, {})
    ok(stateHash(g3) !== stateHash(g1), 'stateHash ignores deliveries')
    g2.x += 0.4
    ok(stateHash(g1) !== stateHash(g2), 'stateHash ignores the handlebars')
}

// ---------------------------------------------------------------------- coach ----
section('COACH (#10841) — door 1 keeps its window with the coach on')
{
    // The coach beat + miss-cause words live in the RENDER layer (index.jsx);
    // the sim only grew two event fields (cause, doorS). These pins prove the
    // door rule is exactly what it was — +/-16 around door 1's s, lean-gated —
    // and that the miss event names an honest cause. The coach has no runtime
    // flag: it is always on, so this IS the sim "with the coach on".
    const door1 = houseList(STAGES[0])[0]
    ok(door1.side === -1 && door1.s === 260, 'door 1 is MAPLE STREET slot 0 — the left door at s=260')
    ok(CFG.wwin === 16, 'the door window is unchanged at +/-16')
    // a side throw is judged once the paper crosses the road (~9 ticks):
    // throw, then let the flight settle (the engine pins' idiom), collecting
    // every event along the way
    const throwSettle = (g, inp) => {
        const ev = run(g, inp)
        for (let i = 0; i < 30 && g.flights.length; i++) ev.push(...run(g, {}))
        return ev
    }
    {
        // the lean gate is untouched: an unleaned throw is a flail, never a paper
        const g = makeGame(0)
        const ev = run(g, { steer: 0, throw: -1 })
        ok(ev.some((e) => e.type === 'lean') && !ev.some((e) => e.type === 'miss'), 'an unleaned throw is still a lean flail — no paper flies, no miss event')
    }
    {
        // the window edge is inclusive: the throw tick advances s by PEDAL[mid]
        // = 2, so driving to 242 puts s0 exactly on the edge (244)
        const g = makeGame(0)
        run(g, { steer: -1 }, 3)                        // x = -7.2, past LEAN=6
        drive(g, door1.s - CFG.wwin - 2, { steer: 0 })  // s = 242 exactly (mid pedal: integer s)
        const ev = throwSettle(g, { steer: 0, throw: -1 })
        ok(ev.some((e) => e.type === 'deliver' && e.s === 260), 'a throw whose s0 lands exactly on the window edge (244) still delivers on door 1')
    }
    {
        // one pedal-step short of the edge: s0 = 242 is 18px from the door
        const g = makeGame(0)
        run(g, { steer: -1 }, 3)
        drive(g, door1.s - 20, { steer: 0 })            // s = 240 -> s0 = 242
        const m = throwSettle(g, { steer: 0, throw: -1 }).find((e) => e.type === 'miss')
        ok(m && m.cause === 'early' && m.doorS === 260, 'a throw 18px short of the door misses EARLY and names door 1')
    }
    {
        // a crawl just outside the window: s0 = 243.6 is 16.4px from the door
        const g = makeGame(0)
        run(g, { steer: -1, pedal: 0 }, 3)              // s = 3.6, x = -7.2
        drive(g, 242, { steer: 0, pedal: 0 })           // s = 242.4 -> s0 = 243.6
        const m = throwSettle(g, { steer: 0, pedal: 0, throw: -1 }).find((e) => e.type === 'miss')
        ok(m && m.cause === 'early' && m.doorS === 260, 'a throw one crawl-step outside the window (s0=243.6) misses EARLY and names door 1')
    }
    {
        // 22px past the door: the nearest door on the side is behind -> late
        const g = makeGame(0)
        run(g, { steer: -1 }, 3)
        drive(g, door1.s + 20, { steer: 0 })            // s = 280 -> s0 = 282
        const m = throwSettle(g, { steer: 0, throw: -1 }).find((e) => e.type === 'miss')
        ok(m && m.cause === 'late' && m.doorS === 260, 'a throw 22px past the door misses LATE and names door 1')
    }
    {
        // the fourth honest edge: the door is in-window but already delivered
        const g = makeGame(0)
        run(g, { steer: -1 }, 3)
        drive(g, door1.s - CFG.wwin - 2, { steer: 0 })  // s = 242 -> s0 = 244: lands
        throwSettle(g, { steer: 0, throw: -1 })
        run(g, { steer: 0 }, 5)                         // s = 254, still in-window
        const m = throwSettle(g, { steer: 0, throw: -1 }).find((e) => e.type === 'miss')
        ok(m && m.cause === 'done' && m.doorS === 260, 'a second throw at a delivered door misses DONE and names door 1')
    }
}

// ------------------------------------------------- the training course ----
section('THE TRAINING COURSE (#12724)')
{
    // determinism: the same script hashes the same at every tick, and both
    // runs land on the same ending
    {
        const a = makeCourse()
        const b = makeCourse()
        let same = true
        for (let i = 0; i < 400 && !a.end && !b.end; i++) {
            const inp = { pedal: 1, steer: i % 97 === 0 ? 1 : 0, throw: i % 53 === 0 ? -1 : 0 }
            step(a, inp)
            step(b, inp)
            if (stateHash(a) !== stateHash(b)) { same = false; break }
        }
        ok(same && a.end === b.end, 'course: two identical scripts hash identically every tick')
    }

    // the launch law: grounded contact inside the band launches — once, and
    // the ride over barrier 1 (16 past the ramp) proves the hang clears it
    {
        const g = makeCourse()
        drive(g, 492, { pedal: 1 })
        const ev = run(g, { pedal: 1 }, 1)
        ok(g.ramps[0].used && g.y > 0 && ev.some((e) => e.type === 'launch'),
            'grounded contact on a ramp launches')
        const ev2 = run(g, { pedal: 1 }, 30)
        ok(g.y === 0 && g.vy === 0 && g.end === null && !ev2.some((e) => e.type === 'launch'),
            'the launch lands, does not re-fire, and clears the wall the ramp exists for')
    }

    // airborne contact does NOTHING — the law, stated negatively
    {
        const g = makeCourse()
        g.s = 1444
        g.x = -20
        g.y = 10
        g.vy = 2
        run(g, { pedal: 1 }, 1)
        ok(!g.ramps[1].used && g.events.every((e) => e.type !== 'launch'),
            'airborne contact with a ramp does not launch')
    }

    // a target is struck WITH the paper: grounded side throw, +250 a hit
    {
        const g = makeCourse()
        g.s = 298
        g.x = -20
        const ev = run(g, { throw: -1 }, 1)
        ok(g.score === 250 && g.delivered === 1 && g.targets[0].hit &&
            ev.some((e) => e.type === 'target' && e.pts === 250),
            'a side throw strikes the target for +250')
    }

    // ...and a paper released IN THE AIR strikes exactly like a grounded one
    // (the flights carry no y — the original's air rule is the geometry)
    {
        const g = makeCourse()
        g.s = 698
        g.x = 8                                // leaning right — the gate for a right throw
        g.y = 20
        g.vy = 5
        run(g, { throw: 1 }, 1)
        run(g, {}, 3)
        ok(g.score === 250 && g.targets[1].hit && g.y > 0,
            'a paper thrown from the air strikes the target too')
    }

    // a paper that strikes nothing dies at the kerb, costing nothing
    {
        const g = makeCourse()
        g.s = 298
        g.x = 8                                // a real throw: leaning right, sweeping away
        run(g, { throw: 1 }, 1)
        run(g, {}, 20)                         // then coast — one paper, no more
        ok(g.score === 0 && g.delivered === 0 && g.flights.length === 0,
            'a paper that strikes nothing dies at the kerb')
    }

    // papers are unlimited on the course — the count never moves, the hand
    // is never empty (and never Infinity: JSON snapshot/restore must work)
    {
        const g = makeCourse()
        g.x = 8
        run(g, { throw: 1 }, 5)
        const copy = JSON.parse(JSON.stringify(g))
        ok(g.papers === 0 && g.flights.length === 5 && copy.tick === 5 &&
            !g.events.some((e) => e.type === 'empty'),
            'course papers are unlimited and the state survives a JSON round trip')
    }

    // the clock: expiry ends the day and costs NO life
    {
        const g = makeCourse()
        g.timeLeft = 3
        const ev = run(g, {}, 3)
        ok(g.end === 'course-over' && g.timeLeft === 0 && g.lives === CFG.lives &&
            ev.some((e) => e.type === 'end' && e.why === 'time'),
            'the clock ending the course costs no life')
    }

    // a crash ends the day and costs NO life — crash() is never called here
    {
        const g = makeCourse()
        g.s = 1148
        g.x = 20
        const ev = run(g, {}, 1)
        ok(g.end === 'course-over' && g.lives === CFG.lives &&
            ev.some((e) => e.type === 'end' && e.why === 'crash'),
            'crashing on the course ends the day and costs no life')
    }

    // ...but ride over one (y >= h) and it is scenery
    {
        const g = makeCourse()
        g.s = 1148
        g.x = 20
        g.y = 15
        g.vy = -0.5
        run(g, {}, 2)
        ok(g.end === null, 'riding over a barrier at height is scenery')
    }

    // the finish: course-clear, and 100 points per second left (the original)
    {
        const g = makeCourse()
        g.s = COURSE.len - 2
        g.timeLeft = 600
        const ev = run(g, {}, 1)
        ok(g.end === 'course-clear' && g.win && g.score === 1000 &&
            ev.some((e) => e.type === 'clear' && e.bonus === 1000),
            'finishing clears the course and pays 100 per second left')
    }

    // THE WITNESS (slice 2): the shipped plan rides the whole course at MID
    // pedal — every target struck, both wall ramps launched, no lean, no life
    // spent — and its ending hashes to a pin, so any physics drift turns red.
    {
        const runs = [makeCourse(), makeCourse()]
        const hashes = []
        for (const g of runs) {
            const policy = makeCoursePolicy()
            for (let i = 0; i < 3000 && !g.end; i++) step(g, policy(g))
            hashes.push(stateHash(g))
        }
        const g = runs[0]
        ok(g.end === 'course-clear' && g.win && g.tick === 1600 && g.s === COURSE.len &&
            g.timeLeft === 1101 && g.score === 5550 && g.lives === CFG.lives,
            'the witness clears at tick 1600 with s=3200, 1101 left, score 5550, lives whole')
        ok(g.targets.every((t) => t.hit) && !g.events.some((e) => e.type === 'lean') &&
            g.ramps.filter((r) => r.used).map((r) => r.s).join() === '500,2900',
            'the witness strikes all 15 targets without leaning, using both wall ramps')
        // #12798: the hash re-pins — g.day joined stateHash (the week's event
        // sequence is new), the course geometry itself never moved: same
        // tick-1600 clear, same score, the pin only carries the new field.
        ok(hashes[0] === hashes[1] && hashes[0] === '8852f7d5',
            'the witness is deterministic and pins its ending hash')
    }
}

// ------------------------------------------------ the demo rides (slice 4) ----
section('THE DEMO RIDES THE COURSE (#12724 slice 4)')
{
    // The attract demo's finale is the course ride — the same witness line
    // pinned above and the WATCH seat rides. The handoff lives in index.jsx
    // (JSX-resident logic — the source-regex idiom), so these pins check the
    // rules the sim cannot see; the ride itself IS the witness pin above.
    const src = readFileSync(join(HERE, '../src/games/Paperboy/index.jsx'), 'utf8')

    // 1. the handoff: attract + SUNDAY stageclear + no course already riding,
    //    and exactly one demo handoff site — #12798: the demo rides the course
    //    once per WEEK loop (mid-week clears keep the banner-only behaviour),
    //    and a mid-week handoff owes no win (routeG.end null)
    ok(/screenRef\.current === 'attract' && e\.day === CFG\.weekDays - 1 && !cg/.test(src),
        'the demo handoff is gated on attract + the Sunday stageclear + no course already riding')
    ok((src.match(/enterCourse\(e\.si, e\.day, 'DEMO RIDE · THE TRAINING COURSE', true\)/g) || []).length === 1,
        'there is exactly one demo handoff site — the loop rides the course once')

    // 2. tickDemo's cg guard MUST precede the loop reset: demoAt sits at the
    //    script's end when the handoff fires, and the reset would destroy the
    //    ride on the very next tick
    const tick = src.indexOf('const tickDemo')
    const guard = src.indexOf('if (cg) { doSim(coursePolicy(cg)); return }', tick)
    const reset = src.indexOf('demoAt >= run.script.length', tick)
    ok(tick >= 0 && guard > tick && reset > guard,
        'tickDemo guards cg BEFORE the demo-loop reset — the ride cannot be destroyed by the tick that handed it the course')

    // 3. the demo's course end hands the loop back inside the end handler:
    //    gs is a fresh route BEFORE doSim's end check runs — no finish(), no
    //    over screen, the demo never ends
    const demoEnd = src.indexOf("if (courseThen === 'demo')")
    const demoReset = src.indexOf('gs = makeGame(0); demoAt = 0', demoEnd)
    ok(demoEnd >= 0 && demoReset > demoEnd && demoReset - demoEnd < 1500,
        "the demo's course end resets the loop (gs = makeGame(0), demoAt = 0) inside the end handler")

    // 4. the attract win sweep yields to the course ride — the stageclear
    //    above already swapped gs, so the demo's ending is the course, not
    //    the over screen
    ok(/else if \(!cg\) audioController\.playSweep\(500, 1800/.test(src),
        'the attract win sweep yields to the course ride')

    // 5. the bed swaps with the ride — and music() must not read STAGES[gs.si]
    //    (si is -1 on the course) while it plays
    ok(/sc === 'attract'\) want = cg \? 'paperboyCourse' : BEDS/.test(src),
        "the demo's course ride swaps the bed to paperboyCourse")

    // 6. the WATCH course seat: fresh = within grace AND before the first
    //    release point AND undriven — the same rule on the pill (the Y gate
    //    and the mirror, two sites, one truth)
    ok((src.match(/cg\.tick <= SEAT_GRACE && cg\.s < COURSE_PLAN\[0\]\.throwS && !courseDrove/g) || []).length === 2,
        'the course seat rule (grace, witness line intact, undriven) appears exactly twice — the Y gate and the pill mirror')
    ok(/if \(cg\) coursePolicy = makeCoursePolicy\(\)/.test(src),
        'the seat makes a fresh witness line')

    // 7. the seat's honesty: the first release point sits inside the grace
    //    window at MID pedal — a seat can never outlive the plan's first door
    //    (at mash pedal it is well past ramp 1, where the wall waits)
    ok(COURSE_PLAN[0].throwS / PEDAL[1] < 180,
        'the first release point sits inside the seat grace at MID — the s condition is the honest bound')
}

// ------------------------------------------------------- the street choice ----
section('THE STREET CHOICE (#12774) — one pay rule, three streets')
{
    // 1. the manual's opening rule: three streets, ×1/×2/×3, EASY first so
    //    the default (any key from attract) pays at face value
    ok(STREETS.length === 3, `STREETS has ${STREETS.length} streets — the manual's three`)
    ok(STREETS.map((s) => s.mult).join() === '1,2,3', `the multipliers run 1,2,3 in order: ${STREETS.map((s) => s.mult).join()}`)
    ok(STREETS[0].mult === 1 && STREETS[0].name === 'EASY STREET', 'EASY STREET is the default — ×1, face value')
    ok(STREETS.every((s) => s.name && s.short && s.blurb), 'every street carries name, short chip and blurb')

    // 2. the ONE rule at every money site: the same proven script at ×1 and ×3
    //    pays exactly 3× — same event sequence (the street touches money,
    //    never physics), every pts/amt/bonus tripled, score and ledgers tripled
    {
        const replay = (mult) => {
            const g = makeGame(0, mult)
            const ev = []
            let t = 0
            while (!g.end && t < proven.script.length + 400) {
                step(g, proven.script[t] || {})
                for (const e of g.events) ev.push(e)
                g.events.length = 0
                t++
            }
            return { g, ev }
        }
        const a = replay(1), b = replay(3)
        ok(a.g.end === 'win' && b.g.end === 'win', `both streets win the proven run (×1 ${a.g.end}, ×3 ${b.g.end})`)
        ok(a.ev.length === b.ev.length && a.ev.every((e, i) => e.type === b.ev[i].type),
            'the street changes the price, never the physics — identical event sequence at ×1 and ×3')
        let priced = 0, tripled = true
        for (let i = 0; i < a.ev.length; i++) {
            const ea = a.ev[i], eb = b.ev[i]
            for (const k of ['pts', 'amt', 'bonus']) {
                if (typeof ea[k] !== 'number') continue
                priced++
                if (eb[k] !== ea[k] * 3) tripled = false
            }
        }
        ok(priced >= 30 && tripled, `every priced event triples — ${priced} events checked (deliver/break/tip/stageclear)`)
        ok(b.g.score === a.g.score * 3, `the score triples: ${a.g.score} -> ${b.g.score}`)
        ok(b.g.tips === a.g.tips * 3 && b.g.breakage === a.g.breakage * 3, 'the tip and breakage ledgers ride the street too')
        ok(b.g.subs === a.g.subs, 'subscriptions are a count, not money — the street never inflates them')
        console.log(`  ..    ×1 ${a.g.score} pts / ×3 ${b.g.score} pts on the same ${a.ev.length}-event run`)
    }

    // 3. the tip site on its own (the replay may scoop few bills): a landed
    //    bill pays ×3 on the Hard Way and lands in the tips ledger
    {
        const g = makeGame(0, 3)
        g.bills.push({ s: g.s + 8, x: g.x, amt: 50, t0: g.tick - CFG.billFly })
        const ev = run(g, {}, 4)
        const tip = ev.find((e) => e.type === 'tip')
        ok(tip && tip.amt === 150 && g.tips === 150,
            `a $50 bill pays ×3 on the Hard Way: amt ${tip && tip.amt}, ledger ${g.tips}`)
    }

    // 4. the course pays at the street too: the target and the clock's change
    {
        const g = makeCourse(3)
        g.s = 298
        g.x = -20
        const ev = run(g, { throw: -1 }, 1)
        ok(g.score === 750 && ev.some((e) => e.type === 'target' && e.pts === 750),
            'a course target pays ×3 (250 -> 750) on the Hard Way')
    }
    {
        const g = makeCourse(3)
        g.s = COURSE.len - 1
        g.timeLeft = 125 // floor(125/60) = 2 seconds of change -> 100 x 2 x 3
        const ev = run(g, { pedal: 1 }, 1)
        const cl = ev.find((e) => e.type === 'clear')
        ok(g.end === 'course-clear' && cl && cl.bonus === 600,
            `the finish pays the clock's change at ×3: bonus ${cl && cl.bonus} (100 x 2 x 3)`)
    }

    // 5. the scene law lives in the JSX: attract's any-key rides ×1 straight
    //    into play (paperplay's KeyZ->play law), only C opens the choose
    //    scene, the course and a DEV stage jump keep the run's street
    const jsx = readFileSync(join(HERE, '../src/games/Paperboy/index.jsx'), 'utf8')
    ok(/const startPlay = \(mult = 1\)/.test(jsx), 'startPlay defaults to ×1 — the default-open street')
    ok(/if \(code === 'KeyC'\) \{ openChoose\(\); return \} startPlay\(\); return \}/.test(jsx),
        'attract: any key rides ×1 into play; only C opens the choose scene')
    ok(/makeCourse\(routeG\.mult\)/.test(jsx), "the course carries the route's street")
    ok(/makeGame\(opts\.si, gs\.mult\)/.test(jsx), "a DEV stage jump keeps the run's street")
    ok(/sc === 'over' \|\| sc === 'choose'/.test(jsx), 'the choose scene rides quiet air (the wind yields)')
    const chooseAt = jsx.indexOf("if (sc === 'choose')")
    const pauseAt = jsx.indexOf("if (code === 'Question')")
    ok(chooseAt >= 0 && chooseAt < pauseAt, 'the choose scene owns its keys BEFORE the pause toggle — ? cannot freeze a menu')
    ok(/data-choose-street="1"/.test(jsx) && /data-street=\{st\.name\}/.test(jsx),
        'the choose UI is tap-reachable: the CHOOSE STREET button and tappable street rows')
}

// ------------------------------------------------------------------ mutations ----
if (MUT) {
    section('MUTATIONS — each MUST turn an honest probe red')

    const mut = (name, patch, probe) => {
        const base = probe()
        ok(base === true, `mutation harness broken: baseline for '${name}' is not true (${base})`)
        const save = {}
        for (const k of Object.keys(patch)) save[k] = CFG[k]
        Object.assign(CFG, patch)
        const v = probe()
        Object.assign(CFG, save)
        console.log(`  mut ${name}: ${v === true ? 'SURVIVED (BAD)' : 'caught by a probe'}`)
        ok(v !== true, `${name} SURVIVED — a check stopped touching this rule`)
    }

    // 1. the lean gate off — throwing the wrong way becomes free
    mut('leanGate=false (no lean required)', { leanGate: false }, () => {
        const g = makeGame(0)
        const h0 = houseList(STAGES[0])[0]
        drive(g, h0.s - 4, {})
        g.x = 0
        const ev = run(g, { throw: -1 })
        return ev.some((e) => e.type === 'lean')
    })

    // 2. dogs stop lunging — the dog lane becomes a decoration
    mut('dogLunge=false (kerb potatoes)', { dogLunge: false }, () => {
        const d = STAGES[0].dogs[0]
        const g = makeGame(0)
        g.x = 25
        drive(g, d.s0 + 12, {})
        return g.lives < CFG.lives
    })

    // 3. the sweeper only touches, never closes — the nose-chase kill dies
    mut('carSweep=false (carts become paddle-boards)', { carSweep: false }, () => {
        const g = makeGame(1)
        const c = g.crossings[0]
        drive(g, c.s - 8, {})
        c.launched.length = 0
        c.nextL = g.tick + 300
        g.x = 30
        c.launched.push(g.tick - 25)
        g.events.length = 0
        const ev = run(g, {}, 2)
        return ev.some((e) => e.type === 'crash' && e.what === 'cart')
    })

    // 4. crashes stop costing the streak — combo farming lives inside wreckage
    mut('crashReset=false (the streak survives a wreck)', { crashReset: false }, () => {
        const g = makeGame(1)
        const c = STAGES[1].crates[1]
        g.streak = 4
        g.x = c.x
        driveCollect(g, c.s + 4, {})
        return g.streak === 0
    })

    // 5. WITNESS INTEGRITY: physics off the grid — a DP that still claimed
    //    victory here would be lying (its reachable set assumes 3 slots per
    //    tick; the sim now moves 0.3). The replay witness MUST catch it.
    //    (A CONSISTENT slow-steer world genuinely stays clearable — that is
    //    slack, not a bug; this mutant breaks DP-vs-sim agreement instead.)
    mut('steer 2.4 -> 0.3 (DP/witness agreement)', { steer: 0.3 }, () => {
        const r = solveGame({})
        return r.ok && r.delivered === r.wantTotal && r.crashes === 0
    })

    // 6. door windows slashed to 8 — the slack rule's OWN boundary stops
    //    landing. The slack section solves at CFG.wwin - 4 = 12, so a throw
    //    12px out of centre is the boundary the shipped window (16) carries:
    //    it must deliver under 16 and miss under 8. (#12798 re-mark: the old
    //    solver-slack probe was caught by the t0 phase bug, not by the window
    //    law — the DP threads ±4px doors honestly, so the window's VALUE is
    //    the law this mutant exists to protect.)
    mut('wwin 16 -> 8 (two-tick doors)', { wwin: 8 }, () => {
        const g = makeGame(0)
        const h0 = houseList(STAGES[0])[0]
        drive(g, h0.s - 12, {})            // s lands in [h0.s-12, h0.s-10): the slack rule's edge
        g.x = -20
        run(g, { throw: -1 })
        for (let i = 0; i < 30 && g.flights.length; i++) run(g, {})
        return g.delivered === 1
    })

    // 7. the want layer pays nothing — want-houses deliver but never convert,
    //    no bill is thrown, the economy is a decoration (the #10816 find)
    mut('subEcon=false (the want layer is scenery)', { subEcon: false }, () => {
        const g = makeGame(0)
        const h0 = houseList(STAGES[0]).find((h) => h.want)
        drive(g, h0.s - 4, {})
        g.x = h0.side * 20
        run(g, { throw: h0.side }, 12)
        return g.subs === 1 && g.bills.length === 1 && g.score === 150
    })

    // 8. the breakage layer pays nothing — smashing a non-subscriber's window
    //    becomes pure waste again (the #12718 scout find, re-broken on purpose)
    mut('breakPts=0 (the smash is scenery)', { breakPts: 0 }, () => {
        const g = makeGame(0)
        const nw = houseList(STAGES[0]).find((h) => !h.want)
        drive(g, nw.s - 8, {})
        g.x = nw.side * 20
        run(g, { throw: nw.side }, 12)
        return g.broken === 1 && g.breakage === 75 && g.score === 75
    })

    // 9. course targets pay nothing — the hit registers but the score does not
    mut('targetPts 250 -> 0 (targets are scenery)', { targetPts: 0 }, () => {
        const g = makeCourse()
        g.s = 298
        g.x = -20
        run(g, { throw: -1 }, 1)
        return g.score === 250 && g.delivered === 1
    })

    // 10. gravity quadrupled — the ramp's hang is too short to clear the wall
    //    it exists for, and the honest probe (launch and ride past 530) goes red
    mut('grav 0.5 -> 2.0 (the ramp cannot clear its wall)', { grav: 2.0 }, () => {
        const g = makeCourse()
        drive(g, 492, { pedal: 1 })
        run(g, { pedal: 1 }, 40)
        return g.end === null && g.s > 530
    })

    // 11. the same gravity under the WITNESS LINE — the demo ride and the
    //     WATCH seat ride this exact line (#12724 slice 4): if the line
    //     cannot ride, the showpiece cannot ship
    mut('grav 0.5 -> 2.0 (the witness line cannot ride the course)', { grav: 2.0 }, () => {
        const g = makeCourse()
        const policy = makeCoursePolicy()
        for (let i = 0; i < 3000 && !g.end; i++) step(g, policy(g))
        return g.end === 'course-clear' && g.score === 5550
    })

    // 12. the grab band collapses — the bundles stand on the walk but riding
    //     over one collects nothing (the resupply is scenery again, the #12763
    //     gap re-broken on purpose)
    mut('bundleGrabS 12 -> 0 (the resupply is scenery)', { bundleGrabS: 0 }, () => {
        const st = STAGES[0]
        const b = st.bundles[0]
        const g = makeGame(0)
        g.papers = 3
        g.x = b.side * CFG.bundleX
        const ev = driveCollect(g, b.s + 20, {})
        return ev.some((e) => e.type === 'bundle') && g.papers === st.houseCount + CFG.sparePapers
    })

    // 13. the pay multiplier off — the Hard Way pays like Easy Street (the
    //     street choice becomes scenery; #12774's whole rule in one CFG key)
    mut('payMult=false (the street choice is scenery)', { payMult: false }, () => {
        const g = makeCourse(3)
        g.s = 298
        g.x = -20
        run(g, { throw: -1 }, 1)
        return g.score === 750
    })

    // 14. #12798: a six-day week — the run ends on SATURDAY and Sunday never
    //     comes. The week walk turns red: six clears, the win on day 5.
    mut('weekDays=6 (the week ends on Saturday)', { weekDays: 6 }, () => {
        const g = makeGame(0)
        const daySeq = []
        let guard = 0
        while (!g.end && guard++ < 60000) {
            g.inv = 1e9
            step(g, {})
            for (const e of g.events) if (e.type === 'stageclear') daySeq.push(e.day)
            g.events.length = 0
        }
        return g.end === 'win' && g.day === 6 && daySeq.length === 7
    })

    // 15. #12798: Sunday is no heavier — the original's Sunday rule (heavier
    //     papers that fly slower) loses its last day's character when the
    //     Sunday flight equals the week's normal PAPERSPD. The comparison red.
    mut('paperSpdSun=PAPERSPD (Sunday flies like any other day)', { paperSpdSun: PAPERSPD }, () => {
        const flight = (day) => {
            const g = makeGame(0, 1, day)
            g.inv = 1e9
            const h0 = houseList(STAGES[WEEK[day]])[0]
            let gd = 0
            while (g.s < h0.s - 8 && gd++ < 5000) step(g, {})
            g.x = -20
            step(g, { throw: -1 })
            let n = 0
            while (g.flights.length && n < 300) { step(g, {}); n++ }
            return n
        }
        return flight(6) > flight(0)
    })

    // 16. #12807: the map's PAPERS line lies about the stack — the deal's
    //     spare zeroed while the sheet still promises the shipped +6. The
    //     pin reads CFG live and keeps the contract number: red.
    mut('sparePapers=0 (the map lies about the stack)', { sparePapers: 0 }, () => {
        return routeMapFor(0).papers === STAGES[0].houseCount + 6
    })

    // 17. #12827 gap 2: the mailbox window swallows the door window — the
    //     box steals the door's throw (the delivery comes back mb-flagged at
    //     the box price). The window law is an EXTENSION, not a replacement:
    //     the door must stay the door.
    mut('mbOff=0 (the mailbox swallows the door)', { mbOff: 0 }, () => {
        const h0 = houseList(STAGES[0])[0]
        const g = makeGame(0)
        drive(g, h0.s - 8, {})
        g.x = h0.side * 20
        const ev = run(g, { throw: h0.side })
        for (let i = 0; i < 30 && g.flights.length; i++) ev.push(...run(g, {}))
        const d = ev.find((e) => e.type === 'deliver')
        return !!d && !d.mb
    })

    // 18. #12827 gap 1: the skateboarder stops rolling — the trigger becomes
    //     curb scenery, the kid waits at the kerb forever and the sweep lane is
    //     a decoration no boy ever pays for
    mut('riderRoll=false (kerb potatoes)', { riderRoll: false }, () => {
        const r = STAGES[0].riders[0]
        const g = makeGame(0)
        g.s = r.s - 60
        g.x = 0
        g.inv = 0
        drive(g, r.s + 40, {})
        return g.lives < CFG.lives
    })

    // 19. #12827: the tire stops rolling — with tireRoll off it never enters
    //     the world at all (the collision guards on tC), so a boy parked in its
    //     lane pedals past a hole in the hill and pays nothing
    mut('tireRoll=false (the hill keeps its tire)', { tireRoll: false }, () => {
        const t = STAGES[2].tires[0]
        const g = makeGame(2)
        g.s = t.s - 60
        g.x = t.x
        g.inv = 0
        drive(g, t.s + 160, {})
        return g.lives < CFG.lives
    })

    // 20. #12827 family four: the mower stops mowing — with mowerMow off the
    //     band is inert scenery (no events, no collision), so a boy crawling
    //     through the machine's own lane pays nothing
    mut('mowerMow=false (the street keeps its mower)', { mowerMow: false }, () => {
        const m = STAGES[0].mowers[0]
        const g = makeGame(0)
        g.s = m.s - 40
        g.x = mowerX(m, 34)
        g.inv = 0
        drive(g, m.s + 40, { pedal: 0 })
        return g.lives < CFG.lives
    })

    // 21. #12827 family five: the car stops driving — with autoDrive off the
    //     hill keeps its car as inert scenery (no horn, no collision), so a
    //     boy parked in the car's own lane pays nothing
    mut('autoDrive=false (the hill keeps its car)', { autoDrive: false }, () => {
        const c = STAGES[2].cars[0]
        const g = makeGame(2)
        g.s = c.s - 60
        g.x = c.x
        g.inv = 0
        drive(g, c.s + 160, {})
        return g.lives < CFG.lives
    })
    // 22. #12827 family six: the drunkard stops staggering — with drunkWander
    //     off he never commits even INSIDE the s-window, so the collision
    //     guard's tC read keeps him scenery (the dormant law IS that guard)
    mut('drunkWander=false (the kerb keeps its drunkard)', { drunkWander: false }, () => {
        const d = STAGES[0].drunks[0]
        const g = makeGame(0)
        g.s = d.s - CFG.drunkLead - 5
        g.x = 0
        g.inv = 99999
        drive(g, d.s + 60, {})
        return g.drunks[0].tC !== null
    })
}

console.log(`\npapercheck: ${pass}/${pass + fails.length} checks passed${fails.length ? `  — ${fails.length} FAILED` : '  — OK'}`)
fails.forEach((f) => console.log(`  FAIL  ${f}`))
process.exit(fails.length ? 1 : 0)
