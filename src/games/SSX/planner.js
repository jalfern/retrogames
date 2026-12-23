// SSX — planner.js : the autopilot. It IS the CPU field (sim.js asks it for
// every rider input, every tick), it drives the attract demo, and it is the
// witness scripts/ssxcheck.mjs uses to prove each heat is winnable — and still
// winnable at a 0.75x trick economy (the slack rule). No DOM, no Math.random;
// the constants mirror sim.js CFG and the harness pins that they agree.

import { segAt, terrainY, DS } from './course.js'

// pace and skill per CPU seat (seat 1 = front of the grid, the quickest)
// #10216: the ladder rides the field's top up toward the player's pace. The old
// [0.88..0.76] capped every seat 12-24% under the player's top, so the field
// dissolved at the line: 5 of 6 riders DNF'd every heat, 257-629 m short at the
// player's crossing, and the standings read scenery (round-14 scout, #10190 —
// the deficit was pace-and-crash debt, not meter economics). The SPREAD is
// unchanged — the seats keep their order and the #791 missChance law rides the
// same gaps between them — so the field stays error-prone and the champion
// laws hold: the autopilot still wins every heat on seed 0 (standings 30) and
// both rotations' tournaments at the 0.75x slack economy. The front seats now
// arrive inside the #7764 ride-out window and contest the line; the back of
// the field classifies by progress, tight, instead of adrift.
export const PACE = [0.95, 0.92, 0.89, 0.86, 0.83]
export const SKILL = [0.92, 0.78, 0.72, 0.62, 0.55]

// #791 seeded miss rate: the field is error-prone, not just pace-limited.
// A seat takes a wipeout on landing with missChance(skill, pace) — slower and
// less skilled seats fall more often — so places change hands. The roll rides
// the LCG seeded into g._rs (sim.js makeGame), so every crash is replayable.
export const MISS = { base: 0.55, paceK: 0.6 }
export const missChance = (skill, pace) => MISS.base * (1 - skill) * (1 + MISS.paceK * (PACE[0] - pace))

const roll = (g) => { g._rs = (Math.imul(g._rs, 1664525) + 1013904223) >>> 0; return g._rs / 4294967296 }

// sim.js calls this at every CPU takeoff: the roll commits the seat to either
// a clean landing or a wipeout (crash what='miss') when it comes back down.
export const cpuMiss = (g, r) => roll(g) < missChance(SKILL[r.id - 1], PACE[r.id - 1])

// mirrors CFG in sim.js (ssxcheck pins these against CFG to catch drift)
const CFGP = { G: 22, STEER: 1.15, CENT: 0.30, flipRate: 520, revertSpin: 120 }

const clamp = (v, a, b) => Math.max(a, Math.min(b, v))

export function decide(g, r, hot = false) {
    const inp = { steer: 0, jump: false, boost: false, grab: false, flip: false }
    if (g.phase !== 'run' || r.tumble > 0) return inp
    const c = g.course
    const skill = r.isP ? 1 : SKILL[r.id - 1]
    const { seg } = segAt(c, r.s)
    const dir = ((r.seedPhase * 5.1) % 2) < 1 ? 1 : -1

    if (r.air) {
        // predicted hang: how long until the slope meets the board again
        const gy = terrainY(c, r.s + r.v * 0.6, r.x)
        const ttl = (r.vy + Math.sqrt(Math.max(0, r.vy * r.vy + 2 * CFGP.G * (r.y - gy)))) / CFGP.G
        // #889: over a crevasse the hang estimate reads the hole as ground —
        // nobody starts a flip they might have to land in the air over a hole.
        const nearGap = c.gaps.some((gp) => r.s > gp.s0 - 8 && r.s < gp.s1 + 8)

        // spins: commit early, both directions earn the same ledger.
        // #791 revert (hot attract only): leave the lip carved one way and the
        // demo winds the board the other — a REVERT — then holds the spin so
        // the ledger's own direction never unwinds it. Cold lines never see
        // this branch: the race witness and the CPU field keep the old trick.
        if (hot && r.takeSpin !== 0 && skill > 0.5) {
            if (r.spin * r.takeSpin > -(CFGP.revertSpin + 40) && ttl > 0.3) inp.steer = -r.takeSpin
        } else if (skill > 0.45 && ttl > 0.55) inp.steer = dir

        // grab: mid-air, one grab per jump
        if (skill > 0.4 && !r.grab && r.airT > 0.12 && r.airT < Math.max(0.2, ttl - 0.25)) inp.grab = true

        // flips: only when the hang can be bought back in 360s of rotation.
        // #791 doubles: seat 1 opens a second flip when the hang can carry the
        // board to 665° (the top of the clean double window) before the landing
        // margin; latched once past 330° so a sagging estimate never strands
        // the rotation in the crash band between the two safe windows.
        const wantFlip = (r.over || skill > 0.72) && ttl > 1.05 && !nearGap
        const dbl = skill > 0.9 && (r.over || r.flip > 330 || (ttl - r.airT) * CFGP.flipRate > 700)
        if (wantFlip && r.airT > 0.14 && r.flip < (dbl ? 665 : 320) && ttl - r.airT > 0.35) inp.flip = true
        return inp
    }

    // ---- ground line ----
    let aim = Math.sin(r.s * 0.012 + r.seedPhase) * 0.3
    let nextK = null
    for (const k of c.kickers) {
        const lipS = k.lip * DS
        if (lipS > r.s + 4 && lipS - r.s < 70) { aim = k.x; nextK = { lipS, k }; break }
    }
    for (const p of c.pipes) {
        const s0 = p.i0 * DS
        if (s0 > r.s + 4 && s0 - r.s < 55) { aim = 0; nextK = null }
    }
    // rails: the skilled ride them when they line up
    if (skill > 0.72 && !nextK) {
        for (const rl of c.rails) {
            const s0 = rl.i0 * DS
            if (s0 > r.s && s0 - r.s < 45 && Math.abs(rl.x - r.x) < 0.9) { aim = rl.x; break }
        }
    }
    // obstacles veto the line
    let vetoed = false
    for (const ob of c.obstacles) {
        const os = ob.i * DS
        if (os > r.s + 1 && os - r.s < Math.max(16, r.v * 0.9) && Math.abs(ob.x - r.x) < ob.r + 0.3) {
            aim = ob.x > r.x ? clamp(r.x - 0.8, -1, 1) : clamp(r.x + 0.8, -1, 1)
            vetoed = true
        }
    }
    const feed = seg.curve * CFGP.CENT * 30 / CFGP.STEER
    inp.steer = clamp((aim - r.x) * 2.4 + feed, -1, 1)
    // #791: the hot demo loads an edge through the lip's final stretch — you
    // carve off a kicker, you don't slide off it square. Signs takeSpin in the
    // sim so the airborne revert branch has a direction to revert against.
    if (hot && nextK && !vetoed) {
        const d = nextK.lipS - r.s
        if (d > 0 && d < Math.max(4, r.v * 0.5)) inp.steer = clamp(inp.steer + Math.sign(dir) * 0.9, -1, 1)
    }

    // crouch into the lip, snap the release at it
    if (nextK) {
        const d = nextK.lipS - r.s
        inp.jump = d < nextK.k.power * 2 + r.v * 0.30 && d > r.v * 0.07
        // #889 crevasse lip: an early ollie dies over the hole — hold the
        // edges, commit the meter and arrive fast enough for the crest launch.
        if (nextK.k.gap) {
            inp.jump = false
            // the hot attract line never spends tank at a crevasse — it needs
            // the meter full for OVER; the cold field commits speed instead.
            if (!hot && d < 60 && !vetoed && r.meter > 25) inp.boost = true
        }
    }

    // spend the meter on the straights
    // #791 attract hotness: the demo keeps its tank full into the lips and
    // refuels on the fall (inp.fuel — sim.js only honours it for a hot input),
    // so it arrives at kickers OVER: the doubled pay and the over-the-top
    // names are the original's attract signature. Only the attract witness
    // (hot=true) gets this; the race witness and the CPU field keep the cold
    // spend path byte-identical.
    const keep = hot ? 70 : 45
    const lipClose = hot && nextK && nextK.lipS - r.s < 40
    if (hot) inp.fuel = true
    if (r.meter > keep && Math.abs(seg.curve) < 0.012 && !lipClose) inp.boost = true
    // #889: a full tank is worth more OVER the next lip than spent on speed —
    // the demo holds 100 instead of draining past the OVER threshold.
    if (hot && r.meter >= 100) inp.boost = false
    return inp
}
