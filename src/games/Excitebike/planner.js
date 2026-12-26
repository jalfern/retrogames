// EXCITEBIKE — the autopilot. The attract demo is this file's output replayed
// tick-for-tick, and scripts/excitecheck.mjs grades the SAME call, so the
// demo you watch is the proof, not a story about the proof.
//
// Every decision is made by ROLLING THE REAL SIM forward (the Spy Hunter
// lesson: a hand-drawn "threat ring" lost to the real box twice). On the
// ground it picks the candidate that carries the bike farthest in ~45 ticks
// while dodging crashes, stalls and cooked engines; in the air it picks the
// lean (nose up / neutral / nose down) that survives the landing. Nothing is
// hard-coded to a specific ramp — it discovers the jumps by driving them.

import { makeGame, step, CFG } from './sim.js'
import { LAP, groundY, featureAt, track } from './levels.js'

const H = 48                    // lookahead, ticks
const EVERY = 2                 // replan every N ticks (odd ticks are carried)

// score a rollout: how far it got, minus every way the course hurts you.
function score(g) {
    let s = g.total
    if (g.crash > 0) s -= 14000
    if (g.stall > 0) s -= 9000
    if (g.hot) s -= 40
    s -= g.heat * 3
    s += g.score * 0.05            // #2391: booked points (boosts, flybys) count a little
    if (g.end === 'win') s += 999999
    if (g.end === 'time') s -= 888888
    return s
}

// is there a launch (convex lip or up-step) within d px ahead?
function lipAhead(tr, x, span) {
    for (let d = 6; d < span; d += 4) {
        const here = groundY(tr.ground, x + d)
        const after = groundY(tr.ground, x + d + 8)
        if (here - groundY(tr.ground, x + d - 6) > 3 && here - after > 5) return d
    }
    return -1
}

// #11316: a wall-like face AHEAD (an 8px window rising more than 8px — slope
// > 1, a geometry no shipped course carries) — the ground sweep's trigger.
// #11334: the scan reaches 400px and returns the GAP, not a bool: the horizon
// must SEE the face, or an immediate hop that lands short of it scores clean
// inside the window and dooms the run at the face. 400px is still far beyond
// any geometry a shipped course carries (measured max window rise 5.51 across
// all six tracks, full length + seam), so the gate never fires there.
function wallFaceAhead(tr, x) {
    for (let d = 8; d < 400; d += 4) {
        if (groundY(tr.ground, x + d + 4) - groundY(tr.ground, x + d - 4) > 8) return d
    }
    return -1
}

// #11334: a wall ZONE — wall-like geometry near or ahead: an 8px window
// rising more than 8px (slope > 1). The forward half is #11316's wallAhead
// scan; the behind half catches the bike already over the face — mid-arc the
// face slides under the bike and the forward-only scan goes false at the
// exact moment the float is still needed. No shipped course carries ANY
// window over 8px (measured: max 5.51 across all six tracks), so the gate
// never fires there and the byte-pins stay honest.
function wallZone(tr, x) {
    for (let d = -40; d < 220; d += 4) {
        if (groundY(tr.ground, x + d + 4) - groundY(tr.ground, x + d - 4) > 8) return true
    }
    return false
}

// decide one input for a given live state (also drives DebugKit's PROGNOSIS)
export function decide(g, mem) {
    const tr = track(g.track)
    const x = g.x
    const band = featureAt(tr, x)
    const inp = { g: false, b: false, u: false, d: false, j: false, l: false, r: false }

    if (g.crash > 0 || g.stall > 0) { inp.j = (mem.pump = (mem.pump + 1) % 2) === 0; return inp }

    if (g.air) {
        // pick the lean that survives the landing: roll the real sim forward
        // until the bike TOUCHES DOWN (a rollout that ends mid-air scores a
        // crash that happens two ticks later as a win — that is how nose-down
        // landings crept into the demo), then prefer the calmest survival.
        //
        // #11334 — two wall-zone additions, both gated on wallZone() (an 8px
        // window rising >8px near or ahead; no shipped course carries one, so
        // the byte-pins never see the gate open):
        // (a) a FLOAT candidate per lean — holding the jump button weakens
        //     gravity through the rise (the arcade's own "hold for float",
        //     the attract copy teaches it), and a float arc outflies the face
        //     that dooms a tap arc: a tap hop from a scrubbed arrival speed
        //     lands ON the face, where every legal lean snaps its pitch to
        //     the face slope and dies rolling off the crest edge; the float
        //     arc lands past it, on the back slope or the flat beyond.
        // (b) the rollout does not stop at the first touchdown — on a wall
        //     crest the nose-high bike rolls off the edge onto the back
        //     slope and the landing law re-reads against a slope the bike
        //     never chose, so the gas-past-touchdown verdict is part of the
        //     score. A float arc can outfly the 70-tick cap, so it rolls on
        //     (same inputs) until it actually touches down — an unproven
        //     landing must not score a win.
        const zone = wallZone(tr, g.x)
        let best = null
        for (const lean of ['u', 'n', 'd']) {
            for (const hold of zone ? [true, false] : [false]) {
                const c = structuredClone(g)
                const air = { u: lean === 'u', d: lean === 'd', j: hold }
                for (let k = 0; k < 70 && c.air && !c.crash && !c.end; k++) step(c, air)
                if (zone && c.air && !c.crash && !c.end) {
                    for (let k = 0; k < 50 && c.air && !c.crash && !c.end; k++) step(c, air)
                }
                // #11334: a rollout that RUNS THE RACE OUT is the best outcome,
                // not a bad one — the old rule lumped a finish-line win with a
                // timeout, so near the line every candidate tied at -1e6 and the
                // arbitrary first pick (nose-up) rode the pitch up into an endo
                // at the seam. Win = 2e6 (score() on the ground already calls it
                // +999999); timeout stays -1e6.
                let s = c.crash > 0 ? -1e6 : c.end === 'win' ? 2e6 : c.end ? -1e6 : 1e6 - Math.abs(c.pitch)
                if (zone && !c.air && c.crash === 0 && !c.end) {
                    const e = structuredClone(c)
                    for (let k = 0; k < 40 && !e.crash && !e.end; k++) step(e, { g: true })
                    s = e.crash > 0 ? -1e6 : e.end === 'win' ? 2e6 : e.end ? -1e6 : 1e6 - Math.abs(e.pitch)
                }
                if (best === null || s > best.s) best = { lean, hold, s }
            }
        }
        inp.u = best.lean === 'u'; inp.d = best.lean === 'd'; inp.j = best.hold === true
        return inp
    }

    // on the ground: pump mud/water with a tapped jump
    if (band && (band.kind === 'mud' || band.kind === 'water')) {
        inp.g = g.v < CFG.boostV
        inp.j = (mem.pump = (mem.pump + 1) % 2) === 0
        return inp
    }

    // otherwise choose among gas / gas+brake-before-a-climb / jump-now.
    // The horizon stretches when the bike is slow: a fixed 48-tick look at
    // walking speed ends BEFORE the wall, and the rollout can neither see
    // the slam it must avoid nor the acceleration that clears it. The
    // lesson from the harness: trust the rollout — a smuggled preference
    // ("nudge it to hop when a lip is near") manufactured a trap where the
    // bike hopped impotently in front of the wall forever.
    const Hh = Math.max(H, Math.round(150 / Math.max(1.2, g.v)) + 26)
    // #2391: a downed rival BLOCKS the lane (wrecks are solid). At the normal
    // horizon the slam looks inevitable and the least-bad candidate still eats
    // it; stretched past the remount, the rollout genuinely sees "brake, wait
    // for the rider to walk the bike back, ride on" — and that wins on points.
    let Hw = Hh
    let solidAhead = false
    for (const r of g.rivals) {
        const gap = r.d - g.total
        if (r.down > 0 && gap > 0 && gap < 360) { Hw = Math.max(Hw, r.down + 60); solidAhead = true }
    }
    // #11334: a wall-like face ahead stretches the horizon past it (+50 ticks
    // of runway after contact): the rollout then sees the slam an immediate
    // hop earns by landing short, and the sweep's DELAYED float takeoff — the
    // one candidate that outflies the face — is the survivor that wins on
    // points. The answer this tick stays plain gas; as the gap shrinks the
    // float-now candidate takes over once its own arc clears. Exactly the
    // #2391 wreck pattern: stretch past it, and the rollout genuinely sees.
    const wallGap = wallFaceAhead(tr, x)
    const wallAhead = wallGap >= 0
    if (wallAhead) Hw = Math.min(200, Math.max(Hw, Math.round(wallGap / Math.max(1.2, g.v)) + 50))
    const lip = lipAhead(tr, x, 60)
    void lip
    const opts = []
    opts.push({ g: true })
    opts.push({ g: true, j: true })                       // hop now
    // #11334: with a wall face ahead the hop candidate also gets a FLOAT
    // variant — the jump button stays held through the rise (the arcade's own
    // float, the air branch keeps it held in the real run behind the same
    // gate), and the rollout scores the float ARC, not the tap arc that lands
    // on the face and dies rolling off the crest. Gated on the long-range
    // scan: the float-now candidate must exist before the face is 216px away,
    // or a terrain pop between here and the face eats the launch window.
    if (wallAhead) opts.push({ g: true, j: true, f: true })
    if (g.v > CFG.maxHigh * 0.7) opts.push({ g: true, b: true })   // lift off the gas into heat
    if (solidAhead) opts.push({ b: true })                // #2391: coast to a stop before the wreck
    // #2457: the line is a lever now. When a body is in range, the rollout
    // can also choose to STEER — a cross-line pass costs nothing, while the
    // same-line creep pays rub bites. The planner discovers the open lane
    // through the real sim, exactly like it discovered the hops.
    const nearAhead = CFG.laneK && g.rivals.some((r) => r.d - g.total > 4 && r.d - g.total < 180)
    if (nearAhead) {
        opts.push({ g: true, l: true })                   // pull out to the far line
        opts.push({ g: true, r: true })                   // back to the near line
    }
    const cand = opts.map((o) => ({ ...inp, ...o }))
    let best = null
    for (const c of cand) {
        const st = structuredClone(g)
        for (let k = 0; k < Hw; k++) {
            // f: held through the rollout — jEdge fires the hop on k=0, the
            // hold floats the rise; the sim ignores the extra key, but the
            // recorded script must not carry it (best.inp strips f)
            step(st, { ...c, j: c.f ? true : k === 0 && c.j })
            if (st.end) break
        }
        const s = score(st)
        if (best === null || s > best.s) best = { s, inp: c.f ? { g: c.g, j: c.j } : c }
    }
    // #11316: a wall-like face ahead (an 8px window rising more than 8px —
    // slope > 1, a geometry no shipped course carries) gets the wreck's
    // delayed-takeoff sweep: the rollout LEARNS the launch point (gas for d,
    // then hop) instead of weak-hopping forever in front of a face no
    // grounded candidate can ride — the engine's pitch law noses a grounded
    // bike into anything steeper than it can track. As the gap shrinks the
    // sweep converges onto the immediate hop, exactly like #2391's wrecks.
    // #2391: "hop NOW" only flies over a wreck if the geometry lines up at
    // this exact tick. Sweep delayed takeoffs (gas for k, then hop) so the
    // rollout LEARNS the launch point — the FLYBY then beats braking to a
    // full stop in front of the pack. The answer this tick stays plain gas;
    // as the gap shrinks the sweep converges onto the immediate hop.
    // #11334: with a wall face ahead the sweep also learns FLOAT takeoffs (j
    // held through the rise) — a tap arc from a scrubbed arrival lands ON the
    // face, where every legal lean snaps to the face slope and dies; the
    // float arc outflies it. The air branch keeps the button held in the
    // real run (same gate family), so the rollout's arc is the arc that flies.
    if ((solidAhead || wallAhead) && !g.air) {
        const holds = wallAhead ? [false, true] : [false]
        for (const hold of holds) {
            for (let d = 4; d <= 52; d += 4) {
                const st = structuredClone(g)
                for (let k = 0; k < Hw; k++) {
                    step(st, { g: true, j: hold ? k >= d : k === d })
                    if (st.end) break
                }
                const s = score(st)
                if (best === null || s > best.s) best = { s, inp: { ...inp, g: true } }
            }
        }
    }
    return best.inp
}

// roll a full race with the autopilot, recording the input script.
// opts pass straight through to makeGame so the slack rule can tax it:
// { laps, clock, bonusTax, mudTax, heatTax, gear }.
export function plan(opts = {}) {
    const g = makeGame(opts.track || 0, opts)
    const script = []
    const mem = { pump: 0 }
    const receipts = { crashes: 0, stalls: 0, airs: 0, boosts: 0, pumps: 0 }
    const onEvent = opts.onEvent || (() => {})
    let guard = 0
    const maxTicks = (opts.maxTicks || 12000)
    const keep = opts.record !== false

    while (!g.end && guard++ < maxTicks) {
        // the countdown is scripted empty; inputs start at GO
        if (g.count > 0) { const i = {}; script.push(i); step(g, i); continue }
        const inp = (g.tick % EVERY === 0) ? decide(g, mem) : (keep ? script[script.length - 1] : {})
        if (keep) script.push(inp)
        const wasAir = g.air
        step(g, inp)
        for (const e of g.events) {
            if (e.type === 'crash') receipts.crashes++
            else if (e.type === 'stall') receipts.stalls++
            else if (e.type === 'air') receipts.airs++
            else if (e.type === 'boost') receipts.boosts++
            onEvent(e)
        }
        if (inp.j && wasAir === false && g.pumpT > 0) receipts.pumps++
        g.events.length = 0
    }
    if (keep) while (keep && script.length < g.tick) script.push({})

    return {
        ok: g.end === 'win' && g.rank === 1,
        rank: g.rank,
        end: g.end,
        ticks: g.tick,
        game: g,
        script,
        receipts,
    }
}
