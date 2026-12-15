// whipcandlecheck — WHIP & CANDLE slice 2 (both halls) audited in plain
// Node, no browser.
//
// The contract: sim.js is pure (deterministic ticks, no randomness, no DOM),
// so the whip's three charge tiers, the candle→heart drop (and its room
// lock), the stair, the descent, the foes' arc-throw discipline, the score
// ledger and the end-states are all provable offline against the SAME code
// the tab runs. Expectations are LITERAL numbers, not the sim's own
// constants — a check that imports the number it audits cannot see it change.
//
// And the check must be able to FAIL: test 6 arms the same autopilot against
// a tougher Iron Knight and demands the run does NOT clear — proof that
// test 3's victory is earned by the rules, not vacuous.

import { readFileSync } from 'node:fs'
import { spawnSync } from 'node:child_process'
import { makeGame, step, stateHash, SPAWN_X, SKEL_HP } from '../src/games/WhipAndCandle/sim.js'
import { plan } from '../src/games/WhipAndCandle/planner.js'
import { plant, pull } from './lib/mutateguard.mjs'

let failures = 0
const ok = (name, cond, detail = '') => {
    if (cond) console.log(`  ok  ${name}${detail ? ` — ${detail}` : ''}`)
    else { failures++; console.log(`FAIL  ${name}${detail ? ` — ${detail}` : ''}`) }
}

const run = (gs, inputFn, ticks) => {
    for (let i = 0; i < ticks && !gs.end; i++) { gs.events.length = 0; step(gs, inputFn(gs, i)) }
    return gs
}

// ---------------------------------------------------------------- 1. deterministic replay
{
    const a = makeGame()
    const b = makeGame()
    const input = (gs, i) => ({ right: i % 50 < 30, a: i % 37 < 20, b: i % 29 < 3 })
    run(a, input, 600)
    run(b, input, 600)
    ok('deterministic replay', stateHash(a) === stateHash(b), `hash ${stateHash(a)}`)
    ok('hash moves with input', stateHash(a) !== stateHash(makeGame()))
}

// ---------------------------------------------------------------- 2. the three charge tiers
{
    // tap: press 3 ticks, release — the shortest slash fires
    const tap = makeGame()
    for (let i = 0; i < 3; i++) step(tap, { a: true })
    step(tap, { a: false })
    ok('tap fires a slash', tap.player.state === 'whip' && tap.stats.t1 === 1, `state ${tap.player.state}`)
    const tapReach = tap.player.whipReach

    // hold 21 ticks: mid charge is still charging (the edge tick opens the
    // charge, then each held tick adds one); release earns the longer slash
    const hold = makeGame()
    for (let i = 0; i < 21; i++) step(hold, { a: true })
    ok('hold 21 is still charging', hold.player.state === 'charge' && hold.player.charge === 20)
    step(hold, { a: false })
    const holdReach = hold.player.whipReach
    ok('hold fires the middle slash', hold.stats.t2 === 1 && holdReach > tapReach, `reach ${holdReach} > ${tapReach}`)

    // hold 40 ticks: FULL charge — the longest slash, and it took real holding
    const full = makeGame()
    let charged = false
    for (let i = 0; i < 40; i++) { step(full, { a: true }); if (full.player.charge >= 32) charged = true }
    step(full, { a: false })
    ok('full charge fires the long slash', full.stats.t3 === 1 && full.player.whipReach > holdReach && charged,
        `reach ${full.player.whipReach} > ${holdReach}`)
    ok('reach is strictly ordered', tapReach < holdReach && holdReach < full.player.whipReach,
        `${tapReach} < ${holdReach} < ${full.player.whipReach}`)
}

// ---------------------------------------------------------------- 3. the autopilot clears BOTH halls
{
    const gs = makeGame()
    let ticks = 0
    const rooms = new Set([0])
    let descended = 0
    while (!gs.end && ticks < 3600) {
        step(gs, plan(gs))
        for (const e of gs.events) {
            if (e.t === 'arrive') rooms.add(e.room)
            if (e.t === 'descend') descended++
        }
        gs.events.length = 0
        ticks++
    }
    ok('both halls clear', gs.phase === 'won' && !!gs.end && gs.end.reason === 'cleared', `${ticks} ticks`)
    ok('the descent was actually walked', descended >= 1 && rooms.has(1), `descents ${descended}, rooms {${[...rooms]}}`)
    ok('both candles were actually broken', !gs.candle.alive && !gs.ironCandle.alive)
    ok('both drops were actually banked', gs.stats.hearts === 2 && gs.hearts === 2 && gs.heart === null,
        `hearts ${gs.hearts}`)
    ok('both foes are down', gs.stats.kills === 2 && gs.skeleton.hp <= 0 && gs.knight.hp <= 0,
        `skel ${gs.skeleton.hp}, knight ${gs.knight.hp}`)
    // the ledger, recomputed by hand — room 0: candle 100 + heart 100 +
    // bonewright 500; room 1: iron candle 100 + iron heart 100 + Iron
    // Knight 750 = 1650
    ok('score ledger is exactly 1650', gs.score === 1650, `score ${gs.score}`)
    ok('the demo used the FULL charge', gs.stats.t3 >= 1, `t3 ×${gs.stats.t3}`)
    ok('no lives were lost', gs.lives === 3, `lives ${gs.lives}`)
    ok('the clock never ran out', gs.timeLeft > 0, `${Math.floor(gs.timeLeft / 60)}s left`)
}

// ---------------------------------------------------------------- 4. hurt, lives and the end
{
    const gs = makeGame()
    // walk blindly: never attack, never dodge — the halls (and the descent
    // they force) wear the keeper down to the last life
    let sawHurt = false
    let ticks = 0
    while (!gs.end && ticks < 7200) {
        step(gs, { right: true })
        for (const e of gs.events) if (e.t === 'hit') sawHurt = true
        gs.events.length = 0
        ticks++
    }
    ok('blind aggression gets you hurt', sawHurt)
    ok('the run ends lost', gs.phase === 'lost' && !!gs.end, `${ticks} ticks, reason ${gs.end && gs.end.reason}`)
    ok('lives are spent to the last', gs.lives === 0 && gs.player.hp <= 0)
}

// ---------------------------------------------------------------- 5. the candle drop is ammo, and it waits in its hall
{
    const gs = makeGame()
    gs.candle.alive = false
    gs.heart = { x: gs.player.x + 30, y: 203, vy: 0, restY: 203, landed: true, room: 0 }
    const hpBefore = gs.player.hp
    run(gs, (g) => ({ right: g.heart && g.heart.x > g.player.x }), 60)
    ok('a heart banks as ammo', gs.hearts === 1 && gs.stats.hearts === 1)
    ok('a heart does not heal', gs.player.hp === hpBefore, `hp ${gs.player.hp}`)

    // a heart left behind waits: the same drop, stood on in the OTHER hall,
    // does not bank (the pickup is room-locked)
    const gs2 = makeGame()
    gs2.room = 1
    gs2.player.x = 200; gs2.player.y = 208
    gs2.heart = { x: 200, y: 203, vy: 0, restY: 203, landed: true, room: 0 }
    run(gs2, () => ({}), 30)
    ok('a left-behind heart waits in its hall', gs2.heart !== null && gs2.hearts === 0,
        `heart ${gs2.heart ? 'still there' : 'gone'}, banked ${gs2.hearts}`)
}

// ---------------------------------------------------------------- 6. the check can fail: a tougher Iron Knight is NOT cleared
{
    const gs = makeGame()
    gs.knight.hp = 60 // the same autopilot, against 15× the iron
    gs.player.hp = 999  // and an immortal keeper, so no respawn can reset the mutation
    let ticks = 0
    while (!gs.end && ticks < 3600) { step(gs, plan(gs)); gs.events.length = 0; ticks++ }
    ok('a 60-hp Iron Knight survives the autopilot', !(gs.phase === 'won') && gs.knight.hp > 0,
        `${ticks} ticks, knight hp ${gs.knight.hp}, player hp ${gs.player.hp}, phase ${gs.phase}`)
}

// ---------------------------------------------------------------- 7. the quiver economy — slice 4 (#7415)
{
    // Hearts are the whip's bank, and the bank is spendable: hold down on the
    // floor (crouch) and press A — the keeper hurls a dagger for one heart.
    // Flat, fast, 1 damage; the throw locks the body for its pose.
    const gs = makeGame()
    gs.hearts = 2
    gs.player.x = 120
    step(gs, { down: true, a: true })
    ok('a crouched throw spends exactly one heart and locks the throw',
        gs.player.state === 'throw' && gs.stats.thrown === 1 && gs.hearts === 1,
        `state ${gs.player.state}, hearts ${gs.hearts}, thrown ${gs.stats.thrown}`)
    // spawned at the keeper's hand (+10, chest height), already one tick of
    // flight along — flat, at the facing
    ok('the dagger spawns at the keeper, flying flat at the facing',
        gs.daggers.length === 1 && gs.daggers[0].vx === 3.4 && gs.daggers[0].y === 182 &&
        Math.abs(gs.daggers[0].x - 133.4) < 0.001,
        `dagger ${gs.daggers.length ? `${gs.daggers[0].x},${gs.daggers[0].y} vx ${gs.daggers[0].vx}` : 'none'}`)
    step(gs, { down: true })
    ok('the throw holds its pose — the body is committed', gs.player.state === 'throw')

    // the bonewright stands in the flight path: the dagger spends itself on
    // the first foe it touches — 1 damage (SKEL_HP 3, so he lives), and the
    // count drops to zero
    let sawHurt = false
    for (let i = 0; i < 40 && gs.daggers.length; i++) {
        step(gs, { down: true })
        for (const e of gs.events) if (e.t === 'hurt') sawHurt = true
        gs.events.length = 0
    }
    ok('the dagger spends itself on the first foe it touches — 1 damage',
        gs.daggers.length === 0 && gs.skeleton.hp === 2 && sawHurt,
        `skel hp ${gs.skeleton.hp}, daggers ${gs.daggers.length}, hurt event ${sawHurt}`)

    // an empty quiver never mutes the whip: ↓+A at 0 hearts is the
    // crouch-whip — normal charge tiers, no dagger, no heart spent
    const g2 = makeGame()
    g2.player.x = 120
    step(g2, { down: true, a: true })
    ok('an empty quiver crouch-whips instead of throwing',
        g2.player.state === 'charge' && g2.daggers.length === 0 && g2.hearts === 0,
        `state ${g2.player.state}, daggers ${g2.daggers.length}`)
    for (let i = 0; i < 20; i++) step(g2, { down: true, a: true })
    step(g2, { down: true })
    ok('the crouch-whip fires on release, charge tiers and all',
        g2.player.state === 'whip' && g2.stats.t1 + g2.stats.t2 + g2.stats.t3 === 1,
        `state ${g2.player.state}, tiers ${g2.stats.t1}/${g2.stats.t2}/${g2.stats.t3}`)
}

// ---------------------------------------------------------------- 8. the crouch law — slice 4 (#7415)
{
    // On the floor, a held down crouches — and a crouch does not walk. The
    // stance is a commitment like the stair: planted, until you stand.
    const gs = makeGame()
    step(gs, { down: true, right: true })
    ok('a held down on the floor crouches — no walking under the held direction',
        gs.player.state === 'crouch' && gs.player.x === 28,
        `state ${gs.player.state}, x ${gs.player.x}`)
    step(gs, { down: true, right: true })
    ok('the crouch holds planted', gs.player.x === 28 && gs.player.vx === 0)
    step(gs, { right: true })
    ok('releasing down stands the keeper', gs.player.state === 'idle')
    step(gs, { right: true })
    ok('and the walk resumes', gs.player.state === 'walk' && gs.player.x > 28)

    // in the air, down is no crouch — the stance is a floor law
    const g2 = makeGame()
    g2.player.y = 150; g2.player.vy = 1; g2.player.onGround = false; g2.player.state = 'air'
    step(g2, { down: true })
    ok('an airborne down is no crouch', g2.player.state === 'air', `state ${g2.player.state}`)

    // a jump answers from the crouch — the stance never traps you
    const g3 = makeGame()
    step(g3, { down: true })
    step(g3, { down: true, b: true })
    ok('a jump answers from the crouch', g3.player.state === 'air' && g3.player.vy < 0,
        `state ${g3.player.state}, vy ${g3.player.vy}`)

    // the crouch blocks the way down: the descent gate wants idle or walk —
    // a crouched keeper stands between the hall and the stair
    const g4 = makeGame()
    g4.player.x = 230
    step(g4, { down: true, right: true })
    ok('a crouch does not descend — stand to take the stair',
        g4.player.state === 'crouch' && g4.trans === null,
        `state ${g4.player.state}, trans ${g4.trans}`)

    // the throw locks the flight: the keeper may turn, but the dagger keeps
    // its spawn-time direction
    const g5 = makeGame()
    g5.hearts = 1
    g5.player.x = 100
    step(g5, { down: true, a: true })
    const d = g5.daggers[0]
    g5.player.facing = -1
    const x0 = d.x
    step(g5, { down: true, right: true })
    ok('a thrown dagger keeps its flight while the keeper re-aims',
        g5.player.state === 'throw' && d.vx === 3.4 && d.x > x0,
        `state ${g5.player.state}, vx ${d.vx}, x ${x0} -> ${d.x}`)
}

// ---------------------------------------------------------------- 9. the dagger and the room — slice 4 (#7415)
{
    // the dagger shares the whip's promise: every candle in the room is
    // breakable — by steel as well as by lash, and the drop falls the same
    const gs = makeGame()
    gs.hearts = 1
    gs.player.x = 46
    step(gs, { down: true, a: true })
    for (let i = 0; i < 40 && gs.candle.alive; i++) step(gs, { down: true })
    ok('a dagger breaks a candle — the drop falls like any other',
        !gs.candle.alive && gs.heart !== null && gs.score === 100,
        `candle alive ${gs.candle.alive}, heart ${gs.heart ? 'dropped' : 'none'}`)

    // daggers die at the walls — none sails through the scenery
    const g2 = makeGame()
    g2.hearts = 1
    g2.player.x = 228
    step(g2, { down: true, a: true })
    for (let i = 0; i < 10 && g2.daggers.length; i++) step(g2, { down: true })
    ok('a dagger dies at the wall', g2.daggers.length === 0, `daggers ${g2.daggers.length}`)

    // the quiver is emptied by the journey: the hall swap clears the daggers
    // in flight — the next hall starts clean
    const g3 = makeGame()
    g3.hearts = 3
    g3.player.x = 100
    step(g3, { down: true, a: true })
    ok('a dagger is in flight before the swap', g3.daggers.length === 1)
    g3.trans = { t: 11, to: 1 }
    step(g3, {})
    ok('the hall swap clears the daggers in flight', g3.daggers.length === 0,
        `daggers ${g3.daggers.length}`)
}

// ---------------------------------------------------------------- mutants: prove the checks can fail
// NOTE: plant() refuses a dirty tree (#2047/#2049) — run --mutate only from a
// committed state.
if (process.argv.includes('--mutate')) {
    const CHILD = 'scripts/whipcandlecheck.mjs'
    const MUTANTS = [
        ['the descent never swaps the hall', 'src/games/WhipAndCandle/sim.js', 'gs.room = gs.trans.to', 'gs.room = 0'],
        ['a heart banks from any hall', 'src/games/WhipAndCandle/sim.js', 'h.room === gs.room', 'true'],
        ['the crumble never ends the run', 'src/games/WhipAndCandle/sim.js', 'foe.deadT >= cfg.dead + WIN_HOLD', 'foe.deadT >= 999999'],
        ['lives are infinite', 'src/games/WhipAndCandle/sim.js', 'gs.lives--', 'gs.lives -= 0'],
        ['the candle never breaks', 'src/games/WhipAndCandle/sim.js', 'c.alive = false', 'c.alive = true'],
        ['the dagger never spends hearts', 'src/games/WhipAndCandle/sim.js', 'gs.hearts--', 'gs.hearts -= 0'],
    ]
    let died = 0
    for (const [name, file, from, to] of MUTANTS) {
        const orig = readFileSync(file, 'utf8')
        if (!orig.includes(from)) { ok(`mutant anchor: ${name}`, false, file); continue }
        plant(file, orig.replace(from, to))
        const res = spawnSync(process.execPath, [CHILD], { encoding: 'utf8' })
        if (res.status !== 0) { died++; ok(`mutant dies: ${name}`, true) }
        else ok(`mutant dies: ${name}`, false, 'child passed despite the bug')
        pull(file)
    }
    ok(`all ${MUTANTS.length} mutants die`, died === MUTANTS.length, `${died}/${MUTANTS.length}`)
}

console.log(failures === 0 ? '\nwhipcandlecheck: all audits pass' : `\nwhipcandlecheck: ${failures} FAILURE(S)`)
process.exit(failures === 0 ? 0 : 1)