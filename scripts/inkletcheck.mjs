// INKLET — the level audit. No browser, no dev server, ~1 s.
//
//   npm run inkletcheck             # rules + winnability + slack + replay
//   npm run inkletcheck -- --mutate # prove the audit can fail: load-bearing
//                                   # mechanisms removed, the solver must LOSE
//
// Why this exists: INKLET is a draw-to-life physics puzzle — a level that
// cannot be cleared, an ink budget that is not slack for a human hand, or a
// sim that is not a pure function (attract mode IS a replay) all ship broken
// and look fine in a screenshot. Everything is decided inside physics.js, so
// the gate runs the SAME solver the attract demo performs: draw the level's
// own recipes, release, simulate. No peeks, no shortcuts.
//
// Three claims ride on top of winnability:
//  - THE SLACK RULE (lemcheck shape): a perfect solver winning is NOT humanly
//    winnable. The budget must exceed the cheapest recipe by a margin, and a
//    budget of cost-1 must make the solver LOSE (the budget is load-bearing).
//  - replay is real: two runs of one script agree on stateHash; a script with
//    one moved point does not.
//  - --mutate proves the audit can fail: strip the wind / the band / the well
//    and the solver must lose every level it was winning.

import { createSim, solveLevel, strokeCost, stateHash, STROKE_R } from '../src/games/Inklet/physics.js'
import { LEVELS } from '../src/games/Inklet/levels.js'
import {
    newSketch, bakeSketch, clampInk, starsFor, playableReason, codeFromSketch, sketchFromCode,
    validateSketch, SKETCH_INK_MIN, SKETCH_INK_MAX, SKETCH_WELL_R, SHELF_CAP, SKETCH_KINDS,
} from '../src/games/Inklet/userlevels.js'

const MUT = process.argv.slice(2).includes('--mutate')
const MARGIN = 60 // ink the budget must keep over the cheapest recipe

let pass = 0
const fails = []
const ok = (c, m) => { if (c) pass++; else fails.push(m) }
const section = (s) => console.log(`\n\x1b[1m${s}\x1b[0m`)

// a plain test bed: one shelf, one droplet, nothing else
const TEST = {
    name: 'TEST', ink: 300,
    spawn: { x: 100, y: 100 },
    well: { x: 100, y: 400, r: 26 },
    killY: 660,
    segs: [], winds: [], stars: [0, 0], solutions: [],
}

// ------------------------------------------------------------- core rules ----
section('CORE RULES (the verbs, asserted on the real sim)')
{
    // ink accounting: draw spends exactly the polyline length
    const sim = createSim(TEST)
    const before = sim.ink
    const r = sim.draw([[100, 300], [300, 300]])
    ok(r.ok, 'a 200px stroke was rejected on an empty bed')
    ok(Math.abs(before - sim.ink - 200) < 1e-6, `ink spent ${before - sim.ink} for a 200px stroke — accounting is wrong`)

    // overspend is rejected, nothing drawn
    const r2 = sim.draw([[0, 500], [400, 500]])
    ok(!r2.ok && r2.reason === 'ink', `a 400px stroke on ${sim.ink}px left was ${r2.ok ? 'ACCEPTED' : `rejected '${r2.reason}'`} — the budget is not enforced`)
    ok(sim.strokes.length === 1, 'a rejected stroke still landed in the world')

    // undo refunds exactly
    const u = sim.undo()
    ok(u.ok && Math.abs(sim.ink - before) < 1e-6, `undo refunded ${before - sim.ink}px, expected 0`)
    ok(sim.undo().reason === 'empty', 'undo on an empty board returned ok')

    // release: once, and only once
    const sim2 = createSim(TEST)
    ok(sim2.pinned, 'the droplet starts pinned')
    sim2.step()
    ok(sim2.x === TEST.spawn.x && sim2.y === TEST.spawn.y, 'a pinned droplet moved — the pin does not hold')
    ok(sim2.release() === true, 'release returned false on a pinned droplet')
    ok(sim2.release() === false, 'release returned true twice — the droplet released twice')

    // drawn ink is solid: the droplet lands on a stroke, not through it
    const sim3 = createSim(TEST)
    sim3.draw([[40, 220], [260, 220]])
    sim3.release()
    for (let t = 0; t < 120 && !sim3.dead && !sim3.won; t++) sim3.step()
    ok(sim3.contact && sim3.y < 220, `the droplet passed through a drawn stroke (y=${Math.round(sim3.y)}) — ink is not solid`)

    // spikes kill
    const dieReason = (sim) => {
        let reason = null
        for (let t = 0; t < 300 && !sim.dead && !sim.won; t++) {
            for (const e of sim.step()) if (e.kind === 'die') reason = e.reason
        }
        return reason
    }
    const sim4 = createSim({ ...TEST, segs: [{ x1: 0, y1: 220, x2: 300, y2: 220, r: 4, kind: 'spike' }] })
    sim4.release()
    ok(dieReason(sim4) === 'spike', `spikes did not kill (dead=${sim4.dead}) — spikes are decoration`)

    // the pit kills (well moved aside — the droplet must not win on the way down)
    const sim5 = createSim({ ...TEST, well: { x: 900, y: 400, r: 26 } })
    sim5.release()
    ok(dieReason(sim5) === 'pit', 'the droplet fell past killY without dying')

    // the well wins
    const sim6 = createSim(TEST)
    sim6.release()
    for (let t = 0; t < 300 && !sim6.dead && !sim6.won; t++) sim6.step()
    ok(sim6.won, 'the droplet fell straight into the well and did not win')

    // events drain: step() returns them once, then silence
    const sim7 = createSim(TEST)
    const ev1 = sim7.step()
    const ev2 = sim7.step()
    ok(Array.isArray(ev1) && ev2.length === 0, 'step() re-delivered events — the drain is broken')

    // the bounce event carries the contact normal + struck segment (#9757 #2):
    // the shell rings the band it struck, so the event must say which way the
    // surface pushed and what was hit — a unit normal pointing away from it.
    const sim8 = createSim({ ...TEST, segs: [{ x1: 0, y1: 300, x2: 300, y2: 300, r: 6, kind: 'bounce' }] })
    sim8.release()
    let bounce = null
    for (let t = 0; t < 240 && !bounce; t++) {
        for (const e of sim8.step()) if (e.kind === 'bounce') bounce = e
    }
    ok(bounce && bounce.speed > 90, `a band hit did not emit a bounce event (got ${bounce ? Math.round(bounce.speed) : 'none'}) — the band is deaf`)
    ok(bounce && Math.abs(Math.hypot(bounce.nx, bounce.ny) - 1) < 0.01, 'the bounce normal is not unit — the ring would deform along the wrong axis')
    ok(bounce && bounce.ny < 0, 'the bounce normal points into the surface — a droplet falling from above must be pushed along −n')
    ok(bounce && bounce.seg && bounce.seg.kind === 'bounce', 'the bounce event does not carry the struck segment — the shell cannot tell band from ground')
}

// ------------------------------------------------------------- solvability ----
const solves = []
for (let i = 0; i < LEVELS.length; i++) {
    const level = LEVELS[i]
    const r = solveLevel(level)
    solves.push(r)
    section(`LEVEL ${i} — ${level.name}`)
    ok(r.win === true, `${level.name}: NO recipe wins — the level is furniture`)
    if (!r.win) continue
    ok(r.cost <= level.ink, `${level.name}: cheapest recipe costs ${r.cost} over budget ${level.ink}`)
    ok(r.ticks < 1500, `${level.name}: solver timed out`)
    ok(r.cost <= level.stars[0], `${level.name}: 3-star threshold ${level.stars[0]} is below the cheapest route (${r.cost}) — 3 stars unreachable`)
    ok(level.stars[0] < level.stars[1], `${level.name}: star thresholds not ordered`)
}

// --------------------------------------------------------------- slack rule ----
section('THE SLACK RULE (budget must be slack for a human hand)')
for (let i = 0; i < LEVELS.length; i++) {
    const level = LEVELS[i]
    const r = solves[i]
    if (!r.win) continue
    const slack = level.ink - r.cost
    ok(slack >= MARGIN, `${level.name}: only ${slack}px of slack over the cheapest route (${r.cost}/${level.ink}) — margin is ${MARGIN}. A human who draws one stroke wide has lost.`)
    // one ink less than the FULL budget must still win: the budget is not
    // tuned to the knife edge of the recipe
    const r2 = solveLevel(level, level.ink - 1)
    ok(r2.win, `${level.name}: does not win with budget-1 (${level.ink - 1}) — zero slack in the meter itself`)
    // PROBE THAT CAN FAIL: one ink less than the CHEAPEST recipe must lose.
    // If this passes green, the budget check could never catch a too-tight level.
    const r3 = solveLevel(level, r.cost - 1)
    ok(!r3.win, `${level.name}: STILL WINS with budget ${r.cost - 1} (below its own cheapest recipe) — the budget is not load-bearing`)
}

// -------------------------------------------------------------- determinism ----
section('DETERMINISTIC REPLAY (attract mode IS this replay)')
{
    // THE WELLHOUSE: the longest chain (bridge -> fan -> deflector -> catcher),
    // every stroke position-sensitive, so any desync lands in the hash.
    const level = LEVELS.find((l) => l.name === 'THE WELLHOUSE')
    const r = solveLevel(level)
    ok(r.win, 'wellhouse unsolvable — replay section has nothing to replay')
    if (r.win) {
        const replay = (sol) => {
            const sim = createSim(level)
            for (const pts of sol.strokes) sim.draw(pts)
            sim.release()
            for (let t = 0; t < 1500 && !sim.dead && !sim.won; t++) sim.step()
            return sim
        }
        const a = replay(r.solution)
        const b = replay(r.solution)
        ok(stateHash(a) === stateHash(b), 'two replays of one script disagree — the sim is not a pure function')
        ok(a.won && b.won, 'replay of the winning script did not win')
        // tamper: move ONE point of the first stroke by 3px. The stroke cost
        // (and therefore the hash) must change — the probe must be able to fail.
        const tampered = {
            ...r.solution,
            strokes: r.solution.strokes.map((s, i) => (i === 0 ? s.map((p, j) => (j === 0 ? [p[0] + 3, p[1]] : p)) : s)),
        }
        const c = replay(tampered)
        ok(stateHash(c) !== stateHash(a) || c.won !== a.won,
            'the hash ignored a 3px stroke move — the determinism check could not catch a desync')
    }
}

// ------------------------------------------------------------------ mutate ----
if (MUT) {
    section('MUTATIONS (the audit must be able to fail)')
    // M1: strip the wind — THE FAN and THE WELLHOUSE must become unsolvable.
    for (const name of ['THE FAN', 'THE WELLHOUSE']) {
        const level = LEVELS.find((l) => l.name === name)
        const r = solveLevel({ ...level, winds: [] })
        ok(!r.win, `${name}: still wins with ZERO wind — the fan is decoration, not a mechanic`)
    }
    // M4: strip the rubber band — THE TRAMPOLINE must become unsolvable.
    // Every recipe rides the rebound; without the band the droplet dies on
    // the spikes before any catcher is touched (#9747).
    {
        const level = LEVELS.find((l) => l.name === 'THE TRAMPOLINE')
        const r = solveLevel({ ...level, segs: level.segs.filter((s) => s.kind !== 'bounce') })
        ok(!r.win, 'THE TRAMPOLINE: still wins with ZERO band — the trampoline is decoration, not a mechanic')
    }
    // M2: neutralise the well — every level must become unsolvable.
    for (const level of LEVELS) {
        const r = solveLevel({ ...level, well: { ...level.well, r: 0 } })
        ok(!r.win, `${level.name}: still wins with a zero-radius well — win detection is decoration`)
    }
    // M3: spikes become ground — the trap levels must change behaviour.
    // (THE GAP's decoy recipes die on spikes; with spikes as ground they
    // would roll on. The solver's cheapest route must still win, so this
    // mutation is checked by the slack section instead — here we only pin
    // that spike death exists at all.)
    const sim = createSim({ ...TEST, segs: [{ x1: 0, y1: 220, x2: 300, y2: 220, r: 4, kind: 'spike' }] })
    sim.release()
    for (let t = 0; t < 120 && !sim.dead && !sim.won; t++) sim.step()
    ok(sim.dead, 'spikes did not kill under mutation — the hazard arm is dead')
}

// ---------------------------------------------------------- user sketches ---- (#9798)
// the sketch mode's pure logic, audited in node: the shape of a sketch, its
// bake into a level the real createSim accepts, and the share codes. The
// shelf storage and the editor are DOM-side — they ride on these guarantees.
section('USER SKETCHES')
{
    // a sketch with everything: a floor stroke, a well under the spawn
    const sk = newSketch(3)
    sk.name = 'TEST BED ★'
    sk.ink = 900
    sk.spawn = { x: 480, y: 100 }
    sk.well = { x: 480, y: 400 }
    sk.strokes = [{ kind: 'ground', pts: [[200, 500], [480, 520], [760, 500]] }]

    // the gate: no well, no play
    ok(playableReason({ ...sk, well: null }) !== null, 'a well-less sketch was declared playable')
    ok(bakeSketch({ ...sk, well: null }) === null, 'bake produced a level from a well-less sketch')
    ok(playableReason(sk) === null, 'a complete sketch was refused')

    // the bake: strokes expand to tagged capsules with the campaign's radii
    const lv = bakeSketch(sk)
    ok(lv && lv.segs.length === 2, `bake produced ${lv ? lv.segs.length : 0} segs from a 2-point stroke`)
    ok(lv.segs.every((s) => s.user === true), 'a baked seg lost its user tag — the shell would double-draw')
    ok(lv.segs.every((s) => s.r === 6), 'a ground seg lost the campaign radius (6)')
    ok(lv.well.r === SKETCH_WELL_R, 'the baked well lost the campaign radius')
    ok(lv.ink === 900 && lv.killY === sk.killY, 'the bake lost the budget or the pit line')

    // the bake rides the REAL physics: a drop straight into the well wins
    {
        const sim = createSim(lv)
        sim.release()
        let won = false
        for (let t = 0; t < 600 && !sim.dead && !sim.won; t++) { sim.step(); if (sim.won) won = true }
        ok(won, 'a baked sketch with the well under the spawn did not win — the bake broke the sim contract')
    }

    // every nib kind bakes to a live sim without throwing, at the campaign radii
    for (const kind of SKETCH_KINDS) {
        const s2 = { ...sk, strokes: [{ kind, pts: [[100, 300], [300, 320], [500, 300]] }] }
        const l2 = bakeSketch(s2)
        ok(l2 && l2.segs.length === 2, `kind ${kind} did not bake to segments`)
        const want = kind === 'ink' ? STROKE_R : kind === 'spike' ? 4 : 6
        ok(l2.segs.every((s) => s.r === want), `kind ${kind} baked at r=${l2.segs[0].r}, want ${want}`)
        let threw = false
        try { const sim = createSim(l2); sim.release(); for (let t = 0; t < 120 && !sim.dead && !sim.won; t++) sim.step() } catch { threw = true }
        ok(!threw, `kind ${kind} threw inside createSim/step`)
    }

    // stars by budget economy: a third of the budget is a masterpiece
    ok(starsFor(300, 1200) === 3, 'spending a quarter of the budget did not earn 3 stars')
    ok(starsFor(408, 1200) === 3, 'spending exactly 34% did not earn 3 stars')
    ok(starsFor(409, 1200) === 2, 'spending 34.1% still earned 3 stars — the threshold is soft')
    ok(starsFor(804, 1200) === 2, 'spending exactly 67% did not earn 2 stars')
    ok(starsFor(805, 1200) === 1, 'spending 67.1% still earned 2 stars')
    ok(starsFor(1200, 1200) === 1, 'spending the whole budget earned more than 1 star')

    // the ink clamp: the budget never leaves the page
    ok(clampInk(99999) === SKETCH_INK_MAX, 'clampInk let the budget past the maximum')
    ok(clampInk(-5) === SKETCH_INK_MIN, 'clampInk let the budget below the minimum')
    ok(clampInk(NaN) === 1200, 'clampInk did not fall back to the default on NaN')

    // codes: round-trip, UTF-8, and refusal of garbage
    const code = codeFromSketch(sk)
    ok(code.startsWith('INK1.'), 'a sketch code lost its INK1. prefix')
    const back = sketchFromCode(code)
    ok(back.ok, `a good code was refused: ${back.why}`)
    ok(back.sketch.name === sk.name, 'the code round-trip mangled a UTF-8 name')
    ok(back.sketch.ink === sk.ink, 'the code round-trip changed the budget')
    ok(back.sketch.well.x === sk.well.x && back.sketch.well.y === sk.well.y, 'the code round-trip moved the well')
    ok(back.sketch.strokes.length === 1 && back.sketch.strokes[0].kind === 'ground', 'the code round-trip lost a stroke')
    ok(back.sketch.strokes[0].pts.length === 3, 'the code round-trip lost stroke points')
    // a well-less sketch shares too (work in progress): the code says no well
    const code2 = codeFromSketch({ ...sk, well: null })
    const back2 = sketchFromCode(code2)
    ok(back2.ok && back2.sketch.well === null, 'a well-less sketch did not round-trip as well-less')
    for (const bad of ['', 'nope', 'INK1.', 'INK1.!!!!', 'INK2.abc', '   ']) {
        ok(!sketchFromCode(bad).ok, `the code parser accepted garbage: ${JSON.stringify(bad)}`)
    }

    // validate: an old or hand-edited save can never crash play
    ok(!validateSketch({ ...sk, v: 2 }).ok, 'validate accepted a future-version sketch')
    ok(!validateSketch(null).ok, 'validate accepted null')
    const v = validateSketch({ v: 1, name: 42, ink: 'lots', spawn: null, well: null, killY: -99, strokes: [{ kind: 'ink', pts: [[0, 0], ['x', 5]] }, { kind: 'plasma', pts: [[1, 1], [2, 2]] }, null] })
    ok(v.ok, `validate refused a repairable sketch: ${v.why}`)
    ok(v.sketch.name === 'SKETCH', 'validate did not replace a non-string name')
    ok(v.sketch.ink === 1200, 'validate did not fall back to the default ink')
    ok(v.sketch.strokes.length === 0, 'validate kept malformed strokes')
    const v2 = validateSketch({ v: 1, name: 'x'.repeat(80), ink: 1e9, spawn: { x: -500, y: 99999 }, well: { x: 1e9, y: -1e9 }, killY: 1e9, strokes: [] })
    ok(v2.ok && v2.sketch.name.length <= 24, 'validate let a runaway name through')
    ok(v2.sketch.ink === SKETCH_INK_MAX, 'validate let a runaway budget through')
    ok(v2.sketch.spawn.x >= 20 && v2.sketch.spawn.y <= 540, 'validate let a spawn off the page')
    ok(v2.sketch.well.x <= 940 && v2.sketch.well.y >= 20, 'validate let a well off the page')
    ok(v2.sketch.killY <= 900, 'validate let a pit line off the world')

    // the shelf cap is a number the shell can trust
    ok(Number.isInteger(SHELF_CAP) && SHELF_CAP > 0 && SHELF_CAP <= 64, 'SHELF_CAP is not a sane integer')

    // determinism: the same sketch always bakes to the same machine
    ok(stateHash(createSim(bakeSketch(sk))) === stateHash(createSim(bakeSketch(JSON.parse(JSON.stringify(sk))))), 'the same sketch baked to two different sims')
}

// ------------------------------------------------------------------- verdict ----
console.log(`\n${pass} passed, ${fails.length} failed`)
for (const f of fails) console.log(`  FAIL: ${f}`)
process.exit(fails.length ? 1 : 0)
