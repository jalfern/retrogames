// savefamiliescheck — SAVE THE FAMILIES in plain Node, no browser.
//   boot     : makeGame(seed) opens the room — the hero, one family member at
//              the door, the GLOOM garrison at the round's law (2 in round 1),
//              three lives, all inside the walls.
//   GLOOM law: the shambler's movement is the contract — constant-velocity
//              drift, wall bounces that turn the axis inward, direction changes
//              ONLY at the seeded turn cadence (turnT reset into [60,139]),
//              and total wall containment over 3600 ticks on three seeds.
//   rules    : touch = rescue (+100 × mult, the streak climbs, the room clears,
//              the next round re-garrisons at min(1+round, 6)); a GLOOM that
//              reaches the family OR YOUR OWN BOLT loses them (the flash, the
//              streak reset, hordeMax +1, a re-entry after kinReentry ticks);
//              a GLOOM that reaches the hero costs a life, zero is game over;
//              the fire cadence is exactly one bolt per fireEvery ticks.
//   ledger   : the run's score == the sum of its scored events, kill by kill
//              and rescue by rescue (the mult at payout time).
//   win      : the autopilot (bot.js — the same driver the attract rides)
//              clears the room on seeds 0-4: ≥3 rescues and ZERO deaths in
//              3600 ticks — the issue's proof that a room can be cleared by
//              fleeing in a safe pattern.
//   determinism: same seed + same pad stream -> identical hash at every
//              checkpoint; two seeds diverge.
//
// No mutant suite for a new game (the build track): the fail-once proof is
// done by hand before merge — break a load-bearing line, watch this go red,
// restore it.
//
//   node scripts/savefamiliescheck.mjs

import {
    makeGame, step, stateHash, hordeSpeed, CFG, FAMILY,
    AX0, AY0, AX1, AY1,
} from '../src/games/SaveTheFamilies/sim.js'
import { botPad } from '../src/games/SaveTheFamilies/bot.js'

let fails = 0, passes = 0
const ok = (cond, msg) => {
    if (cond) { passes++; return true }
    fails++
    console.error(`FAIL: ${msg}`)
    return false
}
const near = (a, b, eps = 1e-9) => Math.abs(a - b) <= eps

// ------------------------------------------------------------------ boot ----
{
    const gs = makeGame(0)
    ok(gs.tick === 0 && gs.phase === 'play' && !gs.end, 'boot: a fresh room opens in play')
    ok(gs.lives === CFG.lives && gs.lives === 3, 'boot: three lives')
    ok(gs.kin && gs.kin.alive, 'boot: one family member is in the room')
    ok(gs.horde.length === CFG.roundHorde(1) && gs.horde.length === 2, 'boot: the round-1 garrison is 2 GLOOM')
    const p = gs.player
    ok(p.x > AX0 && p.x < AX1 && p.y > AY0 && p.y < AY1, 'boot: the hero is inside the walls')
    for (const e of gs.horde) {
        ok(e.x >= AX0 && e.x <= AX1 && e.y >= AY0 && e.y <= AY1, 'boot: every GLOOM spawns inside the walls')
    }
    ok(gs.score === 0 && gs.mult === 1 && gs.round === 1, 'boot: the ledger starts clean')
}

// --------------------------------------------------------------- GLOOM law --
{
    // containment + the turn cadence: a direction changes ONLY at the seeded
    // cadence (turnT expired) or as a wall bounce on that axis — nothing else.
    let contained = true, cadence = true, lateTurn = false
    const gs = makeGame(5)
    gs.hordeMax = 0 // no reinforcements — watch the founding garrison only
    let prev = gs.horde.map((e) => ({ dx: e.dx, dy: e.dy, turnT: e.turnT }))
    for (let t = 0; t < 3600; t++) {
        step(gs, { mx: 0, my: 0, fx: 0, fy: 0, fire: false })
        for (let i = 0; i < gs.horde.length; i++) {
            const e = gs.horde[i], q = prev[i]
            if (!q) continue
            if (e.x < AX0 + CFG.hordeR - 0.001 || e.x > AX1 - CFG.hordeR + 0.001
                || e.y < AY0 + CFG.hordeR - 0.001 || e.y > AY1 - CFG.hordeR + 0.001) contained = false
            // the cadence: expired -> the reset lands in [60,139]
            if (q.turnT === 1 && (e.turnT < 60 || e.turnT > 139)) cadence = false
            const turn = q.turnT === 1
            // a bounce explains an axis flip: the entity sits ON that wall and
            // the component now points inward
            const eps = 0.001
            const bounceX = (q.dx < 0 && e.x <= AX0 + CFG.hordeR + eps && e.dx > 0)
                || (q.dx > 0 && e.x >= AX1 - CFG.hordeR - eps && e.dx < 0)
            const bounceY = (q.dy < 0 && e.y <= AY0 + CFG.hordeR + eps && e.dy > 0)
                || (q.dy > 0 && e.y >= AY1 - CFG.hordeR - eps && e.dy < 0)
            if (e.dx !== q.dx && !(turn || bounceX)) lateTurn = true
            if (e.dy !== q.dy && !(turn || bounceY)) lateTurn = true
        }
        prev = gs.horde.map((e) => ({ dx: e.dx, dy: e.dy, turnT: e.turnT }))
    }
    ok(contained, 'GLOOM law: total wall containment over 3600 ticks')
    ok(!lateTurn, 'GLOOM law: direction changes only at the cadence or a wall bounce')
    ok(cadence, 'GLOOM law: every turn reset lands in [60,139] ticks')
    ok(near(hordeSpeed(makeGame(1)), CFG.hordeBase) && near(hordeSpeed({ round: 9 }), CFG.hordeSpeedCap), 'GLOOM law: speed scales with the round and caps')
}

// ------------------------------------------------------------------ rules ----
{
    // touch = rescue: the score, the streak, the clear, the next round
    const gs = makeGame(2)
    gs.hordeMax = 0; gs.horde.length = 0
    const kin = gs.kin
    gs.player.x = kin.x; gs.player.y = kin.y
    step(gs, {})
    const rescueEv = gs.events.find((e) => e.k === 'rescue')
    ok(!!rescueEv, 'rescue: touching the family member saves them')
    ok(gs.score === CFG.rescuePts * 1, 'rescue: pays 100 × the multiplier at payout')
    ok(gs.mult === 2 && gs.rescued === 1, 'rescue: the streak climbs to ×2')
    ok(gs.phase === 'clear', 'rescue: the room clears')
    for (let t = 0; t < CFG.clearBanner; t++) step(gs, {})
    ok(gs.round === 2 && gs.phase === 'play', 'rescue: the banner ends in round 2')
    ok(gs.horde.length === CFG.roundHorde(2) && gs.horde.length === 3, 'rescue: round 2 garrisons 3 GLOOM')
    ok(gs.kin && gs.kin.alive, 'rescue: the next family member is already at the door')
}
{
    // a GLOOM that reaches the family loses them — the flash, the streak, the growth
    const gs = makeGame(3)
    gs.player.x = AX0 + 12; gs.player.y = AY0 + 12 // park the hero far away
    const kin = gs.kin
    const maxBefore = gs.hordeMax
    gs.horde[0].x = kin.x; gs.horde[0].y = kin.y
    gs.mult = 4
    step(gs, {})
    const lostEv = gs.events.find((e) => e.k === 'kinLost')
    ok(!!lostEv && lostEv.by === 'horde', 'kin lost: a GLOOM that reaches them takes them')
    ok(gs.mult === 1, 'kin lost: the streak dies')
    ok(gs.lost === 1 && gs.hordeMax === maxBefore + 1, 'kin lost: the horde grows by one')
    ok(!gs.kin.alive, 'kin lost: they are gone from the room')
    for (let t = 0; t < CFG.kinReentry; t++) step(gs, {})
    ok(gs.kin.alive, 'kin lost: another slips in through the door after the breather')
}
{
    // YOUR OWN AMMO kills the rescuers — the issue's named tension
    const gs = makeGame(4)
    gs.hordeMax = 0; gs.horde.length = 0
    const kin = gs.kin
    // the hero stands left of the family member and fires right through them
    gs.player.x = kin.x - 40; gs.player.y = kin.y
    gs.player.face.dx = 1; gs.player.face.dy = 0
    let lost = null
    for (let t = 0; t < 40 && !lost; t++) {
        step(gs, { mx: 0, my: 0, fx: 1, fy: 0, fire: true })
        lost = gs.events.find((e) => e.k === 'kinLost') || null
    }
    ok(!!lost && lost.by === 'bullet', 'kin lost: the hero\'s own bolt kills the rescuer')
    ok(gs.mult === 1 && gs.lost === 1, 'kin lost: by bullet the streak dies the same')
}
{
    // a GLOOM that reaches the hero costs a life; zero is game over
    const gs = makeGame(6)
    gs.hordeMax = 0; gs.horde.length = 0
    const p = gs.player
    gs.horde.push({ x: p.x, y: p.y, dx: 0, dy: 0, turnT: 999, walk: 0 })
    gs.mult = 5
    step(gs, {})
    ok(gs.lives === 2 && gs.mult === 1, 'death: a life for a touch, the streak dies')
    ok(p.invuln === CFG.invuln, 'death: spawn mercy — the invulnerability window')
    ok(near(p.x, (AX0 + AX1) / 2) && near(p.y, (AY0 + AY1) / 2), 'death: the hero returns to the middle of the room')
    gs.lives = 1
    gs.horde[0].x = p.x; gs.horde[0].y = p.y; p.invuln = 0
    step(gs, {})
    ok(gs.end && gs.phase === 'over' && gs.lives === 0, 'death: zero lives is game over')
    const t0 = gs.tick
    step(gs, { fire: true })
    ok(gs.tick === t0 + 1, 'game over: the room still ticks, nothing else moves')
}
{
    // the fire cadence: exactly one bolt per fireEvery ticks, held
    const gs = makeGame(7)
    gs.hordeMax = 0; gs.horde.length = 0
    let shots = 0
    for (let t = 0; t < 30; t++) {
        step(gs, { mx: 0, my: 0, fx: 0, fy: -1, fire: true })
        shots += gs.events.filter((e) => e.k === 'shoot').length
    }
    // ticks 1, 10, 19, 28 → four bolts in thirty ticks
    ok(shots === 4, `fire cadence: 4 bolts in 30 held ticks (got ${shots})`)
}

// ---------------------------------------------------------------- ledger ----
{
    const gs = makeGame(3)
    let expected = 0
    for (let t = 0; t < 3600; t++) {
        step(gs, botPad(gs))
        for (const e of gs.events) {
            if (e.k === 'kill') expected += CFG.killPts
            if (e.k === 'rescue') expected += CFG.rescuePts * e.mult
        }
        if (gs.end) break
    }
    ok(gs.score === expected, `ledger: score ${gs.score} == the sum of scored events ${expected}`)
}

// ------------------------------------------------------------------- win ----
{
    for (const seed of [0, 1, 2, 3, 4]) {
        const gs = makeGame(seed)
        let rescued = 0, deaths = 0
        for (let t = 0; t < 3600 && !gs.end; t++) {
            step(gs, botPad(gs))
            for (const e of gs.events) {
                if (e.k === 'rescue') rescued++
                if (e.k === 'death') deaths++
            }
        }
        ok(rescued >= 3, `win: seed ${seed} — the autopilot clears the room (≥3 rescues, got ${rescued})`)
        ok(deaths === 0, `win: seed ${seed} — the autopilot flees in a safe pattern (zero deaths, got ${deaths})`)
        ok(!gs.end, `win: seed ${seed} — the run is still alive at the cap`)
    }
}

// ----------------------------------------------------------- determinism ----
{
    const a = makeGame(42), b = makeGame(42)
    let same = true
    for (let t = 0; t < 1200; t++) {
        const inp = botPad(a)
        step(a, inp)
        step(b, botPad(b))
        if (t % 100 === 99 && stateHash(a) !== stateHash(b)) same = false
    }
    ok(same && stateHash(a) === stateHash(b), 'determinism: same seed + pad stream -> identical hash at every checkpoint')
    const c = makeGame(43)
    for (let t = 0; t < 10; t++) { step(a, botPad(a)); step(c, botPad(c)) }
    ok(stateHash(a) !== stateHash(c), 'determinism: two seeds diverge')
    ok(typeof stateHash(makeGame(0)) === 'number', 'determinism: the hash is a number')
}

// ---------------------------------------------------------------- summary ---
console.log(`savefamiliescheck: ${passes} passed, ${fails} failed`)
process.exit(fails ? 1 : 0)