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
//   teleporter: slice 4's law — the plan grows ONE blinker from round 4 (the
//              bomb never multiplies), and the blink itself: it repositions
//              BESIDE the kin (the hero when nobody is at the door), never on
//              top (contact would skip the telegraph), stands still for
//              telegraphTicks, then the RING detonates — kin or hero inside is
//              lost, the GLOOM survives its own blast, one bolt at any time is
//              the defuse. The outrun law is measured: the hero at full speed
//              leaves the ring inside the wind-up. The fuse rides the hash
//              (,T0/<blinkT>, ,T1/<tg>) — the ring coming is the run's truth.
//              The stress proof rides it live: hold fire and the bombs ARM —
//              the autopilot's feet still outrun every ring (zero deaths).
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

// slice 5 bench helpers: park ONE kin of the crowd at a spot (the bench's
// subject, frozen so the door cannot grow the crowd under the test), or
// empty the room of family entirely.
const parkKin = (gs, x, y) => {
    gs.kinList.length = 0
    gs.kinList.push({ who: 0, x, y, dx: 0, dy: 0, turnT: 99999, panic: 0 })
    gs.reentryT = 99999
}
const noKin = (gs) => { gs.kinList.length = 0; gs.reentryT = 99999 }

// ------------------------------------------------------------------ boot ----
{
    const gs = makeGame(0)
    ok(gs.tick === 0 && gs.phase === 'play' && !gs.end, 'boot: a fresh room opens in play')
    ok(gs.lives === CFG.lives && gs.lives === 3, 'boot: three lives')
    ok(gs.kinList.length === 1 && gs.kinList[0].panic === 0, 'boot: the crowd\'s first MARLOW is in the room')
    ok(gs.rescuedRound === 0 && CFG.kinQuota(1) === 2, 'boot: round 1 needs two rescues — the quota is the seat')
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
    // touch = rescue (slice 5): the score, the streak — and the QUOTA: round 1
    // seats 2, so one rescue does NOT clear the room; the whole seated crowd
    // does. The banner ends in round 2, which reseats.
    const gs = makeGame(2)
    gs.hordeMax = 0; gs.horde.length = 0
    const kin = gs.kinList[0]
    gs.player.x = kin.x; gs.player.y = kin.y
    step(gs, {})
    const rescueEv = gs.events.find((e) => e.k === 'rescue')
    ok(!!rescueEv, 'rescue: touching a family member saves them')
    ok(gs.score === CFG.rescuePts * 1, 'rescue: pays 100 × the multiplier at payout')
    ok(gs.mult === 2 && gs.rescued === 1 && gs.rescuedRound === 1, 'rescue: the streak climbs to ×2, the quota climbs')
    ok(gs.phase === 'play', 'rescue: one of two is not the room cleared — the crowd keeps the room')
    // the hero steps away; the door seats the replacement after the breather
    gs.player.x = AX0 + 12; gs.player.y = AY0 + 12
    for (let t = 0; t < CFG.kinReentry + 1; t++) step(gs, {})
    ok(gs.kinList.length === 1, 'rescue: the door seats the replacement after the breather')
    const kin2 = gs.kinList[0]
    gs.player.x = kin2.x; gs.player.y = kin2.y
    step(gs, {})
    ok(gs.rescuedRound === 2 && gs.phase === 'clear', 'rescue: the whole seated crowd clears the room')
    for (let t = 0; t < CFG.clearBanner; t++) step(gs, {})
    ok(gs.round === 2 && gs.phase === 'play', 'rescue: the banner ends in round 2')
    ok(gs.horde.length === CFG.roundHorde(2) && gs.horde.length === 3, 'rescue: round 2 garrisons 3 GLOOM')
    ok(gs.rescuedRound === 0 && gs.kinList.length === 1, 'rescue: round 2 reseats the crowd, the quota resets')
}
{
    // a GLOOM that reaches the family loses THAT kin — the flash, the streak,
    // the growth; the door seats the replacement after the breather
    const gs = makeGame(3)
    gs.player.x = AX0 + 12; gs.player.y = AY0 + 12 // park the hero far away
    const kin = gs.kinList[0]
    const maxBefore = gs.hordeMax
    gs.horde[0].x = kin.x; gs.horde[0].y = kin.y
    gs.mult = 4
    step(gs, {})
    const lostEv = gs.events.find((e) => e.k === 'kinLost')
    ok(!!lostEv && lostEv.by === 'horde', 'kin lost: a GLOOM that reaches them takes them')
    ok(gs.mult === 1, 'kin lost: the streak dies')
    ok(gs.lost === 1 && gs.hordeMax === maxBefore + 1, 'kin lost: the horde grows by one')
    ok(gs.kinList.length === 0, 'kin lost: they are gone from the room')
    gs.horde.length = 0; gs.hordeMax = 0 // the breather witnesses the door alone
    for (let t = 0; t < CFG.kinReentry; t++) step(gs, {})
    ok(gs.kinList.length === 1, 'kin lost: another slips in through the door after the breather')
}
{
    // YOUR OWN AMMO kills the rescuers — the issue's named tension (the crowd
    // scales it: every MARLOW is a line you must not draw)
    const gs = makeGame(4)
    gs.hordeMax = 0; gs.horde.length = 0
    parkKin(gs, 200, 120)
    // the hero stands left of the family member and fires right through them
    gs.player.x = 160; gs.player.y = 120
    gs.player.face.dx = 1; gs.player.face.dy = 0
    let lost = null
    for (let t = 0; t < 40 && !lost; t++) {
        step(gs, { mx: 0, my: 0, fx: 1, fy: 0, fire: true })
        lost = gs.events.find((e) => e.k === 'kinLost') || null
    }
    ok(!!lost && lost.by === 'bullet', 'kin lost: the hero\'s own bolt kills the rescuer')
    ok(gs.mult === 1 && gs.lost === 1, 'kin lost: by bullet the streak dies the same')
    ok(gs.kinList.length === 0, 'kin lost: the bolt empties the seat')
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

// ------------------------------------------------------------- the crowd ----
{
    // the seat law (slice 5): kinSeat(round) = min(1+round, 4) — the room
    // seats a CROWD, and the quota is the whole seated crowd.
    ok(CFG.kinSeat(1) === 2 && CFG.kinSeat(2) === 3 && CFG.kinSeat(3) === 4
        && CFG.kinSeat(4) === 4 && CFG.kinSeat(9) === 4,
        'crowd: the seat ramps 2, 3, 4 and caps at 4')
    ok(CFG.kinQuota(1) === 2 && CFG.kinQuota(3) === 4 && CFG.kinQuota(9) === 4,
        'crowd: the quota is the whole seated crowd — rescue them all and the room clears')
    const gs = makeGame(8)
    gs.hordeMax = 0; gs.horde.length = 0
    ok(gs.kinList.length === 1, 'crowd: the first MARLOW is already in at round start')
    for (let t = 0; t < CFG.kinReentry; t++) step(gs, {})
    ok(gs.kinList.length === 2, 'crowd: the breather seats the second')
    for (let t = 0; t < 2 * CFG.kinReentry; t++) step(gs, {})
    ok(gs.kinList.length === 2, 'crowd: the seat holds — no over-seating')
}
{
    // the door law: the breather counts down while the room seats below the
    // crowd AND the round still needs saving; a departure resets it.
    const gs = makeGame(12)
    gs.hordeMax = 0; gs.horde.length = 0
    ok(gs.reentryT === CFG.kinReentry, 'door: round start — the breather is running')
    for (let t = 0; t < CFG.kinReentry - 1; t++) step(gs, {})
    ok(gs.kinList.length === 1, 'door: the breather is a breather — not yet')
    step(gs, {})
    ok(gs.kinList.length === 2, 'door: the breather ends in a slip-in')
    const kin = gs.kinList[0]
    gs.player.x = kin.x; gs.player.y = kin.y
    step(gs, {})
    ok(gs.kinList.length === 1 && gs.rescuedRound === 1 && gs.reentryT === CFG.kinReentry,
        'door: a rescue empties a seat and resets the breather')
}
{
    // the per-kin flee law: the crowd shares slice 1's law — the kin nearest a
    // GLOOM flees it; the others wander on. Both parked (frozen): only the
    // one under threat may move.
    const gs = makeGame(9)
    gs.hordeMax = 0; gs.horde.length = 0
    gs.kinList.length = 0
    gs.kinList.push({ who: 0, x: 160, y: 120, dx: 0, dy: 0, turnT: 99999, panic: 0 })
    gs.kinList.push({ who: 1, x: 260, y: 200, dx: 0, dy: 0, turnT: 99999, panic: 0 })
    gs.reentryT = 99999
    gs.player.x = AX0 + 14; gs.player.y = AY0 + 14
    gs.horde.push({ x: 160, y: 80, dx: 0, dy: 0, turnT: 99999, walk: 0 })  // 40px above kin A
    step(gs, {})
    const a = gs.kinList.find((k) => k.who === 0), b = gs.kinList.find((k) => k.who === 1)
    ok(!!a && a.panic === 12 && a.y > 120, 'crowd: the kin nearest the GLOOM flees it — panic lit, away it runs')
    ok(!!b && b.x === 260 && b.y === 200 && b.panic === 0, 'crowd: the far kin stands — the law rides each one alone')
}
{
    // the ring takes the WHOLE crowd inside it — one ledger line per kin, the
    // streak dies once, the horde grows per loss.
    const gs = makeGame(10)
    gs.hordeMax = 0; gs.horde.length = 0
    gs.kinList.length = 0
    gs.kinList.push({ who: 0, x: 150, y: 120, dx: 0, dy: 0, turnT: 99999, panic: 0 })
    gs.kinList.push({ who: 1, x: 170, y: 120, dx: 0, dy: 0, turnT: 99999, panic: 0 })
    gs.reentryT = 99999
    gs.player.x = AX0 + 14; gs.player.y = AY0 + 14
    gs.horde.push({ x: 160, y: 120, dx: 0, dy: 0, turnT: 99999, walk: 0, kind: 'teleporter', tg: 1 })
    step(gs, {})
    ok(gs.events.filter((e) => e.k === 'kinLost').length === 2 && gs.lost === 2,
        'crowd: the ring takes every kin inside it — two ledger lines')
    ok(gs.kinList.length === 0 && gs.mult === 1, 'crowd: the blast empties the seat, the streak dies')
    ok(gs.hordeMax === 2, 'crowd: the horde grows per loss — the capped ledger')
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
        parkKin(gs, AX0 + 10, AY0 + 10)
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
        parkKin(gs, AX0 + 10, AY0 + 10)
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
    parkKin(gs, AX0 + 10, AY0 + 10)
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
    // round 1 reseats in slice 5 — the crowd IS the slice, so the old
    // byte-identical pin retires; this pin (taken from the crowd-era sim,
    // seed 0, 120 idle ticks) witnesses the pure-drifter room's determinism
    // from slice 5 on: the garrison is still drifters-only, the room still
    // hashes clean.
    const gs = makeGame(0)
    for (let t = 0; t < 120; t++) step(gs, {})
    ok(gs.round === 1 && gs.kinList.length === 2 && stateHash(gs) === 3744413593,
        'determinism: the round-1 hash pin holds — the crowd-era pure-drifter room')
}

// ------------------------------------------------------------- teleporter ----
{
    // the garrison plan (slice 4): rounds 1-3 stay exactly as slice 3 left
    // them; from round 4 the plan carries ONE TELEPORTER — the blinking caste
    // never multiplies (one bomb per room is the law).
    ok(garrisonPlan(1).teleporters === 0 && garrisonPlan(2).teleporters === 0 && garrisonPlan(3).teleporters === 0,
        'teleporter: rounds 1-3 are teleporter-free — slices 2-3 plans untouched')
    ok(garrisonPlan(4).teleporters === 1 && garrisonPlan(6).teleporters === 1 && garrisonPlan(9).teleporters === 1,
        'teleporter: the ramp — one at the debut (round 4), and it never multiplies')
    for (const round of [4, 5, 6, 9]) {
        const gs = makeGame(11)
        gs.round = round - 1
        nextRound(gs)
        const plan = garrisonPlan(round)
        const tels = gs.horde.filter((e) => e.kind === 'teleporter').length
        ok(gs.round === round && gs.horde.length === plan.total && tels === plan.teleporters
            && gs.horde.every((e) => e.kind !== 'teleporter' || (e.tg === 0 && e.blinkT >= CFG.blinkBase)),
            `teleporter: round ${round} garrisons ${plan.teleporters} blinking GLOOM of ${plan.total} (got ${tels}/${gs.horde.length})`)
    }
}
{
    // the blink law: the fuse lights BESIDE THE FAMILY — reposition next to
    // the kin, never on top of them (contact would skip the telegraph), and
    // the wind-up is lit.
    const gs = makeGame(41)
    gs.hordeMax = 0; gs.horde.length = 0; gs.bullets.length = 0
    parkKin(gs, 160, 120)
    gs.player.x = AX0 + 14; gs.player.y = AY1 - 14
    gs.horde.push({ x: 60, y: 60, dx: 1, dy: 0, turnT: 99999, walk: 0, kind: 'teleporter', tg: 0, blinkT: 1 })
    const kx = 160, ky = 120
    step(gs, {})
    const blink = gs.events.find((e) => e.k === 'blink')
    const e = gs.horde[0]
    ok(!!blink && !!gs.events.find((x) => x.k === 'fuse'), 'teleporter: the blink lights the fuse — blink + fuse events')
    ok(Math.hypot(e.x - kx, e.y - ky) >= CFG.hordeR + CFG.kinR + 1, 'teleporter: the blink lands beside the kin, never on top (no contact skip)')
    ok(e.tg === CFG.telegraphTicks, 'teleporter: the fuse is lit — telegraphTicks of wind-up')
    ok(e.x >= AX0 + CFG.hordeR && e.x <= AX1 - CFG.hordeR && e.y >= AY0 + CFG.hordeR && e.y <= AY1 - CFG.hordeR,
        'teleporter: the blink stays inside the room')
}
{
    // no kin at the door: the blink rides the HERO instead — the parenthetical
    // in the law ("beside the family (or the hero)"), at exactly blinkDist.
    const gs = makeGame(42)
    gs.hordeMax = 0; gs.horde.length = 0
    noKin(gs)   // nobody to protect this tick
    gs.player.x = 160; gs.player.y = 120
    gs.horde.push({ x: 60, y: 60, dx: 1, dy: 0, turnT: 99999, walk: 0, kind: 'teleporter', tg: 0, blinkT: 1 })
    step(gs, {})
    const e = gs.horde[0]
    ok(!!gs.events.find((x) => x.k === 'blink') && near(Math.hypot(e.x - 160, e.y - 120), CFG.blinkDist, 0.01),
        'teleporter: with no kin the blink rides the hero — beside him, fuse lit')
}
{
    // the wind-up: the fused GLOOM STANDS STILL — the ring is the read and the
    // standstill is the law (it cannot drift into the family mid-fuse) — and
    // the fuse counts down one tick per step.
    const gs = makeGame(43)
    gs.hordeMax = 0; gs.horde.length = 0
    parkKin(gs, 160, 120)
    gs.player.x = AX0 + 14; gs.player.y = AY1 - 14
    gs.horde.push({ x: 60, y: 60, dx: 1, dy: 0, turnT: 99999, walk: 0, kind: 'teleporter', tg: 0, blinkT: 1 })
    step(gs, {})
    const e = gs.horde[0]
    const x0 = e.x, y0 = e.y
    let still = true
    for (let t = 0; t < 20; t++) {
        step(gs, {})
        if (e.x !== x0 || e.y !== y0) still = false
    }
    ok(still, 'teleporter: the fused GLOOM stands still through the wind-up')
    ok(e.tg === CFG.telegraphTicks - 20, 'teleporter: the fuse counts down one tick per step')
}
{
    // the ring law: kin INSIDE the ring are lost — by 'blast', the same ledger
    // as any loss (the streak dies, the horde grows). The GLOOM stands: it
    // SURVIVES its own ring and starts the cadence over. Kin pinned at the
    // wall (fleeing into it) make the geometry deterministic.
    const gs = makeGame(44)
    gs.hordeMax = 0; gs.horde.length = 0
    parkKin(gs, AX0 + CFG.kinR, 120)
    gs.player.x = AX1 - 14; gs.player.y = AY0 + 14
    gs.horde.push({ x: AX0 + CFG.kinR + CFG.blinkDist, y: 120, dx: 0, dy: 0, turnT: 99999, walk: 0, kind: 'teleporter', tg: 1 })
    step(gs, {})
    const lost = gs.events.find((e) => e.k === 'kinLost')
    ok(!!gs.events.find((e) => e.k === 'boom') && !!lost && lost.by === 'blast', 'teleporter: kin inside the ring are lost — by blast')
    ok(gs.mult === 1 && gs.lost === 1 && gs.hordeMax === 1, 'teleporter: the blast loss runs the same ledger — streak dies, horde grows')
    ok(gs.horde.length === 1 && gs.horde[0].kind === 'teleporter' && gs.horde[0].tg === 0, 'teleporter: the GLOOM survives its own ring')
    ok(gs.horde[0].blinkT >= CFG.blinkBase, 'teleporter: the cadence starts over after the boom')
}
{
    // the ring and the hero: inside the ring costs a LIFE (the death path —
    // the streak dies, the spawn mercy, the middle of the room). Outside, the
    // ring is a lesson.
    const mk = (hx) => {
        const gs = makeGame(45)
        gs.hordeMax = 0; gs.horde.length = 0
        parkKin(gs, AX0 + CFG.kinR, AY0 + CFG.kinR) // cornered, far away
        gs.player.x = hx; gs.player.y = 120
        gs.horde.push({ x: 160, y: 120, dx: 0, dy: 0, turnT: 99999, walk: 0, kind: 'teleporter', tg: 1 })
        return gs
    }
    {
        const gs = mk(176)   // 16px from the ring's heart — inside
        step(gs, {})
        ok(!!gs.events.find((e) => e.k === 'boom') && !!gs.events.find((e) => e.k === 'death'), 'teleporter: the hero inside the ring pays a life')
        ok(gs.lives === 2 && gs.mult === 1, 'teleporter: the blast runs the death path — a life, the streak dies')
        ok(gs.player.invuln === CFG.invuln && near(gs.player.x, (AX0 + AX1) / 2), 'teleporter: the spawn mercy follows the blast')
    }
    {
        const gs = mk(230)   // 70px away — outside the ring
        step(gs, {})
        ok(!!gs.events.find((e) => e.k === 'boom') && !gs.events.find((e) => e.k === 'death') && gs.lives === 3,
            'teleporter: outside the ring the blast is a lesson — no life')
        ok(gs.kinList.length === 1 && gs.lost === 0, 'teleporter: kin outside the ring stand')
    }
}
{
    // the outrun proof: the hero at full speed LEAVES the ring inside the
    // wind-up — the law's promise, measured (issue: "a telegraphed blast the
    // player can outrun").
    const gs = makeGame(46)
    gs.hordeMax = 0; gs.horde.length = 0
    noKin(gs)
    gs.player.x = 176; gs.player.y = 120   // 16px from the heart — inside the ring
    gs.horde.push({ x: 160, y: 120, dx: 0, dy: 0, turnT: 99999, walk: 0, kind: 'teleporter', tg: CFG.telegraphTicks })
    for (let t = 0; t < CFG.telegraphTicks; t++) step(gs, { mx: 1, my: 0 })
    ok(!!gs.events.find((e) => e.k === 'boom') && gs.lives === CFG.lives, 'teleporter outrun: the hero holds RUN and the ring never catches him')
    ok(Math.hypot(gs.player.x - 160, gs.player.y - 120) > CFG.blastR, 'teleporter outrun: at detonation the hero is outside the ring')
}
{
    // the defuse: ONE bolt at any time — mid-fuse the kill lands and the ring
    // never does. The bolt is the answer.
    const gs = makeGame(47)
    gs.hordeMax = 0; gs.horde.length = 0
    parkKin(gs, AX0 + CFG.kinR, AY0 + CFG.kinR)
    gs.player.x = 126; gs.player.y = 120   // 34px left of the heart
    gs.horde.push({ x: 160, y: 120, dx: 0, dy: 0, turnT: 99999, walk: 0, kind: 'teleporter', tg: CFG.telegraphTicks })
    let killed = false, boomed = false
    for (let t = 0; t < 30 && !killed; t++) {
        step(gs, { fx: 1, fy: 0, fire: true })
        if (gs.events.find((e) => e.k === 'kill')) killed = true
        if (gs.events.find((e) => e.k === 'boom')) boomed = true
    }
    ok(killed && !boomed, 'teleporter: mid-fuse the bolt DEFUSES — the kill lands, the ring never does')
    ok(gs.horde.length === 0 && gs.lives === CFG.lives && gs.score === CFG.killPts, 'teleporter: the defused bomb leaves no ring, no life, and pays the kill')
}
{
    // the hash watches the fuse: ,T0 is the drift, ,T1 is the beat — whether
    // the ring is coming is the run's truth, not sight.
    const gs = makeGame(48)
    gs.hordeMax = 0; gs.horde.length = 0
    parkKin(gs, 160, 120)
    gs.player.x = AX0 + 14; gs.player.y = AY1 - 14
    gs.horde.push({ x: 60, y: 60, dx: 1, dy: 0, turnT: 99999, walk: 0, kind: 'teleporter', tg: 0, blinkT: 1 })
    const hDrift = stateHash(gs)
    step(gs, {})
    ok(gs.horde[0].tg > 0 && stateHash(gs) !== hDrift, 'teleporter: the fuse rides the hash — the blink moves the digest')
}
{
    // the blinker keeps the GLOOM law: the round-4 garrison (bomb live) keeps
    // total wall containment over 600 ticks — blinks included.
    const gs = makeGame(35)
    gs.round = 3
    nextRound(gs)
    gs.hordeMax = 0 // watch the garrison only — no reinforcements
    gs.lives = 99   // the containment witness, not a survival run
    let contained = true
    for (let t = 0; t < 600; t++) {
        step(gs, { mx: 0, my: 0, fx: 0, fy: 0, fire: false })
        for (const e of gs.horde) {
            if (e.x < AX0 + CFG.hordeR - 0.001 || e.x > AX1 - CFG.hordeR + 0.001
                || e.y < AY0 + CFG.hordeR - 0.001 || e.y > AY1 - CFG.hordeR + 0.001) contained = false
        }
    }
    ok(contained, 'teleporter: the round-4 garrison keeps total wall containment — blinks included')
    ok(gs.horde.some((e) => e.kind === 'teleporter'), 'teleporter: the round-4 garrison carries the bomb')
}
{
    // the proof rides it LIVE: hold fire and the bombs ARM — across seeds 0-4
    // the autopilot's FEET still outrun every ring (zero deaths), and the
    // blink/boom law fires in the live run (the doctrine is exercised, not
    // only benched). The firing win proof above already graduates the bot on
    // the same rounds: it defuses the bombs on sight — zero blinks needed.
    let blinks = 0, booms = 0
    for (const seed of [0, 1, 2, 3, 4]) {
        const gs = makeGame(seed)
        gs.lives = 99
        let deaths = 0
        for (let t = 0; t < 3600 && !gs.end; t++) {
            const pad = botPad(gs)
            pad.fire = false
            step(gs, pad)
            for (const e of gs.events) {
                if (e.k === 'blink') blinks++
                if (e.k === 'boom') booms++
                if (e.k === 'death') deaths++
            }
        }
        ok(!gs.end && deaths === 0, `teleporter stress: seed ${seed} — the feet alone outrun the rings (zero deaths, got ${deaths})`)
    }
    ok(blinks >= 1 && booms >= 1, `teleporter stress: the bomb arms and detonates in the live run (blinks ${blinks}, booms ${booms})`)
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