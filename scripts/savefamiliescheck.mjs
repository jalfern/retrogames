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
//   blocker  : slice 2's law — the garrison plan (round 1 pure drifters; from
//              round 2 one plated GLOOM per two, capped), and the plate itself:
//              a bolt's DIRECTION against the facing decides (dot < 0 = coming
//              at the plate → EATEN, no score, blocker stands; flank/behind →
//              the kill falls). Never proximity. Round 1's hash is pinned to
//              slice 1's: the pure-drifter room is byte-identical.
//   carapace : slice 3's law — the plan grows carapaces (rounds 1-2 untouched;
//              from round 3 one per four rounded up, capped at two), and the
//              shell itself: ANY bolt from ANY direction CRACKS the seal
//              (consumed, no score, no death — the crack event), the next
//              kills. Never a plate: omnidirectional. The cracked state rides
//              the hash (,C0/,C1) — the seal is sim state, not sight.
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
    makeGame, step, stateHash, hordeSpeed, garrisonPlan, nextRound, CFG, FAMILY,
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

// --------------------------------------------------------------- blocker ----
{
    // the garrison plan: round 1 is the pure-drifter room; from round 2 the
    // horde carries one plated GLOOM per two, capped
    const gs0 = makeGame(0)
    ok(gs0.horde.every((e) => e.kind !== 'blocker'), 'blocker: the round-1 garrison is pure drifters')
    for (const round of [2, 3, 4, 5, 6, 9]) {
        const gs = makeGame(11)
        gs.round = round - 1
        nextRound(gs)
        const plan = garrisonPlan(round)
        const plated = gs.horde.filter((e) => e.kind === 'blocker').length
        ok(gs.round === round && gs.horde.length === plan.total && plated === plan.blockers,
            `blocker: round ${round} garrisons ${plan.total} GLOOM with ${plan.blockers} plated (got ${gs.horde.length}/${plated})`)
    }
}
{
    // the plate law: a FRONT bolt is always eaten, a FLANK bolt always kills —
    // the hemisphere is the bolt's direction against the facing, never proximity.
    // A frozen blocker (turnT pinned) at the room's heart; kin and hero parked
    // far away so only the plate is under test.
    const frozen = (fdx, fdy) => {
        const gs = makeGame(21)
        gs.hordeMax = 0; gs.horde.length = 0; gs.bullets.length = 0
        gs.horde.push({ x: 160, y: 120, dx: fdx, dy: fdy, turnT: 99999, walk: 0, kind: 'blocker' })
        gs.kin.x = AX0 + 10; gs.kin.y = AY0 + 10
        gs.player.x = AX0 + 14; gs.player.y = AY1 - 14
        return gs
    }
    {
        // front: it faces right; a bolt flying left (-1,0) came at the plate → dot = -1
        const gs = frozen(1, 0)
        gs.bullets.push({ x: 166, y: 120, dx: -1, dy: 0, t: 0 })
        step(gs, {})
        const eat = gs.events.find((e) => e.k === 'eat')
        ok(!!eat, 'blocker: a front bolt is EATEN by the plate')
        ok(gs.horde.length === 1 && gs.horde[0].kind === 'blocker', 'blocker: the eaten bolt leaves the blocker standing')
        ok(gs.bullets.length === 0 && gs.score === 0, 'blocker: the eaten bolt is consumed and scores nothing')
    }
    {
        // flank from the side: it faces right; a bolt flying down (0,1) → dot = 0 → the kill falls
        const gs = frozen(1, 0)
        gs.bullets.push({ x: 160, y: 113, dx: 0, dy: 1, t: 0 })
        step(gs, {})
        ok(!!gs.events.find((e) => e.k === 'kill') && gs.horde.length === 0 && gs.score === CFG.killPts,
            'blocker: a flank bolt (dot = 0) always kills')
    }
    {
        // from behind: it faces right; a bolt flying right (1,0) → dot = +1 → the kill falls
        const gs = frozen(1, 0)
        gs.bullets.push({ x: 153, y: 120, dx: 1, dy: 0, t: 0 })
        step(gs, {})
        ok(!!gs.events.find((e) => e.k === 'kill') && gs.horde.length === 0 && gs.score === CFG.killPts,
            'blocker: a behind bolt always kills')
    }
    {
        // the plated garrison keeps the GLOOM law: containment over 600 ticks
        const gs = makeGame(31)
        gs.round = 2
        nextRound(gs)
        gs.hordeMax = 0 // watch the garrison only — no reinforcements
        let contained = true
        for (let t = 0; t < 600; t++) {
            step(gs, { mx: 0, my: 0, fx: 0, fy: 0, fire: false })
            for (const e of gs.horde) {
                if (e.x < AX0 + CFG.hordeR - 0.001 || e.x > AX1 - CFG.hordeR + 0.001
                    || e.y < AY0 + CFG.hordeR - 0.001 || e.y > AY1 - CFG.hordeR + 0.001) contained = false
            }
        }
        ok(contained, 'blocker: the plated garrison keeps total wall containment')
    }
}

// -------------------------------------------------------------- carapace ----
{
    // the garrison plan (slice 3): rounds 1-2 stay exactly as slice 2 left
    // them; from round 3 the plan carries carapaces — one per four rounded
    // up, capped at two (the debut at round 3, a pair from round 4).
    ok(garrisonPlan(1).carapaces === 0 && garrisonPlan(2).carapaces === 0,
        'carapace: rounds 1-2 are carapace-free — slice 2\'s plan untouched')
    ok(garrisonPlan(3).carapaces === 1 && garrisonPlan(4).carapaces === 2 && garrisonPlan(6).carapaces === 2,
        'carapace: the ramp — one at the debut (round 3), a pair from round 4, capped')
    for (const round of [3, 4, 5, 6, 9]) {
        const gs = makeGame(11)
        gs.round = round - 1
        nextRound(gs)
        const plan = garrisonPlan(round)
        const cars = gs.horde.filter((e) => e.kind === 'carapace').length
        ok(gs.round === round && gs.horde.length === plan.total && cars === plan.carapaces
            && gs.horde.every((e) => e.kind !== 'carapace' || e.cracked === false),
            `carapace: round ${round} garrisons ${plan.carapaces} sealed carapace(s) of ${plan.total} (got ${cars}/${gs.horde.length})`)
    }
}
{
    // the crack law: ANY bolt from ANY direction cracks the sealed shell —
    // the first is consumed (no score, no death, the carapace stands cracked),
    // the next kills. A frozen carapace at the room's heart; kin and hero
    // parked far away so only the shell is under test.
    const frozen = () => {
        const gs = makeGame(22)
        gs.hordeMax = 0; gs.horde.length = 0; gs.bullets.length = 0
        gs.horde.push({ x: 160, y: 120, dx: 1, dy: 0, turnT: 99999, walk: 0, kind: 'carapace', cracked: false })
        gs.kin.x = AX0 + 10; gs.kin.y = AY0 + 10
        gs.player.x = AX0 + 14; gs.player.y = AY1 - 14
        return gs
    }
    for (const [bx, by, name] of [[-1, 0, 'the front'], [1, 0, 'behind'], [0, -1, 'above'], [0, 1, 'below']]) {
        const gs = frozen()
        gs.bullets.push({ x: 160 - bx * 7, y: 120 - by * 7, dx: bx, dy: by, t: 0 })
        step(gs, {})
        ok(!!gs.events.find((e) => e.k === 'crack') && gs.horde.length === 1 && gs.horde[0].cracked === true,
            `carapace: a bolt from ${name} cracks the sealed shell`)
        ok(gs.bullets.length === 0 && gs.score === 0 && !gs.events.find((e) => e.k === 'kill'),
            `carapace: the cracking bolt is consumed — no score, no death (${name})`)
        gs.bullets.push({ x: 160 - bx * 7, y: 120 - by * 7, dx: bx, dy: by, t: 0 })
        step(gs, {})
        ok(!!gs.events.find((e) => e.k === 'kill') && gs.horde.length === 0 && gs.score === CFG.killPts,
            `carapace: the cracked shell falls to the next bolt (${name})`)
    }
    {
        // omnidirectional, never a plate: the frozen carapace faces +x; a bolt
        // straight AT its drift axis cracks it exactly like any other side —
        // the blocker's eat would have spark-ed off that same bolt.
        const gs = frozen()
        gs.bullets.push({ x: 166, y: 120, dx: -1, dy: 0, t: 0 })
        step(gs, {})
        ok(!!gs.events.find((e) => e.k === 'crack') && !gs.events.find((e) => e.k === 'eat'),
            'carapace: a bolt straight at its drift axis CRACKS — the carapace has no plate')
    }
}
{
    // the hash watches the turn: the seal is sim state — kind AND cracked
    // state ride the digest (,C0 → ,C1), the blocker's ,B untouched.
    const gs = makeGame(23)
    gs.hordeMax = 0; gs.horde.length = 0; gs.bullets.length = 0
    gs.horde.push({ x: 160, y: 120, dx: 1, dy: 0, turnT: 99999, walk: 0, kind: 'carapace', cracked: false })
    gs.kin.x = AX0 + 10; gs.kin.y = AY0 + 10
    gs.player.x = AX0 + 14; gs.player.y = AY1 - 14
    const hSealed = stateHash(gs)
    gs.bullets.push({ x: 166, y: 120, dx: -1, dy: 0, t: 0 })
    step(gs, {})
    ok(gs.horde.length === 1 && gs.horde[0].cracked === true && stateHash(gs) !== hSealed,
        'carapace: the crack moves the hash — the seal is the run\'s truth, not sight')
}
{
    // the shell does not change the drift: the round-3 garrison (carapaces
    // live) keeps the GLOOM law — total wall containment over 600 ticks.
    const gs = makeGame(32)
    gs.round = 2
    nextRound(gs)
    gs.hordeMax = 0 // watch the garrison only — no reinforcements
    let contained = true
    for (let t = 0; t < 600; t++) {
        step(gs, { mx: 0, my: 0, fx: 0, fy: 0, fire: false })
        for (const e of gs.horde) {
            if (e.x < AX0 + CFG.hordeR - 0.001 || e.x > AX1 - CFG.hordeR + 0.001
                || e.y < AY0 + CFG.hordeR - 0.001 || e.y > AY1 - CFG.hordeR + 0.001) contained = false
        }
    }
    ok(contained, 'carapace: the round-3 garrison keeps total wall containment')
    ok(gs.horde.some((e) => e.kind === 'carapace'), 'carapace: the round-3 garrison carries the shell')
}
{
    // round 1 is byte-identical to slice 1 — the pin was taken from the
    // slice-1 sim (seed 0, 120 idle ticks): slice 2 may not touch the
    // pure-drifter room, its hash or its law
    const gs = makeGame(0)
    for (let t = 0; t < 120; t++) step(gs, {})
    ok(gs.round === 1 && stateHash(gs) === 201517950,
        'determinism: the round-1 hash pin holds — slice 2 left the pure-drifter room byte-identical')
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