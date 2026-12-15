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
import { makeGame, step, stateHash, continueRun, hitBoss, SPAWN_X, SKEL_HP } from '../src/games/WhipAndCandle/sim.js'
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

// ---------------------------------------------------------------- 3. the autopilot clears the whole tower
{
    // One sitting, three rooms: both halls, then the throne below. The budget
    // is the proof's, not the game's — the clock allows 18000 ticks; the run
    // wins in ~4200. (The old 3600 predates the throne: it could only ever
    // see the halls.)
    const gs = makeGame()
    let ticks = 0
    const rooms = new Set([0])
    let descended = 0
    while (!gs.end && ticks < 6000) {
        step(gs, plan(gs))
        for (const e of gs.events) {
            if (e.t === 'arrive') rooms.add(e.room)
            if (e.t === 'descend') descended++
        }
        gs.events.length = 0
        ticks++
    }
    ok('the Sovereign falls — the run is won', gs.phase === 'won' && !!gs.end && gs.end.reason === 'sovereign',
        `${ticks} ticks`)
    ok('the descent was actually walked — halls and throne', descended >= 2 && rooms.has(1) && rooms.has(2),
        `descents ${descended}, rooms {${[...rooms]}}`)
    ok('all three flames were broken', !gs.candle.alive && !gs.ironCandle.alive && !gs.niche.alive)
    ok('both drops were actually banked', gs.stats.hearts === 2 && gs.hearts === 2 && gs.heart === null,
        `hearts ${gs.hearts}`)
    ok('all three foes are down', gs.stats.kills === 3 && gs.skeleton.hp <= 0 && gs.knight.hp <= 0 && gs.boss.hp <= 0,
        `skel ${gs.skeleton.hp}, knight ${gs.knight.hp}, boss ${gs.boss.hp}`)
    // the ledger, recomputed by hand — room 0: candle 100 + heart 100 +
    // bonewright 500; room 1: iron candle 100 + iron heart 100 + Iron
    // Knight 750; the throne: the Sovereign 2000 = 3650
    ok('score ledger is exactly 3650', gs.score === 3650, `score ${gs.score}`)
    ok('the demo used the FULL charge', gs.stats.t3 >= 1, `t3 ×${gs.stats.t3}`)
    ok('the hourglass the run found was spent', gs.stats.flips >= 1, `flips ×${gs.stats.flips}`)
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

// ---------------------------------------------------------------- 10. the hourglass — slice 5 (#7415)
{
    // The cracked sconce on the Gate Hall ledge: broken by lash or steel
    // alike, it drops the hourglass charge — and the charge slows the hall.
    // Every audit below reads the sim the way the tab does: set a starting
    // condition, press the buttons, count what the world did.

    const gs = makeGame()
    ok('the niche waits in the gate hall', !!gs.niche && gs.niche.alive &&
        gs.niche.x === 208 && gs.niche.y === 132 && gs.niche.room === 0,
        gs.niche ? `${gs.niche.x},${gs.niche.y} alive ${gs.niche.alive}` : 'no niche in the sim')

    if (gs.niche) {
        // ── the whip breaks the sconce; the glass drops and banks ──
        const scoreBefore = gs.score
        gs.skeleton.x = 60              // keep the bonewright quiet for the measure
        gs.skeleton.cooldown = 9999
        gs.player.x = 196; gs.player.y = 158; gs.player.onGround = true
        step(gs, { a: true })          // the edge tick opens the charge
        step(gs, { a: false })         // release fires the tap slash
        let sawNiche = false, sawGet = false
        for (let i = 0; i < 40 && (gs.niche.alive || gs.glassdrop); i++) {
            step(gs, i > 24 ? { right: true } : {})
            for (const e of gs.events) { if (e.t === 'niche') sawNiche = true; if (e.t === 'glassget') sawGet = true }
            gs.events.length = 0
        }
        ok('the whip breaks the niche', !gs.niche.alive && sawNiche,
            `alive ${gs.niche.alive}, event ${sawNiche}`)
        ok('the glass drops onto the ledge and banks',
            gs.glass === 1 && gs.glassdrop === null && sawGet,
            `glass ${gs.glass}, drop ${gs.glassdrop ? 'still there' : 'gone'}, event ${sawGet}`)
        ok('the sconce pays no score — the glass is the prize', gs.score === scoreBefore,
            `score ${gs.score}`)
    }

    // ── the drop is room-locked, like a heart left behind ──
    {
        const g = makeGame()
        if (!g.niche) ok('a dropped glass waits in its hall', false, 'no niche in the sim')
        else {
            g.room = 1
            g.knight.x = 60
            g.player.x = 200; g.player.y = 208
            g.glassdrop = { x: 208, y: 153, vy: 0, restY: 153, landed: true, room: 0 }
            run(g, () => ({}), 30)
            ok('a dropped glass waits in its hall',
                g.glassdrop !== null && g.glass === 0,
                `drop ${g.glassdrop ? 'still there' : 'gone'}, banked ${g.glass}`)
        }
    }

    // ── ↓+B flips the glass: no jump, the hall slows ──
    {
        const g = makeGame()
        g.glass = 1
        g.player.x = 100
        let sawFlip = false
        step(g, { down: true, b: true })
        for (const e of g.events) if (e.t === 'glass') sawFlip = true
        ok('↓+B with a charge flips the glass — and does not jump',
            g.glass === 0 && g.slowT > 0 && g.stats.flips === 1 && sawFlip &&
            g.player.onGround && g.player.state !== 'air' && g.player.vy === 0,
            `glass ${g.glass}, slowT ${g.slowT}, flips ${g.stats.flips}, state ${g.player.state}`)
    }

    // ── half rate, measured — foes and the torch clock both ──
    {
        // the bonewright pinned out of throwing (cooldown 9999): he only
        // walks, so his stride measures the hall's beat directly
        const stride = (flipped) => {
            const g = makeGame()
            g.player.x = 40
            g.skeleton.x = 196
            g.skeleton.cooldown = 9999
            if (flipped) { g.glass = 1; step(g, { down: true, b: true }); g.events.length = 0 }
            const x0 = g.skeleton.x
            const t0 = g.timeLeft
            for (let i = 0; i < 60; i++) { step(g, {}); g.events.length = 0 }
            return { walk: Math.abs(x0 - g.skeleton.x), clock: t0 - g.timeLeft }
        }
        const free = stride(false)
        const slow = stride(true)
        ok('the slowed hall strides the foes at half rate',
            slow.walk > 0 && slow.walk * 2 <= free.walk + 2,
            `free ${free.walk}px, slowed ${slow.walk}px over 60 ticks`)
        ok('the torch clock burns at half rate',
            slow.clock > 0 && slow.clock * 2 <= free.clock + 2,
            `free ${free.clock}, slowed ${slow.clock} over 60 ticks`)
    }

    // ── the keeper's steel stays full speed ──
    {
        const g = makeGame()
        g.glass = 1
        g.candle.alive = false          // the measure must not hit the candle
        g.skeleton.cooldown = 9999
        g.player.x = 60
        step(g, { down: true, b: true })   // flip — the hall is now slowed
        g.events.length = 0
        g.hearts = 1
        step(g, { down: true, a: true })   // throw — the keeper is never slowed
        ok('a dagger flies through the slowed hall',
            g.daggers.length === 1 && g.slowT > 0,
            `daggers ${g.daggers.length}, slowT ${g.slowT}`)
        const x1 = g.daggers[0] ? g.daggers[0].x : 0
        for (let i = 0; i < 5; i++) { step(g, {}); g.events.length = 0 }
        ok('and it keeps its full 3.4 a tick while the hall holds',
            g.daggers.length === 1 && Math.abs(g.daggers[0].x - x1 - 17) < 0.001,
            `travelled ${g.daggers.length ? (g.daggers[0].x - x1).toFixed(1) : 'none'} px in 5 ticks`)
    }

    // ── the glass runs out ──
    {
        const g = makeGame()
        g.glass = 1
        g.skeleton.cooldown = 9999
        g.player.x = 100
        step(g, { down: true, b: true })
        let sawEnd = false
        for (let i = 0; i < 500 && g.slowT > 0; i++) {
            step(g, {})
            for (const e of g.events) if (e.t === 'glassend') sawEnd = true
            g.events.length = 0
        }
        ok('the glass runs out and the hall snaps back', g.slowT === 0 && sawEnd,
            `slowT ${g.slowT}, event ${sawEnd}`)
    }

    // ── an empty glass is no flip — ↓+B jumps as ever ──
    {
        const g = makeGame()
        g.glass = 0
        g.player.x = 100
        step(g, { down: true, b: true })
        ok('an empty glass never flips — ↓+B jumps as ever',
            g.player.state === 'air' && g.player.vy < 0 && g.slowT === 0 && g.stats.flips === 0,
            `state ${g.player.state}, vy ${g.player.vy}, slowT ${g.slowT}`)
    }

    // ── death does not take the glass: the niche stays broken, the charge stays banked ──
    {
        const g = makeGame()
        if (!g.niche) ok('death leaves the niche broken and the charge banked', false, 'no niche in the sim')
        else {
            g.niche.alive = false
            g.glass = 1
            g.timeLeft = 2                // the clock is the cleanest executioner
            for (let i = 0; i < 130; i++) { step(g, {}); g.events.length = 0 }
            ok('death leaves the niche broken and the charge banked',
                !g.niche.alive && g.glass === 1 && g.lives === 2,
                `niche ${g.niche.alive}, glass ${g.glass}, lives ${g.lives}`)
        }
    }

    // ── continue clears the dropped glass but keeps the banked charge ──
    {
        const g = makeGame()
        g.glass = 1
        g.glassdrop = { x: 208, y: 153, vy: 0, restY: 153, landed: true, room: 0 }
        g.phase = 'lost'; g.end = { reason: 'slain' }
        const cont = continueRun(g)
        ok('continue clears the dropped glass and keeps the charge',
            cont === true && g.glassdrop === null && g.glass === 1,
            `continued ${cont}, drop ${g.glassdrop ? 'there' : 'gone'}, glass ${g.glass}`)
    }

    // ── the dagger breaks the sconce too ──
    {
        const g = makeGame()
        if (!g.niche) ok('the dagger breaks the sconce too', false, 'no niche in the sim')
        else {
            g.hearts = 1
            g.skeleton.x = 60; g.skeleton.cooldown = 9999
            g.player.x = 196; g.player.y = 158; g.player.onGround = true
            step(g, { down: true, a: true })
            ok('the dagger breaks the sconce from the ledge',
                !g.niche.alive && g.glassdrop !== null,
                `alive ${g.niche.alive}, drop ${g.glassdrop ? 'dropped' : 'none'}`)
        }
    }

    // ── the hash sees the glass ──
    {
        const a = makeGame(), b = makeGame()
        b.glass = 1; b.slowT = 100; b.stats.flips = 1
        if (b.niche) b.niche.alive = false
        ok('the state hash sees the hourglass', stateHash(a) !== stateHash(b),
            `${stateHash(a)} vs ${stateHash(b)}`)
    }
}

// ---------------------------------------------------------------- 11. the Sovereign's laws — slice 6 (#7415)
{
    // The throne room's whole contract, audited beat by beat: the crown is
    // the only weak point and it is bare only in the exposed states; the
    // fold-aways land on the fixed table, never a coin-flip; the hidden
    // stair needs the iron flame out; the pale light hardens on a beat
    // count; the bolts fly flat where the keeper stood; the lean locks the
    // dash; the veil becomes the king; the crumble ends the run.

    // ── the crown is the only weak point ──
    {
        const gs = makeGame()
        gs.room = 2
        const b = gs.boss, p = gs.player
        b.x = 176; b.y = 208; b.state = 'stalk'; b.stateT = 0; b.teleportT = 9999
        p.x = 150; p.y = 208; p.onGround = true; p.facing = 1
        // the robed body: steel rings — the hood hides the crown
        step(gs, { a: true })
        step(gs, { a: false })
        let clang = false
        for (let i = 0; i < 14; i++) {
            step(gs, {})
            for (const e of gs.events) if (e.t === 'clang') clang = true
            gs.events.length = 0
        }
        ok('steel rings off the robed body — the hood hides the crown',
            clang && b.hp === 3, `clang ${clang}, hp ${b.hp}`)
        // the bare crown pays: the same swing on an emerging king
        b.state = 'emerge'; b.stateT = 0
        const hpBefore = b.hp
        step(gs, { a: true })
        step(gs, { a: false })
        for (let i = 0; i < 14; i++) step(gs, {})
        gs.events.length = 0
        ok('the bare crown pays — emerge is bare', b.hp === hpBefore - 1, `hp ${b.hp}`)
        // and the stalk is bare of crown again: the hood is down, the ring returns
        b.state = 'stalk'; b.stateT = 0
        step(gs, { a: true })
        step(gs, { a: false })
        let clang2 = false
        for (let i = 0; i < 14; i++) {
            step(gs, {})
            for (const e of gs.events) if (e.t === 'clang') clang2 = true
            gs.events.length = 0
        }
        ok('and the hood falls again — the stalk rings, the crown hides',
            clang2 && b.hp === hpBefore - 1, `clang ${clang2}, hp ${b.hp}`)
    }

    // ── the fold-aways land on the fixed table, in order ──
    {
        const gs = makeGame()
        gs.room = 2
        const b = gs.boss, p = gs.player
        p.x = 28   // far from every table place — the measure reads the fold, not the bite
        b.state = 'stalk'; b.stateT = 0; b.teleportT = 1; b.tpIndex = 0
        step(gs, {})
        ok('the fold announces itself — the next knee is the next table place',
            b.state === 'vanish' && b.tpIndex === 1, `state ${b.state}, tpIndex ${b.tpIndex}`)
        for (let i = 0; i < 18; i++) step(gs, {})
        ok('the fold lands on the table — 210, the second place',
            b.state === 'emerge' && b.x === 210, `state ${b.state}, x ${b.x}`)
        // and the next fold keeps the order: 120, the third place
        b.state = 'stalk'; b.stateT = 0; b.teleportT = 1
        step(gs, {})
        for (let i = 0; i < 18; i++) step(gs, {})
        ok('and the next fold keeps the order — 120, the third place',
            b.state === 'emerge' && b.x === 120, `state ${b.state}, x ${b.x}`)
    }

    // ── the hidden stair needs the iron flame out ──
    {
        const gs = makeGame()
        gs.room = 1
        gs.knight.x = 60; gs.knight.cooldown = 9999   // keep the hall quiet
        gs.player.x = 232; gs.player.y = 208; gs.player.onGround = true
        step(gs, { right: true })
        ok('the hidden stair stays hidden while the iron flame burns', gs.trans === null,
            `trans ${gs.trans === null ? 'null' : JSON.stringify(gs.trans)}`)
        gs.ironCandle.alive = false
        step(gs, { right: true })
        ok('the iron flame out — the hidden stair opens to the throne',
            gs.trans !== null && gs.trans.to === 2, `trans ${gs.trans === null ? 'null' : JSON.stringify(gs.trans)}`)
    }

    // ── the pale light hardens on a beat count: no bite in the emerge's first
    //    seven beats, the bite arrives on the eighth ──
    {
        const gs = makeGame()
        gs.room = 2
        const b = gs.boss, p = gs.player
        b.x = 176; b.y = 208; b.state = 'emerge'; b.stateT = 0
        p.x = 168; p.y = 208; p.onGround = true   // adx 8 — inside the bite band
        let hits = 0
        for (let i = 0; i < 7; i++) {
            step(gs, {})
            for (const e of gs.events) if (e.t === 'hit') hits++
            gs.events.length = 0
        }
        ok('the light hardens — no bite in the emerge\'s first beats',
            hits === 0 && b.state === 'emerge' && b.stateT === 7, `hits ${hits}, state ${b.state}/${b.stateT}`)
        step(gs, {})   // the eighth beat — the grace is spent
        for (const e of gs.events) if (e.t === 'hit') hits++
        gs.events.length = 0
        ok('and the bite arrives the beat the light hardens', hits === 1, `hits ${hits}`)
        // the bite is not a bug of the grace: the same proximity in the stalk bites at once
        const g2 = makeGame()
        g2.room = 2
        const b2 = g2.boss, p2 = g2.player
        b2.x = 176; b2.y = 208; b2.state = 'stalk'; b2.stateT = 0; b2.teleportT = 9999
        p2.x = 170; p2.y = 208; p2.onGround = true
        let hits2 = 0
        step(g2, {})
        for (const e of g2.events) if (e.t === 'hit') hits2++
        g2.events.length = 0
        ok('and the stalk bites at once — the grace is the emerge\'s alone', hits2 === 1, `hits ${hits2}`)
    }

    // ── the bolts fly flat, where the keeper stood ──
    {
        const gs = makeGame()
        gs.room = 2
        const b = gs.boss, p = gs.player
        b.x = 176; b.y = 208; b.state = 'windup'; b.stateT = 15
        p.x = 100; p.y = 208; p.onGround = true
        step(gs, {})   // the sixteenth beat — the first curse leaves
        ok('the hood falls back — the first curse leaves at the keeper\'s height',
            gs.bolts.length === 1 && gs.bolts[0].y === 200, `bolts ${gs.bolts.length}, y ${gs.bolts[0] ? gs.bolts[0].y : '-'}`)
        const bo = gs.bolts[0]
        const x0 = bo.x, dir0 = Math.sign(bo.vx)
        for (let i = 0; i < 5; i++) step(gs, {})
        ok('the bolt flies where the keeper stood — flat, never where he lands',
            gs.bolts.length === 1 && gs.bolts[0].y === 200 && Math.abs(gs.bolts[0].x - (x0 + dir0 * 2.6 * 5)) < 0.001,
            `x ${x0} -> ${gs.bolts[0].x}, y ${gs.bolts[0].y}`)
    }

    // ── the lean locks the dash: dodge by reading the lean, not the dash ──
    {
        const gs = makeGame()
        gs.room = 2
        const b = gs.boss, p = gs.player
        b.x = 176; b.y = 208; b.state = 'windup2'; b.stateT = 21; b.facing = -1
        p.x = 100; p.y = 208; p.onGround = true   // the keeper stands LEFT — the lean locks left
        step(gs, {})   // the lean completes
        ok('the king\'s lean locks the dash — direction is fate',
            b.state === 'dash' && b.dashDir === -1, `state ${b.state}, dashDir ${b.dashDir}`)
        const x0 = b.x
        step(gs, {})
        ok('and the charge runs the locked line', b.x < x0, `x ${x0} -> ${b.x}`)
    }

    // ── the veil becomes the king ──
    {
        const gs = makeGame()
        gs.room = 2
        const b = gs.boss
        b.hp = 1; b.phase = 1; b.state = 'stalk'; b.stateT = 0; b.teleportT = 9999
        hitBoss(gs)
        ok('the last veil crown burns — the king rises', b.state === 'unveil' && b.hp === 0,
            `state ${b.state}, hp ${b.hp}`)
        for (let i = 0; i < 36; i++) step(gs, {})
        ok('the king stands unveiled — five crowns to break',
            b.phase === 2 && b.hp === 5 && b.state === 'stalk',
            `phase ${b.phase}, hp ${b.hp}, state ${b.state}`)
    }

    // ── the crumble ends the run ──
    {
        const gs = makeGame()
        gs.room = 2
        const b = gs.boss
        b.phase = 2; b.hp = 1; b.state = 'stalk'; b.stateT = 0; b.teleportT = 9999
        hitBoss(gs)
        ok('the king crumbles', b.state === 'dead' && b.hp === 0, `state ${b.state}, hp ${b.hp}`)
        const scoreBefore = gs.score
        for (let i = 0; i < 120 && gs.phase !== 'won'; i++) step(gs, {})
        ok('the crumble ends the run — the throne is won, 2000 to the ledger',
            gs.phase === 'won' && !!gs.end && gs.end.reason === 'sovereign' && gs.score === scoreBefore + 2000,
            `phase ${gs.phase}, reason ${gs.end && gs.end.reason}, score ${gs.score}`)
    }

    // ── the folded forms cannot bite — and the unfolded ones do ──
    {
        const gs = makeGame()
        gs.room = 2
        const b = gs.boss, p = gs.player
        b.x = 176; b.y = 208
        p.x = 170; p.y = 208; p.onGround = true   // adx 6 — inside the bite band
        b.state = 'vanish'; b.stateT = 5; b.teleportT = 9999
        let hits = 0
        for (let i = 0; i < 10; i++) {
            step(gs, {})
            for (const e of gs.events) if (e.t === 'hit') hits++
            gs.events.length = 0
        }
        ok('the folded-away cannot bite — the veil is between', hits === 0 && b.state === 'vanish',
            `hits ${hits}, state ${b.state}`)
        b.state = 'unveil'; b.stateT = 5
        p.inv = 0
        for (let i = 0; i < 10; i++) {
            step(gs, {})
            for (const e of gs.events) if (e.t === 'hit') hits++
            gs.events.length = 0
        }
        ok('nor can the holding-breath — the room waits between forms', hits === 0 && b.state === 'unveil',
            `hits ${hits}, state ${b.state}`)
    }
}

// ---------------------------------------------------------------- 12. the Hour Chapel — slice 7 (#7871)
{
    // Behind the broken sconce, a chapel of spent time. The door is an
    // EDGE-PRESS of right at the niche arch — a held button is not an
    // intention to enter (the planner's route holds right through the band,
    // and test 3's 4154 pin is the proof the throne room stays untouched).
    // The keep's torch clock holds its breath there while the chapel's own
    // glass runs; each spent time-candle hands its second back, and clearing
    // all six pays the seconds left at 25 apiece. Expectations are LITERAL
    // numbers, like every audit above.

    // ── the door: sealed until the sconce breaks, then an edge-press ──
    {
        const g = makeGame()
        g.player.x = 213; g.player.y = 158; g.player.onGround = true; g.player.state = 'idle'
        step(g, { right: true })   // edge-press at the arch — the sconce still burns
        ok('the niche door stays sealed while the sconce burns', g.trans === null,
            `trans ${g.trans === null ? 'null' : JSON.stringify(g.trans)}`)
        g.niche.alive = false
        step(g, {})                // release the button
        g.player.x = 213; g.player.y = 158; g.player.onGround = true; g.player.state = 'idle'
        step(g, { right: true })   // a fresh press — the intention to enter
        ok('the sconce broken, a fresh press opens the chapel door',
            g.trans !== null && g.trans.to === 3,
            `trans ${g.trans === null ? 'null' : JSON.stringify(g.trans)}`)
        for (let i = 0; i < 30 && g.trans; i++) step(g, {})
        ok('the chapel swallows the traveler at its west door',
            g.room === 3 && g.player.x === 34 && g.player.y === 208,
            `room ${g.room}, x ${g.player.x}, y ${g.player.y}`)
    }

    // ── a held right never opens it; only the edge does ──
    {
        const g = makeGame()
        g.niche.alive = false
        g.player.x = 213; g.player.y = 158; g.player.onGround = true; g.player.state = 'idle'
        g.prevRight = true         // right was already held a tick ago
        step(g, { right: true })   // the same held button — no edge, no door
        ok('a held right never opens the niche door', g.trans === null,
            `trans ${g.trans === null ? 'null' : JSON.stringify(g.trans)}`)
        step(g, {})                // release — the edge resets
        g.player.x = 213; g.player.y = 158; g.player.onGround = true; g.player.state = 'idle'
        step(g, { right: true })   // a fresh press — the door opens
        ok('and a fresh press at the arch opens it',
            g.trans !== null && g.trans.to === 3,
            `trans ${g.trans === null ? 'null' : JSON.stringify(g.trans)}`)
    }

    // ── the press left of the band walks the ledge, never descends ──
    {
        const g = makeGame()
        g.niche.alive = false
        g.player.x = 205; g.player.y = 158; g.player.onGround = true; g.player.state = 'idle'
        step(g, { right: true })
        ok('the press left of the arch walks the ledge', g.trans === null,
            `trans ${g.trans === null ? 'null' : JSON.stringify(g.trans)}`)
    }

    // ── the chapel holds the keep's clock and runs its own ──
    {
        const g = makeGame()
        g.room = 3
        const tl = g.timeLeft, bc = g.bonus.clock
        run(g, () => ({}), 60)
        ok('the chapel holds the keep\'s torch clock', g.timeLeft === tl,
            `timeLeft ${tl} -> ${g.timeLeft}`)
        ok('and runs its own glass', g.bonus.clock === bc - 60,
            `clock ${bc} -> ${g.bonus.clock} over 60 ticks`)
    }

    // ── the way back: hold left at the west wall — always open ──
    {
        const g = makeGame()
        g.room = 3
        g.player.x = 26; g.player.y = 208; g.player.onGround = true; g.player.state = 'idle'
        step(g, { left: true })
        ok('hold left at the west wall — the chapel lets the traveler go',
            g.trans !== null && g.trans.to === 0,
            `trans ${g.trans === null ? 'null' : JSON.stringify(g.trans)}`)
        const h = makeGame()
        h.room = 3
        h.bonus.done = true; h.bonus.result = 'spent'
        h.player.x = 26; h.player.y = 208; h.player.onGround = true; h.player.state = 'idle'
        step(h, { left: true })
        ok('the way back stays open once the moment is spent',
            h.trans !== null && h.trans.to === 0,
            `trans ${h.trans === null ? 'null' : JSON.stringify(h.trans)}`)
    }

    // ── the refund lands exactly, and the clear pays the seconds left ──
    {
        const g = makeGame()
        g.room = 3
        g.player.x = 56; g.player.y = 208; g.player.onGround = true
        g.player.state = 'idle'; g.player.facing = 1
        // five candles spent by hand — the audit reads the sim; the hand sets
        // the table. The sixth stands at x=64, one tap-reach from the keeper.
        for (let i = 1; i < 6; i++) g.bonus.candles[i].alive = false
        g.bonus.clock = 1141
        const scoreBefore = g.score
        step(g, { a: true })     // the edge tick opens the charge
        step(g, { a: false })    // release fires the tap slash
        let broke = false, refundOk = false, before = 0
        for (let i = 0; i < 30 && !broke; i++) {
            before = g.bonus.clock
            step(g, {})
            if (g.events.some(e => e.t === 'sandrefund')) {
                broke = true
                refundOk = g.bonus.clock === before - 1 + 300
            }
            g.events.length = 0
        }
        ok('the whip breaks a time-candle — its second is given back',
            broke && refundOk, `clock ${before} -> ${g.bonus.clock} (expected +299: +300 refund, -1 beat)`)
        ok('five spent and the sixth — the moment is cleared',
            g.bonus.done && g.bonus.result === 'cleared',
            `done ${g.bonus.done}, result ${g.bonus.result}`)
        ok('the clear pays the seconds left on the glass, 25 apiece',
            g.bonus.paid === Math.ceil(g.bonus.clock / 60) * 25 &&
            g.score === scoreBefore + 100 + g.bonus.paid,
            `paid ${g.bonus.paid}, clock ${g.bonus.clock}, score ${g.score}`)
    }

    // ── the glass empties: spent, returned, and the door seals behind ──
    {
        const g = makeGame()
        g.room = 3
        g.bonus.clock = 2
        let spent = false
        for (let i = 0; i < 10 && !spent; i++) {
            step(g, {})
            for (const e of g.events) if (e.t === 'bonusspent') spent = true
            g.events.length = 0
        }
        ok('the glass empties — the moment is spent',
            spent && g.bonus.done && g.bonus.result === 'spent',
            `done ${g.bonus.done}, result ${g.bonus.result}`)
        ok('the spent traveler is returned to the ledge',
            g.trans !== null && g.trans.to === 0,
            `trans ${g.trans === null ? 'null' : JSON.stringify(g.trans)}`)
        for (let i = 0; i < 30 && g.trans; i++) step(g, {})
        ok('the return lands on the ledge, by the niche',
            g.room === 0 && g.player.x === 209 && g.player.y === 158,
            `room ${g.room}, x ${g.player.x}, y ${g.player.y}`)
        // the door seals behind them — done is done
        g.niche.alive = false
        g.player.x = 213; g.player.y = 158; g.player.onGround = true; g.player.state = 'idle'
        g.prevRight = false
        step(g, { right: true })
        ok('the door seals behind the spent traveler', g.trans === null,
            `trans ${g.trans === null ? 'null' : JSON.stringify(g.trans)}`)
        // and the keep's clock burns again on the ledge
        const tl = g.timeLeft
        for (let i = 0; i < 10; i++) { step(g, {}); g.events.length = 0 }
        ok('and the keep\'s clock burns again on the ledge', g.timeLeft === tl - 10,
            `timeLeft ${tl} -> ${g.timeLeft}`)
    }

    // ── a spent chapel keeps no clock at all ──
    {
        const g = makeGame()
        g.room = 3
        g.bonus.done = true
        g.bonus.result = 'spent'
        const tl = g.timeLeft, bc = g.bonus.clock
        run(g, () => ({}), 60)
        ok('a spent chapel keeps no clock at all',
            g.timeLeft === tl && g.bonus.clock === bc,
            `timeLeft ${tl} -> ${g.timeLeft}, clock ${bc} -> ${g.bonus.clock}`)
    }

    // ── the throne holds its breath in the chapel ──
    {
        const g = makeGame()
        g.room = 3
        const b = g.boss
        b.x = 176; b.y = 208; b.state = 'stalk'; b.stateT = 0; b.teleportT = 9999
        const x0 = b.x, st = b.stateT
        run(g, () => ({}), 30)
        ok('the Sovereign holds still in the chapel — no foe, no bolt',
            b.x === x0 && b.stateT === st && g.bolts.length === 0,
            `x ${x0} -> ${b.x}, stateT ${st} -> ${b.stateT}, bolts ${g.bolts.length}`)
    }

    // ── the hash sees the chapel ──
    {
        const a = makeGame(), b = makeGame()
        b.room = 3; b.bonus.candles[0].alive = false; b.bonus.clock = 1200
        ok('the state hash sees the chapel', stateHash(a) !== stateHash(b),
            `${stateHash(a)} vs ${stateHash(b)}`)
    }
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
        ['the flip never spends the glass', 'src/games/WhipAndCandle/sim.js', 'gs.glass--', 'gs.glass -= 0'],
        ['the hall never slows', 'src/games/WhipAndCandle/sim.js',
            'function hallHold(gs) { return gs.slowT > 0 && gs.tick % 2 === 0 }',
            'function hallHold(gs) { return false }'],
        // the throne's own laws (slice 6)
        ['the crown is not the only weak point', 'src/games/WhipAndCandle/sim.js',
            "new Set(['emerge', 'windup', 'windup2', 'recover2'])",
            "new Set(['emerge', 'windup', 'windup2', 'recover2', 'stalk'])"],
        ['the fold-away is no longer the fixed table', 'src/games/WhipAndCandle/sim.js',
            'BOSS_TP = [70, 210, 120, 190, 90, 160]', 'BOSS_TP = [70, 211, 120, 190, 90, 160]'],
        ['the hidden stair ignores the iron flame', 'src/games/WhipAndCandle/sim.js',
            'input.right && !gs.ironCandle.alive', 'input.right && true'],
        ['the emerge grace never protects', 'src/games/WhipAndCandle/sim.js',
            'BOSS_EMERGE_GRACE = 8', 'BOSS_EMERGE_GRACE = 0'],
        ['the king never unveils', 'src/games/WhipAndCandle/sim.js',
            "b.state = 'unveil'; b.stateT = 0", "b.state = 'stalk'; b.stateT = 0"],
        ['the crumble never ends the throne', 'src/games/WhipAndCandle/sim.js',
            'b.deadT >= BOSS_DEAD + WIN_HOLD', 'b.deadT >= 999999'],
        ['the dash never locks its lean', 'src/games/WhipAndCandle/sim.js',
            'b.dashDir = b.facing', 'b.dashDir = -b.facing'],
        // the chapel's own laws (slice 7)
        ['the Sovereign steps even in the chapel', 'src/games/WhipAndCandle/sim.js',
            'else if (gs.room === 2) stepBoss(gs)', 'else stepBoss(gs)'],
        ['the chapel burns the keep clock', 'src/games/WhipAndCandle/sim.js',
            'gs.room !== 3) gs.timeLeft--', 'true) gs.timeLeft--'],
        ['the time-candle gives no second back', 'src/games/WhipAndCandle/sim.js',
            'gs.bonus.clock += BONUS_REFUND', 'gs.bonus.clock += 0'],
        ['the clear never pays the ledger', 'src/games/WhipAndCandle/sim.js',
            'gs.score += gs.bonus.paid', 'gs.score += 0'],
        ['the spent door never seals', 'src/games/WhipAndCandle/sim.js',
            '!gs.niche.alive && !gs.bonus.done &&', '!gs.niche.alive && true &&'],
        ['a held right opens the chapel door', 'src/games/WhipAndCandle/sim.js',
            'rEdge && input.right) startDescent(gs, 3)', 'input.right) startDescent(gs, 3)'],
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