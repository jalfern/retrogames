// sandstormcheck — SANDSTORM SORTIE (queue #7428, slice 1) audited in plain
// Node, no browser. sim.js + planner.js are pure, so the flight inertia, the
// fuel economy, the rack, the mast and the solver's fuel-budget proof are
// provable offline against the SAME code the tab runs.
// Expectations are LITERAL numbers, not the sim's own constants — a check
// that imports the number it audits cannot see the number change (TETRIS #).
//
// The issue's proof (#7428): "each mission is a proven-completable objective
// graph with a fuel budget (solver plans a route that finishes with fuel to
// spare)". That is check 8: the direct route CRASHES DRY and the planner's
// depot route FINISHES WITH FUEL TO SPARE — both against the same tank.

import { makeGame, step, stateHash, publicState, MAP } from '../src/games/SandstormSortie/sim.js'
import { plan } from '../src/games/SandstormSortie/planner.js'
import { Report } from './lib/harness.mjs'

const r = new Report('sandstormcheck')

const hold = (gs, pad, n = 1) => { for (let i = 0; i < n; i++) step(gs, pad) }

// ---------- 1. boot ----------
{
    const gs = makeGame({ seed: 1 })
    const s = publicState(gs)
    r.check('boots: fresh sortie, tank at 54, rack at 18, mast at 9',
        s.tick === 0 && s.fuel === 54 && s.rack === 18 && s.mastHp === 9 && s.phase === 'play',
        `fuel=${s.fuel} rack=${s.rack} hp=${s.mastHp}`)
    r.check('boots: inserted at the south edge of the Zeref Basin',
        Math.abs(gs.heli.x - 360) < 0.001 && Math.abs(gs.heli.y - 1480) < 0.001 &&
        Math.abs(gs.heli.face + Math.PI / 2) < 0.001)
}

// ---------- 2. inertia and hover (law 1: it drifts and settles) ----------
{
    const gs = makeGame({ seed: 1 })
    hold(gs, { right: true }, 30)
    const vxHot = gs.heli.vx
    const xAtRelease = gs.heli.x
    hold(gs, {}, 90) // hands off: the drift carries, then the settle
    r.check('flight: 30 ticks of right throttle builds real speed',
        vxHot > 1.5 && vxHot <= 2.35, `vx=${vxHot.toFixed(3)}`)
    r.check('flight: released, it KEEPS drifting (inertia, not a stop)',
        gs.heli.x > xAtRelease + 20, `drifted ${(gs.heli.x - xAtRelease).toFixed(1)} px`)
    r.check('flight: and then it settles (drag kills the drift)',
        Math.abs(gs.heli.vx) < 0.15, `vx=${gs.heli.vx.toFixed(3)}`)
}

// ---------- 3. fuel burns while you fly (law 2) ----------
{
    const gs = makeGame({ seed: 1 })
    hold(gs, { up: true }, 60)
    r.check('fuel: 60 ticks of flight burn 9 — 54 down to 45',
        Math.abs(gs.fuel - 45) < 0.02, `fuel=${gs.fuel.toFixed(3)}`)
}

// ---------- 4. DEPOT F1 refuels on a hover (law 2) ----------
{
    const gs = makeGame({ seed: 1 })
    gs.heli.x = MAP.depot.x
    gs.heli.y = MAP.depot.y
    hold(gs, {}, 200)
    r.check('depot: a hover on the pad tops the tank to the stop',
        gs.fuel === 100, `fuel=${gs.fuel.toFixed(2)}`)
    r.check('depot: base says something about the sip (chatter edge)',
        gs.fx.some((e) => e.t === 'chatter' && e.key === 'refuel'))
}

// ---------- 5. run dry and you crash (law 2) ----------
{
    const gs = makeGame({ seed: 1 })
    gs.fuel = 0.05
    hold(gs, { up: true }, 1)
    r.check('crash: the tank at zero starts the crash phase, control gone',
        gs.phase === 'crash' && gs.fuel === 0, `phase=${gs.phase}`)
    hold(gs, { right: true }, 96) // the spin-down; input must do nothing
    r.check('crash: 96 ticks later the curtain falls — MISSION FAILED',
        gs.phase === 'over' && gs.result === 'crash', `phase=${gs.phase} result=${gs.result}`)
}

// ---------- 6. the rack: every shot costs (law 1) ----------
{
    const gs = makeGame({ seed: 1 })
    hold(gs, { a: true }, 1)
    r.check('rack: one shell out, one shell fewer in the rack',
        gs.rack === 17 && gs.shells.length === 1, `rack=${gs.rack} shells=${gs.shells.length}`)
    hold(gs, { a: true }, 89) // held fire: the 9-tick cadence
    r.check('rack: 90 ticks of held fire spend exactly 10 shells',
        gs.rack === 8, `rack=${gs.rack}`)
    gs.rack = 0
    const shellsBefore = gs.shells.length
    gs.fx.length = 0
    hold(gs, { a: true }, 20)
    r.check('rack: an empty rack is a dry click — no shell, no spend',
        gs.rack === 0 && gs.fx.some((e) => e.t === 'dryfire'), `dryfire=${gs.fx.some((e) => e.t === 'dryfire')}`)
    r.check('rack: the click adds nothing to the sky', gs.shells.length <= shellsBefore)
}

// ---------- 7. the mast dies in exactly nine hits ----------
{
    const gs = makeGame({ seed: 1 })
    gs.fuel = 100 // the fixture tests the mast law, not the tank
    gs.heli.x = 470
    gs.heli.y = 360 // 150 px south of the mast, facing north
    gs.heli.face = -Math.PI / 2
    hold(gs, { a: true }, 1)
    hold(gs, {}, 30) // let the shell walk downrange
    r.check('mast: one shell, one hit — 9 down to 8, +25',
        gs.mast.hp === 8 && gs.score === 25, `hp=${gs.mast.hp} score=${gs.score}`)
    let guard = 0
    while (gs.mast.alive && guard++ < 400) {
        hold(gs, { a: true }, 1)
        hold(gs, {}, 34) // the cadence: fire, let it land
    }
    r.check('mast: the ninth hit drops it — the phase turns to clear',
        !gs.mast.alive && gs.mast.hp === 0 && gs.phase === 'clear', `hp=${gs.mast.hp} phase=${gs.phase}`)
    r.check('mast: the kill pays 500 + the conservation bonus (2 per fuel unit)',
        gs.score === 9 * 25 + 500 + Math.round(gs.fuel) * 2,
        `score=${gs.score} fuel=${gs.fuel.toFixed(2)}`)
    hold(gs, {}, 150)
    r.check('mast: the banner runs, then MISSION COMPLETE',
        gs.phase === 'over' && gs.result === 'complete', `result=${gs.result}`)
}

// ---------- 8. THE fuel budget (the issue's proof, both directions) ----------
{
    // 8a. the direct route: nose north from the insertion point on the start
    // tank — the mast is never reached and the crash comes for you.
    const gs = makeGame({ seed: 1 })
    let guard = 0
    while (gs.phase !== 'over' && guard++ < 3000) hold(gs, { up: true }, 1)
    r.check('budget: the DIRECT route crashes dry — tank empty, mast untouched',
        gs.result === 'crash' && gs.fuel === 0 && gs.mast.hp === 9 && gs.mast.alive,
        `result=${gs.result} tick=${gs.tick} mastHp=${gs.mast.hp}`)

    // 8b. the planner's depot route: refuel at F1, kill the mast, FINISH WITH
    // FUEL TO SPARE. The margin is pinned as a literal — the tank may not
    // silently grow.
    const demo = makeGame({ seed: 1 })
    guard = 0
    while (demo.phase !== 'over' && guard++ < 8000) step(demo, plan(demo))
    const margin = demo.fuel
    r.check('budget: the PLANNER clears the mission (depot route, seed 1)',
        demo.result === 'complete' && !demo.mast.alive,
        `result=${demo.result} tick=${demo.tick} score=${demo.score}`)
    r.check('budget: and finishes with fuel to spare — margin pinned at 22..55',
        margin >= 22 && margin <= 55, `margin=${margin.toFixed(2)} fuel left of 100`)
    r.check('budget: the depot was actually used (the sip happened)',
        demo.fx.some((e) => e.t === 'chatter' && e.key === 'refuel'))
}

// ---------- 9. determinism: seed + pads => identical hashes ----------
{
    const run = (seed) => {
        const gs = makeGame({ seed })
        const marks = {}
        for (let t = 0; t < 1200; t++) {
            step(gs, plan(gs))
            if (t % 100 === 0) marks[t] = stateHash(gs)
            if (gs.phase === 'over') break
        }
        return { marks, final: stateHash(gs), gs }
    }
    const A = run(5)
    const B = run(5)
    const same = Object.keys(A.marks).every((t) => A.marks[t] === B.marks[t])
    r.check('determinism: seed 5 + the planner => identical hashes, mark for mark',
        same && A.final === B.final, `final=${(A.final >>> 0).toString(16)}`)
}

r.exit()