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
    r.check('boots: two pickets on the map, envelopes dark, RWR quiet',
        s.sams.length === 2 && s.sams.every((x) => x.alive && x.hp === 5) && !s.rwr &&
        s.sams[0].x === 210 && s.sams[0].y === 690 && s.sams[1].x === 620 && s.sams[1].y === 450,
        `sams=${JSON.stringify(s.sams.map((x) => [x.id, x.x, x.y, x.hp]))}`)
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
    // tank — the mast is never reached and the crash comes for you. The
    // pickets sit ≥150 px off this lane: the RWR must stay dark and no site
    // may launch — the direct route is a FUEL crash, nothing else touches it.
    const gs = makeGame({ seed: 1 })
    let guard = 0
    let rwrEver = false
    while (gs.phase !== 'over' && guard++ < 3000) {
        hold(gs, { up: true }, 1)
        if (gs.rwr) rwrEver = true
    }
    r.check('budget: the DIRECT route crashes dry — tank empty, mast untouched',
        gs.result === 'crash' && gs.fuel === 0 && gs.mast.hp === 9 && gs.mast.alive,
        `result=${gs.result} tick=${gs.tick} mastHp=${gs.mast.hp}`)
    r.check('budget: and the pickets never even light the RWR on that lane',
        !rwrEver && gs.samLaunches === 0,
        `rwrEver=${rwrEver} launches=${gs.samLaunches}`)

    // 8b. the planner's depot route: refuel at F1, kill the mast, FINISH WITH
    // FUEL TO SPARE. The margin is pinned as a literal — the tank may not
    // silently grow. Slice 2: the route now negotiates PICKET-1 — killed it
    // from outside its envelope (zero launches: the discipline held) and left
    // PICKET-2, the eastern picket, alone.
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
    r.check('budget: PICKET-1 is dust and the route never earned a launch',
        !demo.sams[0].alive && demo.sams[0].hp === 0 && demo.samLaunches === 0 &&
        demo.sams[1].alive,
        `p1=${demo.sams[0].hp} launches=${demo.samLaunches} p2alive=${demo.sams[1].alive}`)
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

// ---------- 10. the envelope is pinned by behavior (law 3) ----------
{
    const gs = makeGame({ seed: 1 })
    gs.fuel = 100
    // 99 px out: inside — the RWR lights and base says something
    gs.heli.x = 210 + 99; gs.heli.y = 690
    hold(gs, {}, 1)
    r.check('sam: 99 px from PICKET-1 the RWR lights (envelope = 100)',
        gs.rwr === true && gs.sams[0].lock === 1, `rwr=${gs.rwr} lock=${gs.sams[0].lock}`)
    r.check('sam: the first lock calls it out (chatter edge)',
        gs.fx.some((e) => e.t === 'chatter' && e.key === 'samlock'))
    // 101 px out: dark again — the radius is the law, not a vibe
    gs.heli.x = 210 + 101; gs.heli.y = 690
    hold(gs, {}, 1)
    r.check('sam: 101 px out the RWR is dark and the lock resets',
        gs.rwr === false && gs.sams[0].lock === 0, `rwr=${gs.rwr} lock=${gs.sams[0].lock}`)
    // PICKET-2 obeys the same law
    gs.heli.x = 620 + 99; gs.heli.y = 450
    hold(gs, {}, 1)
    r.check('sam: PICKET-2 lights the RWR at the same radius',
        gs.rwr === true && gs.sams[1].lock === 1, `rwr=${gs.rwr}`)
}

// ---------- 11. lock → launch (law 3) ----------
{
    const gs = makeGame({ seed: 1 })
    gs.fuel = 100
    gs.heli.x = 210 + 50; gs.heli.y = 690 // parked inside, east of the site
    hold(gs, {}, 60)
    r.check('sam: 60 ticks of lock launches exactly one missile',
        gs.samLaunches === 1 && gs.missiles.length === 1,
        `launches=${gs.samLaunches} missiles=${gs.missiles.length}`)
    const m = gs.missiles[0]
    r.check('sam: the missile leaves the site aimed at the ship',
        Math.abs(m.face) < 0.01 && m.burn > 190, `face=${m.face.toFixed(3)} burn=${m.burn}`)
    r.check('sam: and base reports the launch (chatter edge)',
        gs.fx.some((e) => e.t === 'chatter' && e.key === 'missile'))
    // hop out of the envelope: the site is on reload — no second launch
    gs.heli.x = 210 + 300; gs.heli.y = 690
    gs.missiles.length = 0 // the fixture cares about the site, not the chase
    hold(gs, {}, 60)
    r.check('sam: a launched site is on reload (rearm) — no second launch',
        gs.samLaunches === 1 && gs.sams[0].rearm > 0,
        `launches=${gs.samLaunches} rearm=${gs.sams[0].rearm}`)
}

// ---------- 12. hover discipline: parked in the envelope, you die (law 3) ----------
{
    const gs = makeGame({ seed: 1 })
    gs.fuel = 100 // the tank is FULL — only a missile can end this
    gs.heli.x = 210 + 30; gs.heli.y = 690
    let guard = 0
    while (gs.phase === 'play' && guard++ < 300) hold(gs, {}, 1)
    r.check('sam: sitting in the envelope ends in the crash phase — by missile',
        gs.phase === 'crash' && gs.fuel > 50 && gs.samLaunches >= 1,
        `phase=${gs.phase} fuel=${gs.fuel.toFixed(1)} launches=${gs.samLaunches}`)
    r.check('sam: and base knows it was hit (chatter edge)',
        gs.fx.some((e) => e.t === 'chatter' && e.key === 'missilehit'))
    hold(gs, {}, 96)
    r.check('sam: the spin-down falls — MISSION FAILED, tank still full-ish',
        gs.phase === 'over' && gs.result === 'crash' && gs.fuel > 50,
        `result=${gs.result} fuel=${gs.fuel.toFixed(1)}`)
}

// ---------- 13. the missile is slower than you: break away, live (law 3) ----------
{
    const gs = makeGame({ seed: 1 })
    gs.fuel = 90
    // A fixture missile 120 px behind, dead astern; the ship holds full
    // throttle straight away. The missile turns (limited) and burns (finite)
    // — but at 2.0 it cannot close on 2.15: the gap only grows.
    gs.heli.x = 210; gs.heli.y = 810; gs.heli.vx = 0; gs.heli.vy = 0
    gs.missiles.push({ x: 210, y: 690, vx: 0, vy: 2.0, face: Math.PI / 2, burn: 200, life: 340 })
    let minGap = Infinity
    let guard = 0
    while (gs.missiles.length > 0 && guard++ < 400) {
        hold(gs, { down: true }, 1)
        const m = gs.missiles[0]
        if (m) minGap = Math.min(minGap, Math.hypot(gs.heli.x - m.x, gs.heli.y - m.y))
    }
    r.check('missile: a ship at full throttle OUT-RUNS one behind it — gap never fuses',
        gs.phase === 'play' && minGap > 20,
        `minGap=${minGap.toFixed(1)} phase=${gs.phase}`)
    r.check('missile: and the missile dies of its own motor (life runs out)',
        gs.missiles.length === 0 && gs.phase === 'play',
        `missiles=${gs.missiles.length} guard=${guard}`)
}

// ---------- 14. the pickets are cannon targets (law 3) ----------
{
    const gs = makeGame({ seed: 1 })
    gs.fuel = 100
    gs.heli.x = 210; gs.heli.y = 840 // 150 px south of PICKET-1, face north
    gs.heli.face = -Math.PI / 2
    hold(gs, { a: true }, 80) // held fire: the cadence walks 8 shells north
    r.check('sam: five shells drop PICKET-1 — hits pay, the kill pays 150',
        !gs.sams[0].alive && gs.sams[0].hp === 0 && gs.score === 5 * 25 + 150,
        `hp=${gs.sams[0].hp} score=${gs.score}`)
    r.check('sam: base confirms the kill (chatter edge)',
        gs.fx.some((e) => e.t === 'chatter' && e.key === 'samkill'))
    // a dead site's envelope is dead: park inside it, stay dark
    gs.heli.x = 210 + 50; gs.heli.y = 690
    gs.rwr = false
    hold(gs, {}, 5)
    r.check('sam: a dead site never lights the RWR again',
        gs.rwr === false && gs.sams[0].lock === 0, `rwr=${gs.rwr}`)
}

// ---------- 15. the planner's break-away rule (law 3, the autopilot side) ----------
{
    // Fixture: a missile dead astern of the planner mid-route. Rule 0 must
    // fire — full throttle down the away-vector — and the missile must die
    // of its motor without ever fusing. The RWR is lit while it is close and
    // dark once it is gone (the terminal warning, both ends).
    const gs = makeGame({ seed: 1 })
    gs.fuel = 100
    gs.heli.x = 300; gs.heli.y = 900; gs.heli.vx = 0; gs.heli.vy = -2.15
    gs.missiles.push({ x: 300, y: 1020, vx: 0, vy: -2.0, face: -Math.PI / 2, burn: 200, life: 340 })
    const pad0 = plan(gs)
    r.check('planner: with a missile astern the planner holds fire and plans away',
        pad0.a === false && pad0.up === true,
        `a=${pad0.a} up=${pad0.up}`)
    step(gs, pad0)
    r.check('planner: a missile astern lights the RWR (terminal warning)',
        gs.rwr === true, `rwr=${gs.rwr}`)
    let guard = 0
    let minGap = Infinity
    while (gs.missiles.length > 0 && guard++ < 400) {
        const m = gs.missiles[0]
        if (m) minGap = Math.min(minGap, Math.hypot(gs.heli.x - m.x, gs.heli.y - m.y))
        step(gs, plan(gs))
        if (gs.phase !== 'play') break
    }
    r.check('planner: the break-away rule keeps the ship alive — no fuse, no crash',
        gs.phase === 'play' && minGap > 20,
        `phase=${gs.phase} minGap=${minGap.toFixed(1)}`)
    hold(gs, {}, 10)
    r.check('planner: the missile is gone and the RWR goes dark with it',
        gs.missiles.length === 0 && gs.rwr === false && gs.phase === 'play',
        `missiles=${gs.missiles.length} rwr=${gs.rwr}`)
}

r.exit()