// armorcheck — ARMOR OPTIONAL (queue #7417, slices 1+2) audited in plain Node,
// no browser. sim.js + planner.js are pure, so the two-hit economy, the torch
// arc and the one-torch law, the fixed stage sequence, the power-up drops
// (bells, spread, shield, invincibility) and the autopilot's no-hit clear are
// provable offline against the SAME code the tab runs.
// Expectations are LITERAL numbers, not the sim's own constants — a check
// that imports the number it audits cannot see the number change (TETRIS #).
//
// The issue's proof (#7417): "levels are fixed sequences — prove a full clear
// with a perfect armor economy. A no-hit run is the attract demo's bar."
// That bar is check 8 below: the planner clears the act with hitsTaken === 0.
// Slice 2's laws (checks 9-17): the bells are authored and the torch's bite
// spends it; the gifts ride the seed; each power's economy law holds; death
// reverts to the torch; the loop restores the stage; and a powered run stays
// hash-for-hash deterministic.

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

// ---------- 9. the bells: authored, above the platforms (law 3 extends) ----------
{
    const gs = makeGame({ seed: 3 })
    r.check('bells: three authored bells ride the seed-independent stage',
        gs.bells.length === 3 && gs.bells.every((b) => b.alive) &&
        gs.bells[0].x === 222 && gs.bells[0].y === 120 &&
        gs.bells[1].x === 444 && gs.bells[1].y === 116 &&
        gs.bells[2].x === 660 && gs.bells[2].y === 120,
        gs.bells.map((b) => `${b.x},${b.y}`).join(' '))
    r.check('bells: a fresh run holds no gift, no drop, no fan',
        !gs.power.spread && !gs.power.shield && gs.power.invT === 0 &&
        gs.icons.length === 0 && gs.fan.length === 0)
}

// ---------- 10. the bite: the torch spends itself on the bell, the gift falls ----------
{
    const gs = makeGame({ seed: 1 })
    // the route a player finds: climb the first platform, throw at the bell
    gs.k.x = 205; gs.k.y = 148; gs.k.onGround = true; gs.k.facing = 1
    step(gs, { b: true })
    r.check('bell: the throw leaves the hand toward the bell', gs.torch !== null && gs.throws === 1)
    let broke = -1
    for (let t = 0; t < 30 && broke < 0; t++) {
        step(gs, {})
        if (!gs.bells[0].alive) broke = gs.tick
    }
    const bellFx = gs.fx.find((f) => f.t === 'bellbreak')
    r.check('bell: the torch bites the bell and is SPENT — one torch, one bite',
        broke > 0 && gs.torch === null && !!bellFx && gs.icons.length === 1,
        `broke at ${broke}, torch ${gs.torch ? 'alive' : 'spent'}, icons ${gs.icons.length}`)
    let settled = -1
    for (let t = 0; t < 120 && settled < 0; t++) {
        step(gs, {})
        if (gs.icons.length && gs.icons[0].settled) settled = gs.tick
    }
    r.check('bell: the gift falls and settles on its own platform',
        settled > 0 && gs.icons.length === 1 && Math.abs(gs.icons[0].y - 148) < 0.001,
        `settled at ${settled}, y=${gs.icons.length ? gs.icons[0].y : 'gone'}`)
    // walk into it: the grab takes the gift (seed 1's first bell is the shield)
    const type = gs.icons[0].type
    for (let t = 0; t < 40 && gs.icons.length; t++) step(gs, { right: true })
    r.check('bell: walking into the drop collects it',
        gs.icons.length === 0 &&
        (type === 'spread' ? gs.power.spread : type === 'shield' ? gs.power.shield : gs.power.invT > 0),
        `type=${type}`)
}

// ---------- 11. SPREAD: the fan rides every throw; the cadence law holds ----------
{
    const gs = makeGame({ seed: 1 })
    gs.power.spread = true
    // pin a spiker in the primary torch's descent path — the volley's bite
    gs.spikers[0] = { x: 140, x0: 140, x1: 140, dir: 1, alive: true, animT: 0 }
    gs.k.x = 60; gs.k.y = 190; gs.k.onGround = true
    step(gs, { b: true })
    r.check('spread: the throw opens a fan — two extra torches ride the volley',
        gs.torch !== null && gs.fan.length === 2 &&
        gs.fan[0].vy < gs.torch.vy && gs.fan[1].vy > gs.torch.vy,
        `fan vy ${gs.fan.map((f) => f.vy.toFixed(2)).join('/')} vs ${gs.torch.vy.toFixed(2)}`)
    const before = gs.throws
    step(gs, { b: true })
    r.check('spread: ONE volley at a time — the cadence law is untouched',
        gs.throws === before && gs.fan.length === 2)
    let guard = 0
    while ((gs.torch !== null || gs.fan.length) && guard++ < 400) step(gs, {})
    r.check('spread: the volley bites — the pinned spiker falls to the torch',
        gs.spikers[0].alive === false && gs.kills === 1 && gs.score === 150,
        `alive=${gs.spikers[0].alive} kills=${gs.kills} score=${gs.score}`)
    r.check('spread: the volley lands and the field clears',
        gs.torch === null && gs.fan.length === 0 && guard < 400, `guard=${guard}`)
}

// ---------- 12. SHIELD: the third layer — pops, plates stay, ledger untouched ----------
{
    const gs = makeGame({ seed: 1 })
    gs.power.shield = true
    // force the hit: seat the knight on the nearest patrol (the notch's recipe)
    let nearest = null
    for (const s of gs.spikers) {
        if (s.alive && (nearest === null || Math.abs(s.x - gs.k.x) < Math.abs(nearest.x - gs.k.x))) nearest = s
    }
    gs.k.x = nearest.x
    step(gs, {})
    r.check('shield: the hit pops the shield — plates stay, ledger untouched',
        gs.power.shield === false && gs.k.armor === 1 && gs.hitsTaken === 0 &&
        gs.k.grace === 32 && gs.fx.some((f) => f.t === 'shieldpop'),
        `shield=${gs.power.shield} armor=${gs.k.armor} hits=${gs.hitsTaken} grace=${gs.k.grace}`)
    // no chain: after the short mercy the NEXT contact strips, the one after kills
    let strip = -1, death = -1
    for (let t = 0; t < 900 && death < 0; t++) {
        step(gs, {})
        if (strip < 0 && gs.k.armor === 0) strip = gs.tick
        if (gs.k.dead) death = gs.tick
    }
    r.check('shield: then the economy runs true — strip, then death, ledger two',
        strip > 0 && death > 0 && gs.hitsTaken === 2,
        `strip=${strip} death=${death} hits=${gs.hitsTaken}`)
}

// ---------- 13. INVINCIBLE: the ledger freezes; the pit still kills ----------
{
    const gs = makeGame({ seed: 1 })
    gs.power.invT = 360
    let nearest = null
    for (const s of gs.spikers) {
        if (s.alive && (nearest === null || Math.abs(s.x - gs.k.x) < Math.abs(nearest.x - gs.k.x))) nearest = s
    }
    gs.k.x = nearest.x
    for (let t = 0; t < 60; t++) step(gs, {})
    r.check('invincibility: sixty ticks inside a patrol — nothing lands, ledger frozen',
        gs.hitsTaken === 0 && gs.k.armor === 1 && !gs.k.dead && gs.power.invT === 300,
        `hits=${gs.hitsTaken} invT=${gs.power.invT}`)
    gs.power.invT = 2
    step(gs, {})
    step(gs, {})
    r.check('invincibility: brief — the ticks burn down to zero', gs.power.invT === 0)
    // the pit is the exception the cabinet makes — invincibility is not worn
    const gs2 = makeGame({ seed: 1 })
    gs2.power.invT = 360
    gs2.k.x = 318; gs2.k.y = 190; gs2.k.vy = 1; gs2.k.onGround = false
    let died = -1
    for (let t = 0; t < 60 && died < 0; t++) { step(gs2, {}); if (gs2.k.dead) died = gs2.tick }
    const cause = gs2.fx.find((f) => f.t === 'death')
    r.check('invincibility: the pit still kills — the drop kills whatever it is wearing',
        died > 0 && cause && cause.cause === 'pit', `cause=${cause ? cause.cause : 'none'}`)
}

// ---------- 14. death reverts to the torch; the stage keeps its truth ----------
{
    const gs = makeGame({ seed: 1 })
    gs.power.spread = true; gs.power.shield = true; gs.power.invT = 200
    gs.icons.push({ type: 'inv', x: 100, y: 190, vx: 0, vy: 0, settled: true, taken: false })
    // a fan torch over the pit: still flying when the curtain falls — only the
    // respawn's own clearing can empty it (the death spin freezes the field)
    gs.fan.push({ x: 318, y: 100, vx: 0, vy: -1, spin: 0, t: 0 })
    gs.bells[1].alive = false
    gs.k.x = 318; gs.k.y = 200; gs.k.vy = 2; gs.k.onGround = false
    let guard = 0
    while (!gs.k.dead && guard++ < 60) step(gs, {})
    r.check('death: the pit takes the powered knight', gs.k.dead && guard < 60)
    for (let t = 0; t < 120; t++) step(gs, {})
    r.check('death: the squire re-plates — and every gift is LOST (back to the torch)',
        gs.k.armor === 1 && !gs.power.spread && !gs.power.shield && gs.power.invT === 0 &&
        gs.torch === null && gs.fan.length === 0,
        `armor=${gs.k.armor} spread=${gs.power.spread} shield=${gs.power.shield} inv=${gs.power.invT}`)
    r.check('death: the stage keeps its truth — the broken bell stays broken, the drop stays',
        gs.bells[1].alive === false && gs.bells[0].alive === true && gs.icons.length === 1,
        `bells ${gs.bells.filter((b) => b.alive).length}/3, icons ${gs.icons.length}`)
}

// ---------- 15. the loop restores the stage ----------
{
    const gs = makeGame({ seed: 1 })
    gs.bells[0].alive = false
    gs.power.spread = true
    gs.k.x = CFG.EXIT_X
    step(gs, {})
    r.check('loop: the gate ends the act', gs.phase === 'clear')
    for (let t = 0; t < 152; t++) step(gs, {})
    r.check('loop: the act starts over — bells restored, field clear, score kept',
        gs.loop === 1 && gs.bells.every((b) => b.alive) && gs.icons.length === 0 &&
        gs.fan.length === 0 && !gs.power.spread && gs.score >= 1000,
        `loop=${gs.loop} score=${gs.score}`)
}

// ---------- 16. seeded contents: the bell's gift rides the seed ----------
{
    // ring all three bells through REAL torch throws (the route a player
    // finds) and read the gifts — the literals pin the seeded sequence; a
    // change to the RNG or the type order turns this red on purpose
    const ringAll = (seed) => {
        const gs = makeGame({ seed })
        const seats = [[205, 148], [430, 144], [645, 148]]
        const types = []
        for (let i = 0; i < 3; i++) {
            gs.k.x = seats[i][0]; gs.k.y = seats[i][1]; gs.k.onGround = true; gs.k.facing = 1
            gs.torch = null
            step(gs, { b: true })
            for (let t = 0; t < 40 && gs.bells[i].alive; t++) step(gs, {})
            if (gs.bells[i].alive) return null
            types.push(gs.icons.pop().type)
        }
        return types
    }
    const o1 = ringAll(1), o42 = ringAll(42)
    r.check('bell contents: the gift rides the seed — literal orders pinned',
        JSON.stringify(o1) === '["shield","inv","inv"]' &&
        JSON.stringify(o42) === '["inv","shield","spread"]',
        `seed1 ${o1} seed42 ${o42}`)
    r.check('bell contents: the same seed rings the same gifts',
        JSON.stringify(ringAll(1)) === JSON.stringify(o1))
}

// ---------- 17. determinism with the power system live ----------
{
    // a scripted run that rings, collects and keeps throwing (seed 5's first
    // bell is the spread — the fan's physics ride the hash too)
    const RUN = 500
    const MARKS = [49, 99, 199, 399, 499]
    const run = (seed) => {
        const gs = makeGame({ seed })
        gs.k.x = 205; gs.k.y = 148; gs.k.onGround = true
        const hashes = {}
        for (let t = 0; t < RUN; t++) {
            const pad = {}
            if (t === 1) pad.b = true                      // ring the first bell
            if (t >= 6 && t < 24) pad.right = true         // walk into the drop
            if (t >= 30 && t % 14 === 0) pad.b = true      // keep throwing
            step(gs, pad)
            if (MARKS.includes(gs.tick)) hashes[gs.tick] = stateHash(gs)
        }
        return { gs, hashes }
    }
    const A = run(5), B = run(5)
    r.check('determinism: the powered run is hash-for-hash identical',
        MARKS.every((t) => typeof A.hashes[t] === 'number' && A.hashes[t] === B.hashes[t]) &&
        stateHash(A.gs) === stateHash(B.gs),
        MARKS.map((t) => `${t}:${A.hashes[t] >>> 0}`).join(' '))
    r.check('determinism: the scripted run really rang, collected and threw',
        A.gs.bells[0].alive === false && A.gs.throws >= 4 && A.gs.tick === RUN,
        `bells0 alive=${A.gs.bells[0].alive} throws=${A.gs.throws}`)
}

r.exit()