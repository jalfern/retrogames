// whipcandlecheck — WHIP & CANDLE slice 1 (the Gate Hall) audited in plain
// Node, no browser.
//
// The contract: sim.js is pure (deterministic ticks, no randomness, no DOM),
// so the whip's three charge tiers, the candle→heart drop, the bonewright's
// arc-throw discipline, the score ledger and the end-states are all provable
// offline against the SAME code the tab runs. Expectations are LITERAL
// numbers, not the sim's own constants — a check that imports the number it
// audits cannot see the number change.
//
// And the check must be able to FAIL: test 6 arms the same autopilot against
// a tougher bonewright and demands the hall does NOT clear — proof that
// test 3's victory is earned by the rules, not vacuous.

import { makeGame, step, stateHash } from '../src/games/WhipAndCandle/sim.js'
import { plan } from '../src/games/WhipAndCandle/planner.js'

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

// ---------------------------------------------------------------- 3. the autopilot clears the hall
{
    const gs = makeGame()
    let ticks = 0
    const candlesBroken = []
    while (!gs.end && ticks < 3600) {
        step(gs, plan(gs))
        for (const e of gs.events) if (e.t === 'candle') candlesBroken.push(gs.tick)
        gs.events.length = 0
        ticks++
    }
    ok('the hall clears', gs.phase === 'won' && !!gs.end && gs.end.reason === 'cleared', `${ticks} ticks`)
    ok('the candle was actually broken', candlesBroken.length === 1 && !gs.candle.alive)
    ok('the drop was actually found', gs.stats.hearts === 1 && gs.hearts === 1 && gs.heart === null)
    ok('the bonewright is down', gs.stats.kills === 1 && gs.skeleton.hp <= 0)
    // the ledger, recomputed by hand: candle 100 + heart 100 + bonewright 500 = 700
    ok('score ledger is exactly 700', gs.score === 700, `score ${gs.score}`)
    ok('the demo used the FULL charge', gs.stats.t3 >= 1, `t3 ×${gs.stats.t3}`)
    ok('no lives were lost', gs.lives === 3, `lives ${gs.lives}`)
    ok('the clock never ran out', gs.timeLeft > 0, `${Math.floor(gs.timeLeft / 60)}s left`)
}

// ---------------------------------------------------------------- 4. hurt, lives and the end
{
    const gs = makeGame()
    // walk blindly into the bonewright: never attack, never dodge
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

// ---------------------------------------------------------------- 5. the candle drop is ammo, not healing
{
    const gs = makeGame()
    gs.candle.alive = false
    gs.heart = { x: gs.player.x + 30, y: 203, vy: 0, landed: true }
    const hpBefore = gs.player.hp
    run(gs, (g) => ({ right: g.heart && g.heart.x > g.player.x }), 120)
    ok('a heart banks as ammo', gs.hearts === 1 && gs.stats.hearts === 1)
    ok('a heart does not heal', gs.player.hp === hpBefore, `hp ${gs.player.hp}`)
}

// ---------------------------------------------------------------- 6. the check can fail: a tougher bonewright is NOT cleared
{
    const gs = makeGame()
    gs.skeleton.hp = 60 // the same autopilot, against 20× the bone
    gs.player.hp = 999  // and an immortal keeper, so no respawn can reset the mutation
    let ticks = 0
    while (!gs.end && ticks < 2400) { step(gs, plan(gs)); gs.events.length = 0; ticks++ }
    ok('a 60-hp bonewright survives the autopilot', !(gs.phase === 'won') && gs.skeleton.hp > 0,
        `${ticks} ticks, skel hp ${gs.skeleton.hp}, player hp ${gs.player.hp}, phase ${gs.phase}`)
}

console.log(failures === 0 ? '\nwhipcandlecheck: all audits pass' : `\nwhipcandlecheck: ${failures} FAILURE(S)`)
process.exit(failures === 0 ? 0 : 1)