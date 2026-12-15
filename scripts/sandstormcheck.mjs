// sandstormcheck — SANDSTORM SORTIE (queue #7428, slices 1–3) audited in plain
// Node, no browser. sim.js + planner.js are pure, so the flight inertia, the
// fuel economy, the rack, the objective graph and the solver's fuel-budget
// proof are provable offline against the SAME code the tab runs.
// Expectations are LITERAL numbers, not the sim's own constants — a check
// that imports the number it audits cannot see the number change (TETRIS #).
//
// The issue's proof (#7428): "each mission is a proven-completable objective
// graph with a fuel budget (solver plans a route that finishes with fuel to
// spare)". Slice 3 adds the graph's own law to the proof: the mission clears
// when EVERY primary is down (check 7 — one primary is a tickler, not a win),
// and check 8 flies the planner's four canonical routes — both primary
// orders, the slip, and the bonus — each finishing with fuel to spare.

import { makeGame, step, stateHash, publicState, MAP } from '../src/games/SandstormSortie/sim.js'
import { plan } from '../src/games/SandstormSortie/planner.js'
import { Report } from './lib/harness.mjs'

const r = new Report('sandstormcheck')

const hold = (gs, pad, n = 1) => { for (let i = 0; i < n; i++) step(gs, pad) }

// ---------- 1. boot ----------
{
    const gs = makeGame({ seed: 1 })
    const s = publicState(gs)
    r.check('boots: fresh sortie, tank at 54, rack at 22, mast at 9',
        s.tick === 0 && s.fuel === 54 && s.rack === 22 && s.mastHp === 9 && s.phase === 'play',
        `fuel=${s.fuel} rack=${s.rack} hp=${s.mastHp}`)
    r.check('boots: inserted at the south edge of the Zeref Basin',
        Math.abs(gs.heli.x - 360) < 0.001 && Math.abs(gs.heli.y - 1480) < 0.001 &&
        Math.abs(gs.heli.face + Math.PI / 2) < 0.001)
    r.check('boots: two pickets on the map, envelopes dark, RWR quiet',
        s.sams.length === 2 && s.sams.every((x) => x.alive && x.hp === 5) && !s.rwr &&
        s.sams[0].x === 210 && s.sams[0].y === 690 && s.sams[1].x === 620 && s.sams[1].y === 450,
        `sams=${JSON.stringify(s.sams.map((x) => [x.id, x.x, x.y, x.hp]))}`)
    // slice 3: the graph is on the map at boot — the bunker is the mast's
    // northern pair (primary, 3 hp), the dump the optional prize (bonus, 2 hp)
    r.check('boots: the graph — BUNKER (primary, 3 hp) and DUMP (bonus, 2 hp)',
        s.objectives.length === 2 &&
        s.objectives[0].id === 'BUNKER' && s.objectives[0].kind === 'primary' &&
        s.objectives[0].x === 320 && s.objectives[0].y === 130 && s.objectives[0].hp === 3 && s.objectives[0].alive &&
        s.objectives[1].id === 'DUMP' && s.objectives[1].kind === 'bonus' &&
        s.objectives[1].x === 280 && s.objectives[1].y === 380 && s.objectives[1].hp === 2 && s.objectives[1].alive,
        `objectives=${JSON.stringify(s.objectives.map((o) => [o.id, o.kind, o.hp]))}`)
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
        gs.rack === 21 && gs.shells.length === 1, `rack=${gs.rack} shells=${gs.shells.length}`)
    hold(gs, { a: true }, 89) // held fire: the 9-tick cadence
    r.check('rack: 90 ticks of held fire spend exactly 10 shells',
        gs.rack === 12, `rack=${gs.rack}`)
    gs.rack = 0
    const shellsBefore = gs.shells.length
    gs.fx.length = 0
    hold(gs, { a: true }, 20)
    r.check('rack: an empty rack is a dry click — no shell, no spend',
        gs.rack === 0 && gs.fx.some((e) => e.t === 'dryfire'), `dryfire=${gs.fx.some((e) => e.t === 'dryfire')}`)
    r.check('rack: the click adds nothing to the sky', gs.shells.length <= shellsBefore)
}

// ---------- 7. the graph's kill laws (slice 3) ----------
// The mast dies in nine hits — but the mast ALONE is a tickler, not a win:
// the mission clears only when EVERY primary is down. The bunker is the
// second primary; the dump is the bonus and answers to no law.
{
    // fire one shell and step to the exact tick it lands (the fuel bonus is
    // paid on the kill tick — a held-fire loop would blur it by 5 fuel)
    const shoot = (gs, getHp) => {
        gs.fireCd = 0
        hold(gs, { a: true }, 1)
        const hp0 = getHp()
        let g2 = 0
        while (getHp() === hp0 && g2++ < 60) hold(gs, {}, 1)
    }
    const gs = makeGame({ seed: 1 })
    gs.fuel = 100 // the fixture tests the graph law, not the tank
    gs.heli.x = 470
    gs.heli.y = 360 // 150 px south of the mast, facing north
    gs.heli.face = -Math.PI / 2
    shoot(gs, () => gs.mast.hp)
    r.check('mast: one shell, one hit — 9 down to 8, +25',
        gs.mast.hp === 8 && gs.score === 25, `hp=${gs.mast.hp} score=${gs.score}`)
    let guard = 0
    let fuelAtKill = 0
    while (gs.mast.alive && guard++ < 12) shoot(gs, () => (gs.mast.alive ? gs.mast.hp : -1))
    fuelAtKill = Math.round(gs.fuel)
    r.check('mast: the ninth hit drops it — but ONE primary is a tickler, not a win',
        !gs.mast.alive && gs.mast.hp === 0 && gs.phase === 'play',
        `hp=${gs.mast.hp} phase=${gs.phase}`)
    r.check('graph: the tickler says so out loud (onemore)',
        gs.fx.some((e) => e.t === 'chatter' && e.key === 'onemore') &&
        gs.fx.some((e) => e.t === 'kill' && e.id === 'MAST'))
    r.check('mast: the kill pays 500 + the conservation bonus (2 per fuel unit)',
        gs.score === 9 * 25 + 500 + fuelAtKill * 2,
        `score=${gs.score} fuelAtKill=${fuelAtKill}`)
    // now the bunker: 150 px north of the pad, three hits, and the LAST
    // primary down turns the phase — MISSION COMPLETE for real
    const bunker = gs.objectives[0]
    gs.heli.x = 320; gs.heli.y = 280; gs.heli.vx = 0; gs.heli.vy = 0
    gs.heli.face = -Math.PI / 2
    const scoreAfterMast = gs.score
    guard = 0
    while (bunker.alive && guard++ < 12) shoot(gs, () => bunker.hp)
    r.check('bunker: the third hit drops it — BOTH primaries down clears the mission',
        !bunker.alive && bunker.hp === 0 && gs.phase === 'clear',
        `hp=${bunker.hp} phase=${gs.phase}`)
    r.check('bunker: the kill pays 400 on top of the mast\'s score',
        gs.score === scoreAfterMast + 3 * 25 + 400, `score=${gs.score}`)
    r.check('graph: the last kill says KILL (chatter edge)',
        gs.fx.some((e) => e.t === 'chatter' && e.key === 'kill') &&
        gs.fx.some((e) => e.t === 'kill' && e.id === 'BUNKER'))
    hold(gs, {}, 150)
    r.check('graph: the banner runs, then MISSION COMPLETE',
        gs.phase === 'over' && gs.result === 'complete', `result=${gs.result}`)

    // the mirror: the bunker ALONE is also a tickler — the mast still standing
    {
        const g2 = makeGame({ seed: 1 })
        g2.fuel = 100
        g2.heli.x = 320; g2.heli.y = 280; g2.heli.face = -Math.PI / 2
        let gd = 0
        while (g2.objectives[0].alive && gd++ < 12) shoot(g2, () => g2.objectives[0].hp)
        r.check('graph: bunker-first is no shortcut — the mast still stands, phase stays play',
            !g2.objectives[0].alive && g2.mast.alive && g2.mast.hp === 9 && g2.phase === 'play',
            `bunker=${g2.objectives[0].hp} mastHp=${g2.mast.hp} phase=${g2.phase}`)
        r.check('graph: and the tickler chatters there too (onemore)',
            g2.fx.some((e) => e.t === 'chatter' && e.key === 'onemore'))
    }
    // the bonus answers to no law: the dump dies in two hits, pays 250, and
    // the mission does not even notice (no tickler, no clear)
    {
        const g3 = makeGame({ seed: 1 })
        g3.fuel = 100
        g3.heli.x = 280; g3.heli.y = 530; g3.heli.face = -Math.PI / 2
        let gd = 0
        while (g3.objectives[1].alive && gd++ < 12) shoot(g3, () => g3.objectives[1].hp)
        r.check('dump: two hits drop it — 250 paid, phase untouched',
            !g3.objectives[1].alive && g3.objectives[1].hp === 0 && g3.phase === 'play' &&
            g3.score === 2 * 25 + 250,
            `hp=${g3.objectives[1].hp} phase=${g3.phase} score=${g3.score}`)
        r.check('dump: the explosion has its own voice (dumpkill fx + chatter)',
            g3.fx.some((e) => e.t === 'dumpkill') &&
            g3.fx.some((e) => e.t === 'chatter' && e.key === 'dumpkill'))
        r.check('dump: a bonus kill tickles nobody — mast and bunker still stand',
            g3.mast.alive && g3.mast.hp === 9 && g3.objectives[0].alive && g3.objectives[0].hp === 3)
    }
}

// ---------- 8. THE fuel budget (the issue's proof, both directions) ----------
{
    // 8a. the direct route: nose north from the insertion point on the start
    // tank — no primary is ever reached and the crash comes for you. The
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
    r.check('budget: and the direct route never touches the graph — bunker and dump stand',
        gs.objectives.every((o) => o.alive) && gs.objectives[0].hp === 3 && gs.objectives[1].hp === 2,
        `objectives=${JSON.stringify(gs.objectives.map((o) => [o.id, o.hp, o.alive]))}`)
    r.check('budget: and the pickets never even light the RWR on that lane',
        !rwrEver && gs.samLaunches === 0,
        `rwrEver=${rwrEver} launches=${gs.samLaunches}`)

    // 8b. the planner's canonical routes — every one FINISHES WITH FUEL TO
    // SPARE, and the margins are pinned as literals: the tank may not
    // silently grow, and neither may the rack. The graph's four proofs:
    //   default   — negotiate PICKET-1, mast first, bunker second (the order
    //               the nearest-primary rule picks)
    //   bunker1st — the SECOND primary order: bunker first, mast second
    //   slip      — evade: PICKET-1 slipped whole (alive at the end, zero
    //               launches — the envelope was never entered)
    //   bonus     — opts.bonus takes the DUMP: 5+2+9+3 = 19 of 22 shells
    // The {bonus, evade} combination is NOT flown: the dump corridor IS
    // PICKET-1's corridor, and a slip there is a committed wide arc the
    // stateless planner cannot express (README: honest gaps).
    const fly = (opts) => {
        const g = makeGame({ seed: 1 })
        let gd = 0
        while (g.phase !== 'over' && gd++ < 8000) step(g, plan(g, opts))
        return g
    }
    const bunk = (g) => g.objectives[0]
    const dump = (g) => g.objectives[1]

    const demo = fly()
    r.check('budget: the PLANNER clears the mission (mast-first, seed 1)',
        demo.result === 'complete' && !demo.mast.alive && !bunk(demo).alive,
        `result=${demo.result} tick=${demo.tick} score=${demo.score}`)
    r.check('budget: mast-first finishes with fuel to spare — margin pinned at 6..12',
        demo.fuel >= 6 && demo.fuel <= 12, `margin=${demo.fuel.toFixed(2)}`)
    r.check('budget: the depot was actually used (the sip happened)',
        demo.fx.some((e) => e.t === 'chatter' && e.key === 'refuel'))
    r.check('budget: PICKET-1 negotiated from outside its envelope — zero launches',
        !demo.sams[0].alive && demo.sams[0].hp === 0 && demo.samLaunches === 0 && demo.sams[1].alive,
        `p1=${demo.sams[0].hp} launches=${demo.samLaunches} p2alive=${demo.sams[1].alive}`)
    r.check('budget: the rack paid exactly 5+9+3 = 17 (the dump was left alone)',
        demo.rack === 5 && dump(demo).alive && dump(demo).hp === 2,
        `rack=${demo.rack} dump=${dump(demo).hp}`)

    const second = fly({ first: 'BUNKER' })
    r.check('budget: the SECOND primary order clears too (bunker-first)',
        second.result === 'complete' && !bunk(second).alive && !second.mast.alive,
        `result=${second.result} tick=${second.tick} score=${second.score}`)
    r.check('budget: bunker-first finishes with fuel to spare — margin pinned at 13..19',
        second.fuel >= 13 && second.fuel <= 19, `margin=${second.fuel.toFixed(2)}`)
    r.check('budget: the order is the player\'s — same rack spend, same quiet envelope',
        second.rack === 5 && second.samLaunches === 0 && second.sams[1].alive,
        `rack=${second.rack} launches=${second.samLaunches}`)

    const slip = fly({ evade: true })
    r.check('budget: the slip route clears — both primaries down, PICKET-1 WHOLE',
        slip.result === 'complete' && slip.sams[0].alive && slip.sams[0].hp === 5,
        `result=${slip.result} p1=${slip.sams[0].hp}/${slip.sams[0].alive}`)
    r.check('budget: the slip never earned a launch — the envelope was never entered',
        slip.samLaunches === 0 && !slip.rwr, `launches=${slip.samLaunches} rwr=${slip.rwr}`)
    r.check('budget: slipping pays — 12 shells (9+3), margin pinned at 30..37',
        slip.rack === 10 && slip.fuel >= 30 && slip.fuel <= 37,
        `rack=${slip.rack} margin=${slip.fuel.toFixed(2)}`)

    const greedy = fly({ bonus: true })
    r.check('budget: the bonus route clears the WHOLE graph — dump + both primaries',
        greedy.result === 'complete' && !dump(greedy).alive && !bunk(greedy).alive && !greedy.mast.alive,
        `result=${greedy.result} tick=${greedy.tick} score=${greedy.score}`)
    r.check('budget: the bonus fits — 5+2+9+3 = 19 shells, rack lands on 3',
        greedy.rack === 3 && greedy.samLaunches === 0, `rack=${greedy.rack} launches=${greedy.samLaunches}`)
    r.check('budget: and still finishes with fuel to spare — margin pinned at 7..13',
        greedy.fuel >= 7 && greedy.fuel <= 13, `margin=${greedy.fuel.toFixed(2)}`)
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