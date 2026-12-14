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
import { makeGame, step, stateHash } from '../src/games/WhipAndCandle/sim.js'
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