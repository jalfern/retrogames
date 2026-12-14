// armorcheck — ARMOR OPTIONAL (queue #7417, slice 1) audited in plain Node,
// no browser. sim.js + planner.js are pure, so the two-hit economy, the torch
// arc and the one-torch law, the fixed stage sequence and the autopilot's
// no-hit clear are provable offline against the SAME code the tab runs.
// Expectations are LITERAL numbers, not the sim's own constants — a check
// that imports the number it audits cannot see the number change (TETRIS #).
//
// The issue's proof (#7417): "levels are fixed sequences — prove a full clear
// with a perfect armor economy. A no-hit run is the attract demo's bar."
// That bar is check 8 below: the planner clears the act with hitsTaken === 0.

import { makeGame, step, stateHash, publicState, CFG, STAGE } from '../src/games/ArmorOptional/sim.js'
import { plan } from '../src/games/ArmorOptional/planner.js'
import { Report } from './lib/harness.mjs'

const r = new Report('armorcheck')

const hold = (gs, pad, n = 1) => { for (let i = 0; i < n; i++) step(gs, pad) }

// ---------- 1. boot ----------
{
    const gs = makeGame({ seed: 1 })
    const s = publicState(gs)
    r.check('boots: fresh knight, plates on', s.tick === 0 && s.armor === 1 && s.lives === 3 && s.phase === 'play',
        `armor=${s.armor} lives=${s.lives}`)
    r.check('boots: starts at the rampart head', Math.abs(gs.k.x - 24) < 0.001 && gs.k.y === 190)
}

// ---------- 2. the fixed sequence (law 3: authored, never rolled) ----------
{
    const a = makeGame({ seed: 7 })
    const b = makeGame({ seed: 99 })
    const same = JSON.stringify(a.spikers) === JSON.stringify(b.spikers)
    r.check('stage: spiker placements are seed-independent', same,
        a.spikers.map((s) => s.x).join(','))
    r.check('stage: five spikers on authored patrols',
        a.spikers.length === 5 &&
        a.spikers[0].x === 150 && a.spikers[1].x === 384 && a.spikers[2].x === 476 &&
        a.spikers[3].x === 626 && a.spikers[4].x === 704 &&
        a.spikers[0].x0 === 118 && a.spikers[0].x1 === 186)
    r.check('stage: two pits, three platforms, one gate',
        STAGE.pits.length === 2 && STAGE.platforms.length === 3 && CFG.EXIT_X === 744 && CFG.STAGE_W === 768)
}

// ---------- 3+4+5. THE economy: one hit strips, the next kills ----------
{
    const gs = makeGame({ seed: 1 })
    // walk right into the first spiker's patrol — no defence, no torch
    let stripTick = -1
    for (let t = 0; t < 400 && stripTick < 0; t++) {
        step(gs, { right: true })
        if (gs.k.armor === 0) stripTick = gs.tick
    }
    r.check('economy: the first hit strips the armor and NEVER kills',
        stripTick > 0 && !gs.k.dead && gs.hitsTaken === 1 && gs.k.grace > 0,
        `stripped at tick ${stripTick}, grace ${gs.k.grace}`)

    // stand still; the spiker's patrol walks back into the knight. After the
    // mercy expires the NEXT contact is lethal — and the ledger says two.
    let deathTick = -1
    let armorEverRestored = false
    for (let t = 0; t < 800 && deathTick < 0; t++) {
        step(gs, {})
        if (gs.k.armor === 1 && gs.k.dead === false && gs.hitsTaken >= 1) armorEverRestored = true
        if (gs.k.dead) deathTick = gs.tick
    }
    const deathFx = gs.fx.find((f) => f.t === 'death')
    r.check('economy: the second hit kills — by a hit, not the clock',
        deathTick > 0 && gs.hitsTaken === 2 && deathFx && deathFx.cause === 'hit',
        `died at tick ${deathTick}, hits=${gs.hitsTaken}, cause=${deathFx ? deathFx.cause : 'none'}`)
    r.check('economy: the armor never regrows between strip and death', !armorEverRestored)
    r.check('economy: a third hit is never needed', gs.hitsTaken === 2)

    // the curtain falls: lives pay for the death, the squire re-plates
    for (let t = 0; t < 120; t++) step(gs, {})
    const s2 = publicState(gs)
    r.check('economy: death costs a life and the respawn re-plates',
        s2.lives === 2 && s2.armor === 1 && !s2.dead, `lives=${s2.lives} armor=${s2.armor}`)
}

// ---------- 6+7. THE torch: a parabola, and one at a time (law 2) ----------
{
    const gs = makeGame({ seed: 1 })
    step(gs, { b: true })           // the throw (press edge)
    step(gs, {})                    // release
    r.check('torch: the throw leaves the hand', gs.torch !== null && gs.throws === 1)
    const y0 = gs.torch.y, v0 = gs.torch.vy
    step(gs, {})
    const y1 = gs.torch.y, v1 = gs.torch.vy
    step(gs, {})
    const y2 = gs.torch.y, v2 = gs.torch.vy
    // literal arc: gravity 0.155 px/tick² — the second difference is constant
    r.check('torch: the flight is a parabola (g = 0.155/tick²)',
        Math.abs((v1 - v0) - 0.155) < 1e-9 && Math.abs((v2 - v1) - 0.155) < 1e-9 &&
        Math.abs((y2 - 2 * y1 + y0) - 0.155) < 1e-6,
        `vy ${v0.toFixed(3)} -> ${v1.toFixed(3)} -> ${v2.toFixed(3)}`)
    r.check('torch: it arcs forward and spins', gs.torch.vx > 0 && gs.torch.spin > 0)

    // law 2: a second throw while one flies is ignored — the count holds.
    // One step between the captures: the torch advances exactly vx that tick.
    const before = { x: gs.torch.x }
    step(gs, { b: true })
    r.check('torch: ONE on screen — the second throw is ignored mid-flight',
        gs.throws === 1 && gs.torch !== null && Math.abs(gs.torch.x - before.x - gs.torch.vx) < 1e-9,
        `throws=${gs.throws}`)

    // let it land, then the hand is free again
    let guard = 0
    while (gs.torch !== null && guard++ < 400) step(gs, {})
    r.check('torch: it lands and the hand frees', gs.torch === null && guard < 400)
    step(gs, { b: true })
    step(gs, {})
    r.check('torch: the next throw works after landing', gs.throws === 2 && gs.torch !== null)
}

// ---------- 8. THE attract bar: a no-hit clear (law: perfect economy) ----------
{
    // Both runs step the SAME number of ticks (no early exit) — determinism
    // is only provable at equal endpoints, across the clear and the restart.
    const RUN = 800
    const MARKS = [99, 299, 499, 799]
    const run = (seed) => {
        const gs = makeGame({ seed })
        const hashes = {}
        let clearTick = -1
        let clearState = null
        for (let t = 0; t < RUN; t++) {
            step(gs, plan(gs))
            if (MARKS.includes(gs.tick)) hashes[gs.tick] = stateHash(gs)
            if (clearTick < 0 && gs.phase === 'clear') { clearTick = gs.tick; clearState = publicState(gs) }
        }
        return { gs, hashes, clearTick, clearState }
    }
    const A = run(1)
    r.check('attract bar: the autopilot clears the act with ZERO hits',
        A.clearTick > 0 && A.clearState.hitsTaken === 0 && A.clearState.lives === 3,
        `cleared at tick ${A.clearTick}, kills=${A.clearState.kills}, throws=${A.clearState.throws}`)
    r.check('attract bar: the gate pays the clear bonus', A.clearState.score >= 1000, `score=${A.clearState.score}`)
    r.check('the act starts over: loop counted, score kept',
        A.gs.loop === 1 && A.gs.score >= 1000 && A.gs.phase === 'play', `loop=${A.gs.loop}`)

    // determinism: the same seed and the same pad stream, hash for hash.
    // Every mark must have been RECORDED (a number, not undefined===undefined
    // passing vacuously — the tick-rewind probe earned that clause).
    const B = run(1)
    const sameHashes = MARKS.every((t) => typeof A.hashes[t] === 'number' && A.hashes[t] === B.hashes[t])
    r.check('determinism: seed + pads => identical hashes',
        sameHashes && stateHash(A.gs) === stateHash(B.gs),
        MARKS.map((t) => `${t}:${A.hashes[t] >>> 0}`).join(' '))
}

r.exit()