// SSX — Planner.swift : a line-for-line port of src/games/SSX/planner.js, the
// autopilot. It IS the CPU field (the sim asks it for every rider input, every
// tick), it drives the attract demo (hot) and WATCH (cold). The constants
// mirror Sim.swift's CFG, as planner.js's mirror sim.js's.

import Foundation
import RetroKit

// pace and skill per CPU seat (seat 1 = front of the grid, the quickest)
public let PACE = [0.88, 0.85, 0.82, 0.79, 0.76]
public let SKILL = [0.92, 0.78, 0.72, 0.62, 0.55]

// #791 seeded miss rate: the field is error-prone, not just pace-limited.
// A seat takes a wipeout on landing with missChance(skill, pace) — slower and
// less skilled seats fall more often — so places change hands. The roll rides
// the LCG seeded into g.rs (makeGame), so every crash is replayable.
public enum MISS { public static let base = 0.55, paceK = 0.6 }
public func missChance(_ skill: Double, _ pace: Double) -> Double { MISS.base * (1 - skill) * (1 + MISS.paceK * (PACE[0] - pace)) }

// the sim calls this at every CPU takeoff: the roll commits the seat to either
// a clean landing or a wipeout (crash what='miss') when it comes back down.
func cpuMiss(_ g: Game, _ r: Rider) -> Bool { lcgNext(&g.rs) < missChance(SKILL[r.id - 1], PACE[r.id - 1]) }

// mirrors CFG in Sim.swift
private enum CFGP { static let G = 22.0, STEER = 1.15, CENT = 0.30, flipRate = 520.0, revertSpin = 120.0 }

@inline(__always) private func clamp(_ v: Double, _ a: Double, _ b: Double) -> Double { jmax(a, jmin(b, v)) }

public func decide(_ g: Game, _ r: Rider, hot: Bool = false) -> Input {
    var inp = Input()
    if g.phase != "run" || r.tumble > 0 { return inp }
    let c = g.course
    let skill = r.isP ? 1 : SKILL[r.id - 1]
    let seg = segAt(c, r.s).seg
    let dir = (r.seedPhase * 5.1).truncatingRemainder(dividingBy: 2) < 1 ? 1.0 : -1.0

    if r.air {
        // predicted hang: how long until the slope meets the board again
        let gy = terrainY(c, r.s + r.v * 0.6, r.x)
        let ttl = (r.vy + jmax(0, r.vy * r.vy + 2 * CFGP.G * (r.y - gy)).squareRoot()) / CFGP.G
        // #889: over a crevasse the hang estimate reads the hole as ground —
        // nobody starts a flip they might have to land in the air over a hole.
        let nearGap = c.gaps.contains { gp in r.s > gp.s0 - 8 && r.s < gp.s1 + 8 }

        // spins: commit early, both directions earn the same ledger.
        // #791 revert (hot attract only): leave the lip carved one way and the
        // demo winds the board the other — a REVERT — then holds the spin so
        // the ledger's own direction never unwinds it. Cold lines never see
        // this branch: the race witness and the CPU field keep the old trick.
        if hot && r.takeSpin != 0 && skill > 0.5 {
            if r.spin * Double(r.takeSpin) > -(CFGP.revertSpin + 40) && ttl > 0.3 { inp.steer = -Double(r.takeSpin) }
        } else if skill > 0.45 && ttl > 0.55 { inp.steer = dir }

        // grab: mid-air, one grab per jump
        if skill > 0.4 && r.grab == 0 && r.airT > 0.12 && r.airT < jmax(0.2, ttl - 0.25) { inp.grab = true }

        // flips: only when the hang can be bought back in 360s of rotation.
        // #791 doubles: seat 1 opens a second flip when the hang can carry the
        // board to 665° (the top of the clean double window) before the landing
        // margin; latched once past 330° so a sagging estimate never strands
        // the rotation in the crash band between the two safe windows.
        let wantFlip = (r.over || skill > 0.72) && ttl > 1.05 && !nearGap
        let dbl = skill > 0.9 && (r.over || r.flip > 330 || (ttl - r.airT) * CFGP.flipRate > 700)
        if wantFlip && r.airT > 0.14 && r.flip < (dbl ? 665 : 320) && ttl - r.airT > 0.35 { inp.flip = 1 }
        return inp
    }

    // ---- ground line ----
    var aim = jsSin(r.s * 0.012 + r.seedPhase) * 0.3
    var nextK: (lipS: Double, k: Kicker)? = nil
    for k in c.kickers {
        let lipS = Double(k.lip) * DS
        if lipS > r.s + 4 && lipS - r.s < 70 { aim = k.x; nextK = (lipS, k); break }
    }
    for p in c.pipes {
        let s0 = Double(p.i0) * DS
        if s0 > r.s + 4 && s0 - r.s < 55 { aim = 0; nextK = nil }
    }
    // rails: the skilled ride them when they line up
    if skill > 0.72 && nextK == nil {
        for rl in c.rails {
            let s0 = Double(rl.i0) * DS
            if s0 > r.s && s0 - r.s < 45 && abs(rl.x - r.x) < 0.9 { aim = rl.x; break }
        }
    }
    // obstacles veto the line
    var vetoed = false
    for ob in c.obstacles {
        let os = Double(ob.i) * DS
        if os > r.s + 1 && os - r.s < jmax(16, r.v * 0.9) && abs(ob.x - r.x) < ob.r + 0.3 {
            aim = ob.x > r.x ? clamp(r.x - 0.8, -1, 1) : clamp(r.x + 0.8, -1, 1)
            vetoed = true
        }
    }
    let feed = seg.curve * CFGP.CENT * 30 / CFGP.STEER
    inp.steer = clamp((aim - r.x) * 2.4 + feed, -1, 1)
    // #791: the hot demo loads an edge through the lip's final stretch — you
    // carve off a kicker, you don't slide off it square. Signs takeSpin in the
    // sim so the airborne revert branch has a direction to revert against.
    if hot, let nk = nextK, !vetoed {
        let d = nk.lipS - r.s
        if d > 0 && d < jmax(4, r.v * 0.5) { inp.steer = clamp(inp.steer + jsSign(dir) * 0.9, -1, 1) }
    }

    // crouch into the lip, snap the release at it
    if let nk = nextK {
        let d = nk.lipS - r.s
        inp.jump = d < nk.k.power * 2 + r.v * 0.30 && d > r.v * 0.07
        // #889 crevasse lip: an early ollie dies over the hole — hold the
        // edges, commit the meter and arrive fast enough for the crest launch.
        if nk.k.gap == true {
            inp.jump = false
            // the hot attract line never spends tank at a crevasse — it needs
            // the meter full for OVER; the cold field commits speed instead.
            if !hot && d < 60 && !vetoed && r.meter > 25 { inp.boost = true }
        }
    }

    // spend the meter on the straights
    // #791 attract hotness: the demo keeps its tank full into the lips and
    // refuels on the fall (inp.fuel — the sim only honours it for a hot input),
    // so it arrives at kickers OVER: the doubled pay and the over-the-top
    // names are the original's attract signature. Only the attract witness
    // (hot=true) gets this; the race witness and the CPU field keep the cold
    // spend path byte-identical.
    let keep = hot ? 70.0 : 45.0
    let lipClose = hot && nextK != nil && nextK!.lipS - r.s < 40
    if hot { inp.fuel = true }
    if r.meter > keep && abs(seg.curve) < 0.012 && !lipClose { inp.boost = true }
    // #889: a full tank is worth more OVER the next lip than spent on speed —
    // the demo holds 100 instead of draining past the OVER threshold.
    if hot && r.meter >= 100 { inp.boost = false }
    return inp
}
