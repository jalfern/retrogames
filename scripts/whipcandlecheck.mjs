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
import { makeGame, step, stateHash, continueRun, hitBoss, SPAWN_X, SKEL_HP,
    GALLERY, GROUND_Y, WALL_L, WALL_R, HURT_TICKS, DESCENT_TICKS, TIME_LIMIT,
    CLOCK_BLOCK, CLOCK_DOOR_X, ROOM3_SPAWN_X, CLOCK_EXIT_X, ROOM1_GALLERY_X,
    CLOCK_TICKS, CLOCK_REFUND, CLOCK_CANDLE_SCORE, CLOCK_CLEAR_SCORE, CLOCK_CLEAR_TIME,
    // the corridor (#8135) — constants position the audit; every expectation
    // below is a LITERAL number, so a changed constant cannot slip through
    BONE_DOOR_X, ROOM4_SPAWN_X, ROOM4_EXIT_X, CORRIDOR_PILLAR_XS, CORRIDOR_FOE_X,
    // the roost (#12312) — constants position the audit; the pins below are
    // literals, so a changed constant cannot slip through
    BAT_PERCH, BAT_BAND_Y, BAT_DIVE_TICKS, BAT_HOVER_TICKS, BAT_SCORE } from '../src/games/WhipAndCandle/sim.js'
import { plan } from '../src/games/WhipAndCandle/planner.js'
import { makeBanners, pushBanner, tickBanners, clearBanners } from '../src/games/WhipAndCandle/banners.js'
import { MUSIC } from '../src/utils/AudioController.js'
import { ROOM_BEDS, SFX } from '../src/games/WhipAndCandle/sounds.js'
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
    // wins in ~5700 (the demon beneath the crown, #8629, added its held
    // breath and its seven-crown fight to the throne's ledger). (The old 3600
    // predates the throne: it could only ever see the halls.)
    const gs = makeGame()
    let ticks = 0
    const rooms = new Set([0])
    let descended = 0
    while (!gs.end && ticks < 9000) {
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
    // Knight 750; the throne: the Sovereign 2000 = 3650. The knight's cross
    // banks on the walk-over — scoreless, so the ledger stands. His axe
    // banks the same way, and the autopilot never hurls it. The fallen pay
    // their wage: the skeleton's coin (100) and the knight's coin (100), both
    // banked on the walk-over = 3850.
    ok('score ledger is exactly 3850', gs.score === 3850, `score ${gs.score}`)
    ok('the run banked both fallen coins', gs.stats.coins === 2 && gs.coins.length === 0,
        `coins ×${gs.stats.coins}, floor ${gs.coins.length}`)
    ok('the wage law never turned during the ledger run — two wages, no meat',
        gs.wages === 2 && gs.stats.meat === 0 && gs.meatdrop === null,
        `wages ${gs.wages}, meat ×${gs.stats.meat}, floor ${!!gs.meatdrop}`)
    ok('the demo used the FULL charge', gs.stats.t3 >= 1, `t3 ×${gs.stats.t3}`)
    ok('the hourglass the run found was spent', gs.stats.flips >= 1, `flips ×${gs.stats.flips}`)
    ok('no lives were lost', gs.lives === 3, `lives ${gs.lives}`)
    ok('the clock never ran out', gs.timeLeft > 0, `${Math.floor(gs.timeLeft / 60)}s left`)
    ok('the ledger run never sees the orb — the autopilot never enters the clock room', gs.orb === 0, `orb ${gs.orb}`)
    ok('the ledger run banks the knight\'s cross on the walk-over and never hurls it',
        gs.cross === 3 && gs.stats.crosses === 0 && gs.crossdrop === null,
        `cross ${gs.cross}, thrown ${gs.stats.crosses}`)
    ok('the ledger run banks the axe on the walk-over and never hurls it',
        gs.axe === 3 && gs.stats.axes === 0 && gs.axedrop === null,
        `axe ${gs.axe}, thrown ${gs.stats.axes}`)
    // the corridor's law: no plan enters — the ledger stands outside room 4
    ok('the ledger run never sees the corridor', !rooms.has(4), `rooms {${[...rooms]}}`)
    // the top's law (#8629 stage 2): the planner shuffles the gallery only to
    // the iron candle and never holds ↑ at the east end — the ledger stands
    // outside room 5, and the 3850 stands with it
    ok('the ledger run never sees the top', !rooms.has(5), `rooms {${[...rooms]}}`)
}

// ------------------------------------------------- 3b. the demo variant shows the room
{
    // The attract demo runs plan(gs, 1) — the same autopilot with the
    // clock-room detour (#7887 item 7). The proof above is untouched: the
    // default plan never enters. The variant must still win the run — the
    // detour is a visit, not a tax: the fifth candle pays, seals the door,
    // and the standard plan resumes on the gallery.
    const gs = makeGame()
    let ticks = 0
    const rooms = new Set([0])
    while (!gs.end && ticks < 8000) {
        step(gs, plan(gs, 1))
        for (const e of gs.events) if (e.t === 'arrive') rooms.add(e.room)
        gs.events.length = 0
        ticks++
    }
    ok('the variant run is won too', gs.phase === 'won' && !!gs.end && gs.end.reason === 'sovereign',
        `${ticks} ticks`)
    ok('the variant walk actually entered the clock room', rooms.has(3),
        `rooms {${[...rooms]}}`)
    ok('the variant cleared the room — five candles, the payout sealed it',
        gs.clock.done && gs.clock.broken === 5, `done ${gs.clock.done}, broken ${gs.clock.broken}`)
    // the ledger, recomputed: the proof's 3850 (the detour banks the same two
    // coins) + five gilded candles (750) + the clear payout (1000) = 5600 —
    // the detour adds the room, never takes
    ok('the variant ledger is the proof ledger plus the room — 5600',
        gs.score === 5600, `score ${gs.score}`)
    ok('the variant banks the same hearts and kills as the proof',
        gs.hearts === 2 && gs.stats.kills === 3, `hearts ${gs.hearts}, kills ${gs.stats.kills}`)
    ok('the payout armed the quiver the ledger run never sees', gs.orb > 0, `orb ${gs.orb}`)
    // the detour visits the clock room and only the clock room — 5600 stands
    ok('the variant never detours to the corridor either', !rooms.has(4), `rooms {${[...rooms]}}`)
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
    g2.events.length = 0
    step(g2, { down: true, a: true })
    ok('an empty quiver crouch-whips instead of throwing',
        g2.player.state === 'charge' && g2.daggers.length === 0 && g2.hearts === 0 &&
        g2.player.low === true,
        `state ${g2.player.state}, daggers ${g2.daggers.length}, low ${g2.player.low}`)
    for (let i = 0; i < 20; i++) step(g2, { down: true, a: true })
    step(g2, { down: true })
    const g2whip = g2.events.find(e => e.t === 'whip')
    ok('the crouch-whip fires on release, charge tiers and all',
        g2.player.state === 'whip' && g2.stats.t1 + g2.stats.t2 + g2.stats.t3 === 1 &&
        g2.player.whipLow === true && g2whip?.low === true,
        `state ${g2.player.state}, tiers ${g2.stats.t1}/${g2.stats.t2}/${g2.stats.t3}, low ${g2whip?.low}`)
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

    // ── the clock's execution: the run ends once, and the glass stays banked ──
    {
        const g = makeGame()
        if (!g.niche) ok('the clock execution ends the run, niche broken, charge banked', false, 'no niche in the sim')
        else {
            g.niche.alive = false
            g.glass = 1
            g.timeLeft = 2                // the clock is the cleanest executioner
            for (let i = 0; i < 130; i++) { step(g, {}); g.events.length = 0 }
            // #8782: the execution ends the run — the niche stays broken, the
            // charge stays banked, and no life drains behind the fall
            ok('the clock execution ends the run — niche broken, charge banked',
                !g.niche.alive && g.glass === 1 && g.lives === 3 && g.phase === 'lost',
                `niche ${g.niche.alive}, glass ${g.glass}, lives ${g.lives}, phase ${g.phase}`)
        }
    }

    // ── #8782: the execution is not a loop — one fall, then the end, and
    //    CONTINUE still hands back a fresh clock ──
    {
        const g = makeGame()
        g.timeLeft = 2
        let deaths = 0
        for (let i = 0; i < 320; i++) { step(g, {}); for (const e of g.events) if (e.t === 'die') deaths++; g.events.length = 0 }
        ok('the clock ran out — one fall, then the end: no life drains, no respawn-kill',
            deaths === 1 && g.phase === 'lost' && !!g.end && g.end.reason === 'time' &&
            g.lives === 3 && g.timeLeft === 0,
            `deaths ${deaths}, phase ${g.phase}, reason ${g.end && g.end.reason}, lives ${g.lives}, timeLeft ${g.timeLeft}`)
        const cont = continueRun(g)
        ok('CONTINUE after the clock ran out — a fresh clock, the run resumes',
            cont === true && g.phase === 'play' && g.timeLeft === TIME_LIMIT && g.lives === 3,
            `continued ${cont}, phase ${g.phase}, timeLeft ${g.timeLeft}, lives ${g.lives}`)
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
    // dash; the veil becomes the king; the king's fall converges and the
    // demon beneath the crown rises (#8629); the demon's fall crumbles and
    // ends the run.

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

    // ── the throne room's way back up (#8122) ──
    {
        // hold left at the left wall's foot — the dark stair he arrived by
        const gs = makeGame()
        gs.room = 2
        gs.boss.x = 176; gs.boss.volleyCd = 9999; gs.boss.teleportT = 9999   // keep the throne quiet
        gs.player.x = 25; gs.player.y = 208; gs.player.onGround = true
        step(gs, {})
        ok('no intention at the arch — the wall holds', gs.trans === null,
            `trans ${gs.trans === null ? 'null' : JSON.stringify(gs.trans)}`)
        gs.player.x = 24
        step(gs, { left: true })
        ok('hold left at the arch — the throne gives the Vigil Hall back',
            gs.trans !== null && gs.trans.to === 1 && gs.trans.from === 2,
            `trans ${gs.trans === null ? 'null' : JSON.stringify(gs.trans)}`)
        // the landing: the Vigil Hall's right edge, on the floor — the mirror
        // of ROOM0_RETURN_X's six-past-the-edge rule (232 − 6 = 226)
        for (let i = 0; i < DESCENT_TICKS; i++) step(gs, {})
        ok('the keeper lands six past the hidden stair — 226, on the floor',
            gs.room === 1 && gs.player.x === 226 && gs.player.y === 208 && gs.trans === null,
            `room ${gs.room}, x ${gs.player.x}, y ${gs.player.y}`)
        // the state gate holds: knockback at the arch is no door
        const g2 = makeGame()
        g2.room = 2
        g2.boss.x = 176; g2.boss.volleyCd = 9999; g2.boss.teleportT = 9999
        g2.player.x = 21; g2.player.y = 208; g2.player.onGround = true
        g2.player.state = 'hurt'; g2.player.stateT = 0
        step(g2, { left: true })
        ok('knockback at the arch is no door — the state gate holds', g2.trans === null,
            `trans ${g2.trans === null ? 'null' : JSON.stringify(g2.trans)}`)
    }

    // ── the stagger keeps the wall law (#8708): a blow near a wall never
    //    carries the keeper through it. The normal path clamps x to the band
    //    [WALL_L + 7, WALL_R − 7]; the hurt path used to return before that
    //    clamp, so an 18-tick stagger at vx ±1.5 (up to 27 px) hurled the
    //    keeper off the 256 px canvas and snapped him back. Same manual-state
    //    style as the arch test above: inv kept high so nothing re-hits him
    //    mid-stagger, and the hurt block returns before any room exit ──
    {
        // west wall: staggered hard left from the clamp floor, he must stay at it
        const gl = makeGame()
        gl.player.x = WALL_L + 7; gl.player.y = GROUND_Y; gl.player.onGround = true
        gl.player.state = 'hurt'; gl.player.stateT = 0
        gl.player.vx = -1.5; gl.player.vy = 0; gl.player.inv = 9999
        let minX = Infinity
        for (let i = 0; i < HURT_TICKS + 2; i++) { step(gl, {}); minX = Math.min(minX, gl.player.x) }
        ok('a leftward stagger cannot cross the west wall — the clamp holds',
            minX >= WALL_L + 7, `min x ${minX.toFixed(1)} (floor ${WALL_L + 7})`)
        // east wall: the mirror
        const gr = makeGame()
        gr.player.x = WALL_R - 7; gr.player.y = GROUND_Y; gr.player.onGround = true
        gr.player.state = 'hurt'; gr.player.stateT = 0
        gr.player.vx = 1.5; gr.player.vy = 0; gr.player.inv = 9999
        let maxX = -Infinity
        for (let i = 0; i < HURT_TICKS + 2; i++) { step(gr, {}); maxX = Math.max(maxX, gr.player.x) }
        ok('a rightward stagger cannot cross the east wall — the clamp holds',
            maxX <= WALL_R - 7, `max x ${maxX.toFixed(1)} (ceiling ${WALL_R - 7})`)
    }

    // ── the wall law beyond the stagger (#8766 job 3): the death-fall is the
    //    one documented exception — "the body drops as it lists" (#8708's
    //    note) — so the corpse keeps the walk speed it died at (±0.9) for
    //    DEAD_TICKS and may slide off the canvas by design. What must never
    //    happen is stranding: in all six rooms the fall ends with a respawn
    //    inside the band, and CONTINUE re-places the keeper inside the band
    //    too. Worst case is both edges — the slide runs up to 90 px, so the
    //    audit kills him at each clamp floor/ceiling and pins the landing ──
    {
        for (const r of [0, 1, 2, 3, 4, 5]) {
            // the death-fall: killed at each band edge, the fall runs its
            // DEAD_TICKS, and the respawn must land in the band, on the floor
            let stranded = null
            for (const edge of [{ x: WALL_L + 7, vx: -0.9 }, { x: WALL_R - 7, vx: 0.9 }]) {
                const g = makeGame()
                g.room = r
                g.lives = 3
                g.player.x = edge.x; g.player.y = GROUND_Y; g.player.onGround = true
                g.player.state = 'dead'; g.player.deadT = 0
                g.player.vx = edge.vx; g.player.vy = -3.2
                g.player.inv = 9999                    // the corpse is the corpse — nothing re-hits it
                for (let i = 0; i < 130; i++) { step(g, {}); g.events.length = 0 }
                const p = g.player
                const inBand = p.x >= WALL_L + 7 && p.x <= WALL_R - 7
                if (!inBand || p.state === 'dead' || p.y !== GROUND_Y || !p.onGround) {
                    stranded = `edge ${edge.x}: x ${p.x.toFixed(1)}, state ${p.state}, y ${p.y}, onGround ${p.onGround}`
                }
            }
            ok(`room ${r}: the death-fall never strands the keeper — the respawn lands in the band`,
                stranded === null, stranded ?? `respawns inside [${WALL_L + 7}, ${WALL_R - 7}]`)
            // CONTINUE: the over-screen retry re-places him in the band too —
            // every room's spawn constant sits inside the wall law
            const gc = makeGame()
            gc.room = r
            gc.phase = 'lost'; gc.end = { reason: 'slain' }
            const cont = continueRun(gc)
            const p = gc.player
            ok(`room ${r}: CONTINUE re-places the keeper inside the band`,
                cont === true && p.x >= WALL_L + 7 && p.x <= WALL_R - 7 &&
                p.y === GROUND_Y && p.onGround && p.state === 'idle',
                `continued ${cont}, x ${p.x.toFixed(1)}, y ${p.y}, state ${p.state}`)
        }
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

    // ── the king's fall is not the end — the demon beneath the crown (#8629) ──
    {
        const gs = makeGame()
        gs.room = 2
        const b = gs.boss
        b.phase = 2; b.hp = 1; b.state = 'stalk'; b.stateT = 0; b.teleportT = 9999
        hitBoss(gs)
        ok('the king\'s fall interrupts the win wash — the curse converges, it is not death',
            b.state === 'converge' && b.hp === 0 && b.phase === 2 && gs.phase === 'play',
            `state ${b.state}, hp ${b.hp}, phase ${b.phase}, gs ${gs.phase}`)
        // 47 beats: the curse still gathers. Beat 48: the rise begins.
        for (let i = 0; i < 47; i++) step(gs, {})
        ok('the converge holds its 48 beats', b.state === 'converge' && b.stateT === 47,
            `state ${b.state}, stateT ${b.stateT}`)
        step(gs, {})
        ok('and the rise begins — the true form is coming', b.state === 'rise' && b.stateT === 0,
            `state ${b.state}, stateT ${b.stateT}`)
        // 55 more beats of rise; beat 56: the demon stands, seven crowns of its own
        for (let i = 0; i < 55; i++) step(gs, {})
        ok('the rise holds its 56 beats', b.state === 'rise' && b.phase === 2,
            `state ${b.state}, phase ${b.phase}`)
        step(gs, {})
        ok('the demon stands — the third form, seven crowns',
            b.phase === 3 && b.hp === 7 && b.state === 'stalk',
            `phase ${b.phase}, hp ${b.hp}, state ${b.state}`)
        // and the demon's fall IS the end: the same crumble, the same ending
        b.hp = 1
        hitBoss(gs)
        ok('the demon falls — the crumble begins', b.state === 'dead' && b.hp === 0,
            `state ${b.state}, hp ${b.hp}`)
        const scoreBefore = gs.score
        for (let i = 0; i < 120 && gs.phase !== 'won'; i++) step(gs, {})
        ok('the crumble ends the run — the throne is won, 2000 to the ledger',
            gs.phase === 'won' && !!gs.end && gs.end.reason === 'sovereign' && gs.score === scoreBefore + 2000,
            `phase ${gs.phase}, reason ${gs.end && gs.end.reason}, score ${gs.score}`)
    }

    // ── retreat mid-crumble: the crumble waits, the win stands (#8122) ──
    {
        const gs = makeGame()
        gs.room = 2
        const b = gs.boss, p = gs.player
        // the full sequence to the demon's fall (#8629): the king's fall
        // converges, the demon rises, the demon's fall is the crumble
        b.phase = 2; b.hp = 1; b.state = 'stalk'; b.stateT = 0; b.teleportT = 9999
        hitBoss(gs)
        for (let i = 0; i < 104; i++) step(gs, {})
        b.hp = 1
        hitBoss(gs)
        ok('the demon crumbles', b.state === 'dead' && b.hp === 0, `state ${b.state}, hp ${b.hp}`)
        const scoreBefore = gs.score
        // walk out the arch while the crumble runs
        p.x = 24; p.y = 208; p.onGround = true
        step(gs, { left: true })
        ok('the crumble allows the retreat — the arch opens mid-fall',
            gs.trans !== null && gs.trans.to === 1 && gs.trans.from === 2,
            `trans ${gs.trans === null ? 'null' : JSON.stringify(gs.trans)}`)
        const frozen = b.deadT
        for (let i = 0; i < DESCENT_TICKS; i++) step(gs, {})
        ok('the crumble waits in the empty throne — the foe law',
            gs.room === 1 && b.deadT === frozen && gs.phase === 'play',
            `room ${gs.room}, deadT ${b.deadT}, phase ${gs.phase}`)
        // back down again: the crumble resumes and finishes its fall
        gs.room = 2
        p.x = 100; p.y = 208; p.onGround = true
        let won = false
        for (let i = 0; i < 200 && !won; i++) { step(gs, {}); won = gs.phase === 'won' }
        ok('and the win stands on return — the crumble finished its fall',
            won && gs.end.reason === 'sovereign' && gs.score === scoreBefore + 2000,
            `phase ${gs.phase}, score ${gs.score}`)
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

// ---------------------------------------------------------------- 12. the clock room — slice 7 (#7869)
{
    // The gap's own words: "the hourglass slows the hall (slice 5), but there
    // is no timing-bonus room behind it; the torch-clock still only counts
    // down." The room's laws, one test each: the door (an intact block is a
    // plain edge; any lash breaks it — no score for scenery), the burn (only
    // inside, slowed by the glass), the payout (score + room time per candle;
    // the clear pays score + torch-clock back), the seal (cleared OR expired),
    // the expulsion (expiry spits you to the gallery, no payout), the silence
    // (no foe acts in the room, no steel reaches the throne across the wall),
    // and the death law (respawn in the room, clock refilled, candles stay).
    const evs = []
    const runEv = (g, inputFn, ticks, evList = evs) => {
        for (let i = 0; i < ticks && !g.end; i++) {
            step(g, inputFn(g, i))
            for (const e of g.events) evList.push(e)
            g.events.length = 0
        }
        return evList
    }

    // 12a. the door — an intact block is a plain edge
    const gs = makeGame()
    gs.room = 1
    gs.player.x = 92; gs.player.y = GALLERY.y; gs.player.onGround = true; gs.player.state = 'idle'
    runEv(gs, () => ({ left: true }), 30)
    ok('an intact block is a plain edge', gs.room === 1 && gs.trans === null && !evs.some((e) => e.t === 'descend'),
        `room ${gs.room}, x ${gs.player.x.toFixed(1)}, y ${gs.player.y}`)
    ok('the room clock waits outside the room', gs.clock.left === CLOCK_TICKS, `left ${gs.clock.left}`)

    // any lash breaks the gilded block — and no score for scenery
    gs.player.x = 90; gs.player.y = GALLERY.y; gs.player.onGround = true; gs.player.state = 'idle'; gs.player.facing = 1
    const scoreBefore = gs.score
    runEv(gs, (g, i) => (i < 3 ? { a: true } : {}), 20)
    ok('any lash breaks the gilded block', !gs.clockBlock.alive && evs.some((e) => e.t === 'clockblock'))
    ok('no score for scenery — the room is the prize', gs.score === scoreBefore, `score ${gs.score}`)

    // the broken block opens the gallery's left end
    runEv(gs, () => ({ left: true }), 4)
    ok('the broken block opens the gallery end', gs.trans !== null && gs.trans.to === 3 && gs.trans.from === 1,
        `trans ${gs.trans && gs.trans.to}`)
    runEv(gs, () => ({}), DESCENT_TICKS + 2)
    ok('the room takes you in', gs.room === 3 && gs.trans === null && Math.abs(gs.player.x - ROOM3_SPAWN_X) < 0.01 && gs.player.y === GROUND_Y,
        `room ${gs.room}, x ${gs.player.x}, y ${gs.player.y}`)

    // 12b. the burn — inside only, and the glass slows it like any hall
    const left0 = gs.clock.left
    runEv(gs, () => ({}), 60)
    ok('the room clock burns inside the room', left0 - gs.clock.left === 60, `burned ${left0 - gs.clock.left} of 60`)
    const gs2 = makeGame()
    gs2.room = 3
    gs2.slowT = 420
    const left2 = gs2.clock.left
    runEv(gs2, () => ({}), 40)
    ok('the glass slows the room clock', left2 - gs2.clock.left === 20, `burned ${left2 - gs2.clock.left} of 40`)

    // 12c. the payout — a candle buys score and room time back. The whip run
    // is 20 ticks and the room clock's gate burns on every active tick (the
    // refund lands mid-run, on the break tick), so the readable law is
    // left3 - 20 (the run's burns) + CLOCK_REFUND.
    const gs3 = makeGame()
    gs3.room = 3
    runEv(gs3, () => ({}), 200)
    const score3 = gs3.score
    const left3 = gs3.clock.left
    runEv(gs3, (g, i) => (i < 3 ? { a: true } : {}), 20)
    ok('a time candle pays score and time', gs3.clock.broken === 1 && gs3.score === score3 + CLOCK_CANDLE_SCORE &&
        gs3.clock.left === Math.min(left3 + CLOCK_REFUND - 20, CLOCK_TICKS),
        `broken ${gs3.clock.broken}, score ${gs3.score}, left ${gs3.clock.left}`)

    // steel breaks them too — a dagger spent on a candle is a dagger gone
    gs3.hearts = 1
    const broken3 = gs3.clock.broken
    runEv(gs3, (g, i) => (i === 0 ? { down: true, a: true } : { down: true }), 40)
    ok('a dagger breaks the candles too', gs3.clock.broken === broken3 + 1 && gs3.daggers.length === 0,
        `broken ${gs3.clock.broken}, daggers ${gs3.daggers.length}`)

    // the fifth candle clears the room — and the clock PAYS OUT. The last
    // run is measured from its own start: the torch clock burns at the TOP of
    // every tick (before the whip hits), the refund lands mid-run on the
    // break tick, so the readable law is tBefore - 20 (the whole run's burns)
    // + CLOCK_CLEAR_TIME. The torch budget is set low so the refund reads
    // under the cap.
    const alive3 = gs3.clock.candles.filter((c) => c.alive)
    let sBefore = 0, tBefore = 0
    for (let ci = 0; ci < alive3.length; ci++) {
        const tc = alive3[ci]
        if (ci === alive3.length - 1) {
            sBefore = gs3.score
            tBefore = TIME_LIMIT - 3600
            gs3.timeLeft = tBefore
        }
        gs3.player.x = tc.x - 6; gs3.player.y = GROUND_Y; gs3.player.state = 'idle'; gs3.player.onGround = true; gs3.player.facing = 1
        runEv(gs3, (g, i) => (i < 3 ? { a: true } : {}), 20)
    }
    ok('the fifth candle clears the room', gs3.clock.done && gs3.clock.broken === 5, `broken ${gs3.clock.broken}`)
    ok('the clear pays score and torch-clock back', gs3.score === sBefore + CLOCK_CANDLE_SCORE + CLOCK_CLEAR_SCORE &&
        gs3.timeLeft === Math.min(tBefore + CLOCK_CLEAR_TIME - 20, TIME_LIMIT),
        `score ${gs3.score}, time ${gs3.timeLeft}`)

    // sealed once cleared — the door refuses
    const gs4 = makeGame()
    gs4.room = 1
    gs4.clockBlock.alive = false
    gs4.clock.done = true
    gs4.player.x = 92; gs4.player.y = GALLERY.y; gs4.player.onGround = true; gs4.player.state = 'idle'
    runEv(gs4, () => ({ left: true }), 10)
    ok('sealed once cleared — the door refuses', gs4.room === 1 && gs4.trans === null, `room ${gs4.room}`)

    // 12d. expiry — the room seals and spits you back, no payout
    const gs5 = makeGame()
    gs5.room = 3
    gs5.clock.left = 1
    const score5 = gs5.score
    const evs5 = []
    runEv(gs5, () => ({}), 3, evs5)
    ok('the clock dying seals the room', gs5.clock.done && evs5.some((e) => e.t === 'clockexpire') &&
        gs5.trans !== null && gs5.trans.to === 1 && gs5.trans.from === 3, `trans ${gs5.trans && gs5.trans.to}`)
    ok('no payout for a lost race', gs5.score === score5, `score ${gs5.score}`)
    runEv(gs5, () => ({}), DESCENT_TICKS + 2, evs5)
    ok('the keeper is spat back to the gallery', gs5.room === 1 && Math.abs(gs5.player.x - ROOM1_GALLERY_X) < 0.01 && gs5.player.y === GALLERY.y,
        `room ${gs5.room}, x ${gs5.player.x}, y ${gs5.player.y}`)

    // 12e. the room holds no foe — and no steel reaches the throne across the wall
    const gs6 = makeGame()
    gs6.room = 3
    const bx = gs6.boss.x, bst = gs6.boss.state, bt = gs6.boss.teleportT, kx = gs6.knight.x
    runEv(gs6, () => ({}), 60)
    ok('the room holds no foe', gs6.boss.x === bx && gs6.boss.state === bst && gs6.boss.teleportT === bt && gs6.knight.x === kx,
        `boss ${gs6.boss.x}/${gs6.boss.state}, knight ${gs6.knight.x}`)
    const gs7 = makeGame()
    gs7.room = 3
    const bhp = gs7.boss.hp
    runEv(gs7, (g, i) => (i < 3 ? { a: true } : {}), 20)
    ok('no steel reaches the throne from the room', gs7.boss.hp === bhp, `boss hp ${gs7.boss.hp}`)

    // 12f. death in the room — respawn in it, clock refilled, candles stay broken.
    // The executioner is a manual fall now: the clock's own execution ends the
    // run (#8782), so it can no longer stand in for a death that respawns.
    const gs8 = makeGame()
    gs8.room = 3
    gs8.clock.candles[0].alive = false
    gs8.clock.broken = 1
    gs8.player.state = 'dead'; gs8.player.deadT = 0
    gs8.player.vy = -3.2; gs8.player.inv = 9999
    runEv(gs8, () => ({}), 100)
    ok('death in the room refills the clock, keeps the broken candles',
        gs8.room === 3 && Math.abs(gs8.player.x - ROOM3_SPAWN_X) < 0.01 && gs8.clock.left === CLOCK_TICKS &&
        !gs8.clock.candles[0].alive && gs8.clock.broken === 1,
        `room ${gs8.room}, left ${gs8.clock.left}, broken ${gs8.clock.broken}, x ${gs8.player.x}`)

    // 12g. the way back — a door, not a one-way
    const gs9 = makeGame()
    gs9.room = 3
    gs9.player.x = CLOCK_EXIT_X - 4
    runEv(gs9, () => ({ right: true }), 6)
    ok('the room has a way back', gs9.trans !== null && gs9.trans.to === 1 && gs9.trans.from === 3,
        `trans ${gs9.trans && gs9.trans.to}`)
    runEv(gs9, () => ({}), DESCENT_TICKS + 2)
    ok('the way back lands on the gallery', gs9.room === 1 && Math.abs(gs9.player.x - ROOM1_GALLERY_X) < 0.01 && gs9.player.y === GALLERY.y,
        `room ${gs9.room}, x ${gs9.player.x}, y ${gs9.player.y}`)

    // 12h. the hash sees the room — determinism covers the new state
    const ha = makeGame()
    const hb = makeGame()
    hb.clock.candles[0].alive = false
    ok('the state hash sees the room', stateHash(ha) !== stateHash(hb), `${stateHash(ha)} vs ${stateHash(hb)}`)
}

// ---------------------------------------------------------------- 13. the orb — sub-weapon variety, stage 1 (#7904)
{
    // The gap's own words: sub-weapon variety — the orb is stage 1. The clock
    // room's clear payout arms the quiver (five blessed volleys), and ↓+A with
    // a blessing banked spends one heart AND one charge to loose three flat
    // daggers at three heights. Literal numbers throughout: the check must see
    // the law change, not ride the sim's constants.
    const evs = []
    const runEv = (g, inputFn, ticks, evList = evs) => {
        for (let i = 0; i < ticks && !g.end; i++) {
            step(g, inputFn(g, i))
            for (const e of g.events) evList.push(e)
            g.events.length = 0
        }
        return evList
    }

    // 13a. the payout — clearing the clock room arms the quiver, and says so
    const gs = makeGame()
    gs.room = 3
    for (const tc of gs.clock.candles) {
        gs.player.x = tc.x - 6; gs.player.y = GROUND_Y; gs.player.state = 'idle'
        gs.player.onGround = true; gs.player.facing = 1
        runEv(gs, (g, i) => (i < 3 ? { a: true } : {}), 20)
    }
    ok('the clock room arms the quiver', gs.orb === 5 && gs.clock.done, `orb ${gs.orb}, done ${gs.clock.done}`)
    ok('the blessing is announced as its own event', evs.some((e) => e.t === 'orb'), '')

    // 13b. the volley — one heart, one charge, three daggers, flat and parallel
    const g2 = makeGame()
    g2.room = 1
    g2.hearts = 3
    g2.orb = 5
    g2.player.x = 60
    const evs2 = []
    step(g2, { down: true, a: true })
    for (const e of g2.events) evs2.push(e)
    ok('a blessed throw spends one heart and one charge',
        g2.hearts === 2 && g2.orb === 4 && g2.stats.thrown === 1,
        `hearts ${g2.hearts}, orb ${g2.orb}, thrown ${g2.stats.thrown}`)
    ok('the volley is three daggers, flat and parallel',
        g2.daggers.length === 3 && g2.daggers.every((d) => d.vx === 3.4),
        `daggers ${g2.daggers.length}, vx ${g2.daggers.map((d) => d.vx).join(',')}`)
    ok('the volley spreads by four pixels at three heights',
        g2.daggers[0].y === 178 && g2.daggers[1].y === 182 && g2.daggers[2].y === 186 &&
        g2.daggers.every((d) => Math.abs(d.x - 73.4) < 0.001),
        g2.daggers.map((d) => `${d.x},${d.y}`).join(' '))
    ok('the volley announces itself as a triple',
        evs2.some((e) => e.t === 'dagger' && e.triple === true), '')

    // 13c. the unblessed quiver is unchanged — one dagger, no triple
    const g3 = makeGame()
    g3.room = 1
    g3.hearts = 2
    const evs3 = []
    step(g3, { down: true, a: true })
    for (const e of g3.events) evs3.push(e)
    ok('an unblessed throw is one dagger and no triple',
        g3.daggers.length === 1 && g3.orb === 0 && !evs3.some((e) => e.t === 'dagger' && e.triple),
        `daggers ${g3.daggers.length}, orb ${g3.orb}`)

    // 13d. the volley lands as one — no per-tick guard: the bonewright (3 hp)
    // falls to a single blessed throw. The hurt stagger (14 ticks) holds him
    // still while all three daggers spend themselves on him.
    const g4 = makeGame()
    g4.room = 0
    g4.hearts = 3
    g4.orb = 5
    g4.player.x = 100; g4.player.facing = 1
    g4.skeleton.x = 140; g4.skeleton.cooldown = 9999
    step(g4, { down: true, a: true })
    for (let i = 0; i < 20 && g4.daggers.length; i++) step(g4, {})
    ok('the volley lands as one — the bonewright falls to a single throw',
        g4.skeleton.hp === 0 && g4.skeleton.state === 'dead' && g4.daggers.length === 0,
        `skel hp ${g4.skeleton.hp}, state ${g4.skeleton.state}, daggers ${g4.daggers.length}`)

    // 13e. the blessing survives CONTINUE — the same law as the banked glass
    {
        const g = makeGame()
        g.orb = 5
        g.phase = 'lost'; g.end = { reason: 'slain' }
        const cont = continueRun(g)
        ok('continue keeps the blessed quiver', cont === true && g.orb === 5, `continued ${cont}, orb ${g.orb}`)
    }

    // 13f. a lost race arms no quiver — expiry seals without the payout
    const g5 = makeGame()
    g5.room = 3
    g5.clock.left = 1
    const evs5 = []
    runEv(g5, () => ({}), 3, evs5)
    ok('a lost race arms no quiver', g5.orb === 0 && !evs5.some((e) => e.t === 'orb'), `orb ${g5.orb}`)

    // 13g. the hash sees the orb — determinism covers the new state
    const ha = makeGame()
    const hb = makeGame()
    hb.orb = 5
    ok('the state hash sees the orb', stateHash(ha) !== stateHash(hb), `${stateHash(ha)} vs ${stateHash(hb)}`)
}

// ---------------------------------------------------------------- 14. the cross — sub-weapon variety, stage 2 (#7904)
{
    // The Iron Knight's fall arms the boomerang: his death drops a blessed
    // cross that waits in his hall (room-locked, scoreless), and standing on
    // it banks three charges. ↑+A with hearts AND a banked cross is the HURL:
    // one heart and one charge become one cross that arcs out decelerating,
    // turns, and comes home to the THROW POINT — keeper-independent, one
    // strike per leg, scenery broken without spending, never slowed by the
    // glass, and only one in flight at a time. Literal numbers throughout.
    const runEv = (g, inputFn, ticks, evList = []) => {
        for (let i = 0; i < ticks && !g.end; i++) {
            step(g, inputFn(g, i))
            for (const e of g.events) evList.push(e)
            g.events.length = 0
        }
        return evList
    }

    // 14a. the payout — the knight's fall arms the boomerang
    const gs = makeGame()
    gs.room = 1
    gs.hearts = 3
    gs.player.x = 100; gs.player.facing = 1
    gs.knight.x = 130; gs.knight.hp = 1; gs.knight.cooldown = 9999
    for (let i = 0; i < 40; i++) step(gs, { a: true })   // the full charge
    step(gs, { a: false })
    for (let i = 0; i < 30; i++) step(gs, {})            // the drop falls and lands
    ok('the knight\'s fall drops the blessed cross',
        gs.knight.hp === 0 && gs.score === 750 && !!gs.crossdrop &&
        gs.crossdrop.landed && gs.crossdrop.room === 1 &&
        gs.crossdrop.y === 203 && gs.crossdrop.restY === 203 &&
        Math.abs(gs.crossdrop.x - 119.95) < 0.01,
        `x ${gs.crossdrop && gs.crossdrop.x.toFixed(2)}, y ${gs.crossdrop && gs.crossdrop.y}`)

    // the drop waits in its own hall — room 0 standing on it banks nothing
    {
        const g = makeGame()
        g.room = 0
        g.crossdrop = { x: 120, y: 203, vy: 0, landed: true, restY: 203, room: 1 }
        g.player.x = 120; g.player.y = GROUND_Y; g.player.onGround = true
        runEv(g, () => ({}), 60)
        ok('the cross waits in its own hall', !!g.crossdrop && g.cross === 0, `cross ${g.cross}`)
    }

    // standing on it banks the charges — silently, no score (the steel is the prize)
    {
        const evs = []
        const scoreBefore = gs.score
        for (let i = 0; i < 180 && gs.crossdrop; i++) {
            step(gs, { right: gs.player.x < gs.crossdrop.x - 2 })
            for (const e of gs.events) evs.push(e.t)
            gs.events.length = 0
        }
        ok('standing on the cross banks the charges, silently',
            gs.cross === 3 && gs.crossdrop === null && evs.includes('crossget') &&
            gs.score === scoreBefore,
            `cross ${gs.cross}, score delta ${gs.score - scoreBefore}`)
    }

    // 14b. the hurl — one heart, one charge, one cross leaving the hand
    const g2 = makeGame()
    g2.room = 0
    g2.hearts = 3
    g2.cross = 3
    g2.player.x = 60; g2.player.facing = 1
    g2.skeleton.cooldown = 9999
    const evs2 = []
    step(g2, { up: true, a: true })
    for (const e of g2.events) evs2.push(e.t)
    ok('the hurl spends one heart and one charge',
        g2.hearts === 2 && g2.cross === 2 && g2.stats.crosses === 1 && g2.player.state === 'throw',
        `hearts ${g2.hearts}, cross ${g2.cross}, state ${g2.player.state}`)
    ok('the cross leaves the hand at the throw line, already decelerating',
        g2.crosses.length === 1 &&
        g2.crosses[0].x === 73.3 && g2.crosses[0].y === 182 &&
        g2.crosses[0].vx === 3.3 && g2.crosses[0].dir === 1 &&
        g2.crosses[0].x0 === 70 && g2.crosses[0].t === 1,
        JSON.stringify(g2.crosses[0]))
    ok('the hurl announces itself', evs2.includes('cross'), '')

    // 14c. the fall-through — an empty hand still charges, ↓+A is untouched
    {
        const g = makeGame()
        g.room = 0; g.hearts = 3; g.cross = 0
        step(g, { up: true, a: true })
        ok('↑+A with an empty hand is still the charge',
            g.player.state === 'charge' && g.hearts === 3 && g.crosses.length === 0,
            `state ${g.player.state}`)
        const h = makeGame()
        h.room = 0; h.hearts = 2; h.cross = 3
        step(h, { down: true, a: true })
        ok('↓+A still hurls the dagger — the banked cross is not spent',
            h.daggers.length === 1 && h.hearts === 1 && h.cross === 3,
            `daggers ${h.daggers.length}, cross ${h.cross}`)
    }

    // 14d. the return law — out, turn, home: 66 ticks, to the THROW POINT
    {
        const g = makeGame()
        g.room = 3; g.hearts = 3; g.cross = 3
        g.player.x = 60; g.player.facing = 1
        step(g, { up: true, a: true })
        let maxX = g.crosses[0].x
        let last = null
        for (let i = 0; i < 65; i++) {
            step(g, {})
            if (g.crosses.length) {
                last = { x: g.crosses[0].x, vx: g.crosses[0].vx }
                maxX = Math.max(maxX, last.x)
            }
        }
        ok('65 ticks out, the cross is still flying', g.crosses.length === 1, `in flight ${g.crosses.length === 1}`)
        step(g, {})
        ok('on the 66th tick it is home and gone', g.crosses.length === 0, `crosses ${g.crosses.length}`)
        ok('the flight arcs out to ≈126 and turns before home',
            Math.abs(maxX - 126.1) < 0.01 && Math.abs(last.x - 73.3) < 0.001 &&
            last.vx < 0 && Math.abs(last.vx + 3.2) < 1e-9,
            `maxX ${maxX.toFixed(2)}, last x ${last.x.toFixed(2)}, vx ${last.vx.toFixed(2)}`)
    }

    // 14e. one strike per leg — the frozen skeleton takes exactly two
    {
        const g = makeGame()
        g.room = 0; g.hearts = 3; g.cross = 3
        g.player.x = 60; g.player.facing = 1
        g.skeleton.x = 110; g.skeleton.cooldown = 9999
        let hurts = 0
        step(g, { up: true, a: true })
        for (let i = 0; i < 70 && g.crosses.length; i++) {
            step(g, {})
            for (const e of g.events) if (e.t === 'hurt') hurts++
            g.events.length = 0
            g.skeleton.x = 110   // the knockback would walk him off the flight line
        }
        ok('one strike per leg — the skeleton takes exactly two over the flight',
            hurts === 2 && g.skeleton.hp === 1, `hurts ${hurts}, hp ${g.skeleton.hp}`)
    }

    // 14f. scenery breaks WITHOUT spending — the cross passes through
    {
        const g = makeGame()
        g.room = 3; g.hearts = 3; g.cross = 3
        g.player.x = 60; g.player.facing = 1
        step(g, { up: true, a: true })
        for (let i = 0; i < 70 && g.crosses.length; i++) step(g, {})
        ok('the cross breaks the time candles it flies through',
            g.clock.candles.map((c) => c.alive).join(',') === 'true,false,false,true,true' &&
            g.score === 300,
            `alive ${g.clock.candles.map((c) => c.alive)}, score ${g.score}`)
        ok('breaking scenery never spends the cross — it still comes home',
            g.cross === 2 && g.crosses.length === 0, `cross ${g.cross}`)
    }

    // 14g. the glass never slows it — the dagger's own law
    {
        const g = makeGame()
        g.room = 3; g.hearts = 3; g.cross = 3
        g.player.x = 60; g.player.facing = 1
        g.slowT = 100
        step(g, { up: true, a: true })
        let ticks = 1
        while (g.crosses.length && ticks < 500) { step(g, {}); ticks++ }
        ok('the glass never slows the cross — the flight is the same 66 ticks',
            ticks === 67, `${ticks} steps`)
    }

    // 14h. the banked cross survives CONTINUE — the drop on the floor does not
    {
        const g = makeGame()
        g.room = 1; g.cross = 2
        g.crossdrop = { x: 120, y: 203, vy: 0, landed: true, restY: 203, room: 1 }
        g.crosses.push({ x: 100, y: 182, vx: 3, dir: 1, x0: 70, t: 5, hitOut: false, hitBack: false })
        g.phase = 'lost'; g.end = { reason: 'slain' }
        const cont = continueRun(g)
        ok('continue keeps the banked cross and clears the floor',
            cont === true && g.cross === 2 && g.crossdrop === null && g.crosses.length === 0,
            `continued ${cont}, cross ${g.cross}`)
    }

    // 14i. one cross in flight at a time — the gate holds the second hurl
    {
        const g = makeGame()
        g.room = 3; g.hearts = 3; g.cross = 3
        g.player.x = 60; g.player.facing = 1
        step(g, { up: true, a: true })            // the hurl
        for (let i = 0; i < 16; i++) step(g, {})  // the throw lock (14) + release
        step(g, { up: true, a: true })            // ↑+A again — one is still out there
        ok('a second ↑+A while one flies charges instead — nothing is spent',
            g.player.state === 'charge' && g.crosses.length === 1 &&
            g.hearts === 2 && g.cross === 2,
            `state ${g.player.state}, crosses ${g.crosses.length}`)
        for (let i = 0; i < 55; i++) step(g, {})  // the flight ends (66) + margin
        step(g, {})
        step(g, { up: true, a: true })            // home at last — hurl again
        ok('once home, the next ↑+A hurls again',
            g.crosses.length === 1 && g.hearts === 1 && g.cross === 1 && g.stats.crosses === 2,
            `crosses ${g.crosses.length}, hearts ${g.hearts}, cross ${g.cross}`)
    }

    // 14j. the hash sees the cross — determinism covers the new state
    {
        const ha = makeGame()
        const hb = makeGame()
        hb.cross = 3
        ok('the state hash sees the banked cross', stateHash(ha) !== stateHash(hb), `${stateHash(ha)} vs ${stateHash(hb)}`)
        const hc = makeGame()
        hc.crosses.push({ x: 100, y: 182, vx: 3, dir: 1, x0: 70, t: 5, hitOut: false, hitBack: false })
        ok('the state hash sees the cross in flight', stateHash(ha) !== stateHash(hc), `${stateHash(ha)} vs ${stateHash(hc)}`)
    }
}

// ---------------------------------------------------------------- 15. the stopwatch — stage 3 of #7904
{
    // The cracked sconce on the east Vigil gallery hides the watch: any lash
    // breaks it, the watch drops onto the gallery it fell from, and three
    // charges bank on the walk-over. One heart and one charge buy 300 ticks —
    // five world-seconds — of frozen world: the living hold, axes hang, both
    // clocks stop burning. The keeper's own body never holds, the Sovereign
    // never holds, and the curse bolts keep flying.

    // 15a. the sconce waits on the east gallery
    {
        const g = makeGame()
        ok('the sconce waits on the Vigil gallery, east of the gilded block',
            !!g.stopNiche && g.stopNiche.alive &&
            g.stopNiche.x === 224 && g.stopNiche.y === 134 && g.stopNiche.room === 1,
            g.stopNiche ? `${g.stopNiche.x},${g.stopNiche.y} room ${g.stopNiche.room}` : 'no sconce in the sim')
    }

    // 15b. the whip breaks it; the watch drops onto the gallery and banks 3
    {
        const g = makeGame()
        g.room = 1
        g.knight.x = 60; g.knight.cooldown = 9999    // keep the Iron Knight quiet
        const scoreBefore = g.score
        g.player.x = 212; g.player.y = 160; g.player.facing = 1; g.player.onGround = true
        step(g, { a: true })           // the edge tick opens the charge
        step(g, { a: false })          // release fires the tap slash
        let sawBreak = false
        for (let i = 0; i < 60 && (g.stopNiche.alive || (g.stopdrop && !g.stopdrop.landed)); i++) {
            step(g, {})
            for (const e of g.events) if (e.t === 'stopniche') sawBreak = true
            g.events.length = 0
        }
        ok('the whip breaks the sconce', !g.stopNiche.alive && sawBreak,
            `alive ${g.stopNiche.alive}, event ${sawBreak}`)
        ok('the watch falls onto the gallery it broke from and rests there',
            !!g.stopdrop && g.stopdrop.x === 224 && g.stopdrop.y === 155 &&
            g.stopdrop.landed && g.stopdrop.room === 1,
            g.stopdrop ? `x ${g.stopdrop.x}, y ${g.stopdrop.y}, landed ${g.stopdrop.landed}` : 'no drop')
        ok('the watch waits — the keeper stands 12 px off, out of the pickup window',
            g.stop === 0, `stop ${g.stop}`)
        let sawGet = false
        for (let i = 0; i < 30 && g.stopdrop; i++) {
            step(g, { right: true })
            for (const e of g.events) if (e.t === 'stopget') sawGet = true
            g.events.length = 0
        }
        ok('the walk-over banks three charges — and pays no score',
            g.stop === 3 && g.stopdrop === null && sawGet && g.score === scoreBefore,
            `stop ${g.stop}, score ${g.score}, event ${sawGet}`)
    }

    // 15c. ↑+B with a watch in hand: one heart and one charge freeze the world
    {
        const g = makeGame()
        g.stop = 1; g.hearts = 3
        const t0 = g.timeLeft
        step(g, { up: true, b: true })
        ok('the raise costs a heart and a charge, and the world freezes for 300',
            g.hearts === 2 && g.stop === 0 && g.stopT === 300 && g.stats.stops === 1 &&
            g.player.state === 'throw' && g.player.vx === 0,
            `hearts ${g.hearts}, stop ${g.stop}, stopT ${g.stopT}, state ${g.player.state}`)
        ok('the raise announces itself', g.events.some((e) => e.t === 'stopfire'), '')
        // the torch clock: burned on the raise tick (the freeze starts after
        // the clock section), frozen through the hold, burned again on the
        // tick the freeze ends
        let sawEnd = false
        for (let i = 0; i < 299; i++) {
            step(g, {})
            for (const e of g.events) if (e.t === 'stopend') sawEnd = true
            g.events.length = 0
        }
        ok('299 ticks in, the hold still runs and the clock is frozen',
            g.stopT === 1 && g.timeLeft === t0 - 1 && !sawEnd,
            `stopT ${g.stopT}, timeLeft ${g.timeLeft} (was ${t0})`)
        step(g, {})
        for (const e of g.events) if (e.t === 'stopend') sawEnd = true
        g.events.length = 0
        ok('on the 300th tick the world snaps back — stopend, and the clock burns again',
            g.stopT === 0 && sawEnd && g.timeLeft === t0 - 2,
            `stopT ${g.stopT}, timeLeft ${g.timeLeft}`)
        for (let i = 0; i < 10; i++) step(g, {})
        ok('normal time resumes', g.timeLeft === t0 - 12, `timeLeft ${g.timeLeft}`)
    }

    // 15d. the gates — an empty hand never raises, no hearts never raises,
    // and one freeze at a time
    {
        const g = makeGame()
        g.glass = 1; g.hearts = 3                      // no watch: ↑+B is the flip
        step(g, { up: true, b: true })
        ok('↑+B with no watch flips the glass instead — nothing freezes',
            g.glass === 0 && g.slowT > 0 && g.stopT === 0 && g.stats.stops === 0,
            `glass ${g.glass}, slowT ${g.slowT}`)
        const h = makeGame()                           // empty hand, empty utility: the jump
        step(h, { up: true, b: true })
        ok('↑+B with an empty hand is the jump', h.player.state === 'air' && !h.player.onGround,
            `state ${h.player.state}`)
        const k = makeGame()                           // a watch, but no hearts
        k.stop = 1; k.hearts = 0
        step(k, { up: true, b: true })
        ok('no hearts, no raise — the watch stays in hand',
            k.stop === 1 && k.stopT === 0 && k.stats.stops === 0,
            `stop ${k.stop}`)
        const m = makeGame()                           // one freeze at a time
        m.stop = 2; m.hearts = 3; m.glass = 1
        step(m, { up: true, b: true })                 // the raise
        for (let i = 0; i < 14; i++) step(m, {})       // the throw lock lifts
        step(m, { up: true, b: true })                 // ↑+B again inside the freeze
        ok('the second ↑+B inside a freeze falls through — the glass flips, the freeze is not renewed',
            m.stop === 1 && m.glass === 0 && m.slowT > 0 && m.stats.stops === 1 && m.stopT > 250,
            `stop ${m.stop}, glass ${m.glass}, stopT ${m.stopT}`)
    }

    // 15e. what the freeze holds — and what it never holds
    {
        const g = makeGame()
        g.player.x = 60
        g.skeleton.x = 140; g.skeleton.state = 'walk'; g.skeleton.stateT = 0; g.skeleton.cooldown = 9999
        g.stop = 1; g.hearts = 3
        step(g, { up: true, b: true })                 // the raise
        const sx = g.skeleton.x, st = g.skeleton.stateT
        g.axes.push({ x: 100, y: 180, vx: 2, vy: 1, spin: 0 })
        for (let i = 0; i < 30; i++) step(g, {})
        ok('the living hold — the bonewright does not move or act',
            g.skeleton.x === sx && g.skeleton.stateT === st,
            `x ${g.skeleton.x} (was ${sx}), stateT ${g.skeleton.stateT} (was ${st})`)
        const ax = g.axes[0]
        ok('axes hang in the frozen air — no flight, no bite',
            g.axes.length === 1 && ax.x === 100 && ax.y === 180,
            g.axes.length ? `x ${ax.x}, y ${ax.y}` : 'the axe is gone')
        g.stopT = 0                                    // the freeze lifts (harness hand)
        step(g, {})
        ok('the moment the freeze ends, the axe flies again',
            g.axes.length === 1 && g.axes[0].x === 102,
            g.axes.length ? `x ${g.axes[0].x}` : 'gone')
    }
    {
        // a crumble already begun keeps falling — the dead do not rise
        const g = makeGame()
        g.player.x = 60
        g.skeleton.hp = 0; g.skeleton.state = 'dead'; g.skeleton.deadT = 5
        g.stop = 1; g.hearts = 3
        step(g, { up: true, b: true })                 // the raise tick steps the crumble once
        for (let i = 0; i < 60; i++) step(g, {})
        ok('the dead do not rise — a crumble already begun keeps falling inside the freeze',
            g.skeleton.deadT === 66, `deadT ${g.skeleton.deadT}`)
    }
    {
        // the throne keeps its law: the Sovereign never holds, and the bolts
        // already in the air keep flying
        const g = makeGame()
        g.room = 2
        g.player.x = 60; g.player.inv = 9999           // the Sovereign may act; it may not bite
        g.stop = 1; g.hearts = 3
        const b = g.boss
        const snap = { x: b.x, state: b.state, stateT: b.stateT, tp: b.teleportT }
        const bo = { x: 100, y: 150, vx: 3 }
        g.bolts.push(bo)
        step(g, { up: true, b: true })                 // the raise — the bolt flies this tick too
        for (let i = 0; i < 30; i++) step(g, {})
        ok('the Sovereign never holds — the throne keeps its law inside the freeze',
            b.x !== snap.x || b.state !== snap.state || b.stateT !== snap.stateT || b.teleportT !== snap.tp,
            `x ${b.x} (${snap.x}), state ${b.state} (${snap.state}), stateT ${b.stateT} (${snap.stateT}), tp ${b.teleportT} (${snap.tp})`)
        ok('the curse bolts keep flying — 31 ticks × 3 px, freeze or no freeze',
            g.bolts.includes(bo) && bo.x === 193,
            `bolt x ${bo.x}`)
    }
    {
        // both clocks stop burning: the torch and the clock room's own
        const g = makeGame()
        g.room = 3
        g.player.x = 120
        g.stop = 1; g.hearts = 3
        const t0 = g.timeLeft, c0 = g.clock.left
        step(g, { up: true, b: true })                 // the raise
        for (let i = 0; i < 30; i++) step(g, {})
        ok('both clocks stop burning inside the freeze — the torch and the room',
            g.timeLeft === t0 - 1 && g.clock.left === c0,
            `timeLeft ${g.timeLeft} (${t0}), clock ${g.clock.left} (${c0})`)
        g.stopT = 0                                    // the freeze lifts
        for (let i = 0; i < 5; i++) step(g, {})
        ok('the moment it lifts, both clocks burn again',
            g.clock.left === c0 - 5 && g.timeLeft === t0 - 6,
            `clock ${g.clock.left} (${c0}), timeLeft ${g.timeLeft} (${t0})`)
    }

    // 15f. the keeper never holds — his own freeze is his to move within
    {
        const g = makeGame()
        g.player.x = 60; g.player.facing = 1
        g.skeleton.x = 200; g.skeleton.cooldown = 9999
        g.stop = 1; g.hearts = 3
        const x0 = g.player.x
        step(g, { up: true, b: true })                 // the raise
        for (let i = 0; i < 14; i++) step(g, {})       // the throw lock lifts
        step(g, { right: true })
        ok('the keeper walks inside his own freeze', g.player.x > x0,
            `x ${g.player.x} (was ${x0})`)
        step(g, { a: true })
        step(g, { a: false })
        ok('and whips — the slash fires inside the frozen world',
            g.stats.t1 === 1 && g.player.state === 'whip' && g.stopT > 250,
            `t1 ${g.stats.t1}, stopT ${g.stopT}, state ${g.player.state}`)
        for (let i = 0; i < 20; i++) step(g, {})       // the whip ends
        step(g, { down: true, a: true })               // the dagger: steel in hand flies on schedule
        ok('the dagger leaves the hand inside the freeze', g.daggers.length === 1 && g.hearts === 1,
            `daggers ${g.daggers.length}, hearts ${g.hearts}`)
        const dx0 = g.daggers[0].x
        for (let i = 0; i < 10; i++) step(g, {})
        ok('and keeps its flat flight while the world is held',
            g.daggers.length === 1 && g.daggers[0].x > dx0 + 30 && g.stopT > 200,
            `x ${g.daggers.length ? g.daggers[0].x.toFixed(1) : 'gone'} (was ${dx0.toFixed(1)}), stopT ${g.stopT}`)
    }

    // 15g. the freeze counts down through death — and does not survive CONTINUE
    {
        const g = makeGame()
        g.stopT = 300
        g.player.state = 'dead'; g.player.deadT = 0; g.player.vy = 0
        for (let i = 0; i < 10; i++) step(g, {})
        ok('death does not pause the freeze — the watch keeps counting down',
            g.stopT === 290, `stopT ${g.stopT}`)
    }
    {
        const g = makeGame()
        g.stop = 2
        g.stopdrop = { x: 224, y: 155, vy: 0, landed: true, restY: 155, room: 1 }
        g.stopT = 123
        g.phase = 'lost'; g.end = { reason: 'slain' }
        const cont = continueRun(g)
        ok('continue keeps the banked watch and clears the floor and the freeze',
            cont === true && g.stop === 2 && g.stopdrop === null && g.stopT === 0,
            `continued ${cont}, stop ${g.stop}`)
    }

    // 15h. the hash sees the watch — determinism covers the new state
    {
        const ha = makeGame()
        const hb = makeGame(); hb.stop = 1
        ok('the state hash sees the banked watch', stateHash(ha) !== stateHash(hb), `${stateHash(ha)} vs ${stateHash(hb)}`)
        const hc = makeGame(); hc.stopT = 300
        ok('the state hash sees the running freeze', stateHash(ha) !== stateHash(hc), `${stateHash(ha)} vs ${stateHash(hc)}`)
        const hd = makeGame()
        hd.stopdrop = { x: 224, y: 155, vy: 0, landed: true, restY: 155, room: 1 }
        ok('the state hash sees the dropped watch', stateHash(ha) !== stateHash(hd), `${stateHash(ha)} vs ${stateHash(hd)}`)
        const he = makeGame(); he.stopNiche.alive = false
        ok('the state hash sees the broken sconce', stateHash(ha) !== stateHash(he), `${stateHash(ha)} vs ${stateHash(he)}`)
        // and a freeze replayed twice lands on the same hash — the raised
        // watch fires once, the frozen world evolves identically
        const ra = makeGame(), rb = makeGame()
        ra.stop = 1; rb.stop = 1
        ra.hearts = 3; rb.hearts = 3
        const fire = (gs, i) => (i === 30 ? { up: true, b: true } : {})
        run(ra, fire, 120)
        run(rb, fire, 120)
        ok('the frozen replay is deterministic — same input, same hash, one raise',
            stateHash(ra) === stateHash(rb) && ra.stats.stops === 1 && ra.stopT === 211,
            `hash ${stateHash(ra)}, stops ${ra.stats.stops}, stopT ${ra.stopT}`)
    }
}

// ---------------------------------------------------------------- 16. the squat's lash — the crouch-whip (#8070)
// The old crouch-whip stood up to swing: press ↓+A at 0 hearts and the keeper
// rose out of the crouch into the standing charge. Now ↓+A at 0 hearts on the
// floor charges FROM the squat — the keeper never stands — and the release
// sweeps LOW: the lash band drops from head height to the floor, so it takes
// ground foes and misses the candle, the niches and the crown. The standing
// whip stays the answer to high targets. Same tiers, same reach, same damage.
{
    // a standing charge is never low — the flag means "charged from the squat"
    const a = makeGame()
    step(a, { a: true })
    ok('a standing charge is not the low sweep',
        a.player.state === 'charge' && a.player.low === false,
        `state ${a.player.state}, low ${a.player.low}`)

    // airborne ↓+A is the plain charge — there is no floor to sweep
    const air = makeGame()
    air.player.y = 150; air.player.vy = 1; air.player.onGround = false; air.player.state = 'air'
    step(air, { down: true, a: true })
    ok('an airborne ↓+A charges plain — no floor, no low sweep',
        air.player.state === 'charge' && air.player.low === false,
        `state ${air.player.state}, low ${air.player.low}`)

    // the low sweep takes a grounded foe: 1 damage, one hurt event, and the
    // stance survives the lash — ↓ still held is the crouch again
    const s = makeGame()
    s.player.x = 120                       // facing 1 (default)
    s.skeleton.x = 155
    s.skeleton.cooldown = 9999             // no axe while the sweep is audited
    step(s, { down: true, a: true })
    ok('↓+A at 0 hearts on the floor charges from the squat',
        s.player.state === 'charge' && s.player.low === true,
        `state ${s.player.state}, low ${s.player.low}`)
    for (let i = 0; i < 20; i++) step(s, { down: true, a: true })   // charge 20 → tier 1, reach 38
    s.events.length = 0
    step(s, { down: true })               // release → the low sweep
    ok('the squat\'s lash fires low', s.player.state === 'whip' && s.player.whipLow === true,
        `state ${s.player.state}, whipLow ${s.player.whipLow}`)
    let sawHurt = false
    for (let i = 0; i < 15 && s.player.state === 'whip'; i++) {
        step(s, { down: true })
        for (const e of s.events) if (e.t === 'hurt') sawHurt = true
        s.events.length = 0
    }
    ok('the low sweep takes the grounded bonewright — exactly 1 damage',
        s.skeleton.hp === 2 && sawHurt,
        `skel hp ${s.skeleton.hp}, hurt event ${sawHurt}`)
    ok('the stance survives the lash — ↓ held ends the sweep in the crouch',
        s.player.state === 'crouch' && s.player.whipLow === false,
        `state ${s.player.state}, whipLow ${s.player.whipLow}`)

    // ...and letting go of ↓ stands the keeper like any whip end
    const r = makeGame()
    r.player.x = 120
    step(r, { down: true, a: true })
    for (let i = 0; i < 20; i++) step(r, { down: true, a: true })
    step(r, {})                           // release with ↓ gone
    for (let i = 0; i < 15; i++) step(r, {})
    ok('a low sweep released without ↓ ends standing, not crouched',
        r.player.state === 'idle' && r.player.whipLow === false,
        `state ${r.player.state}`)

    // the low sweep MISSES the head-height candle — and the standing whip at
    // the same spot breaks it: the counterproof that the band really moved
    const c = makeGame()
    c.player.x = 110; c.player.facing = -1
    c.skeleton.cooldown = 9999            // parked; the candle is the subject
    step(c, { down: true, a: true })
    for (let i = 0; i < 20; i++) step(c, { down: true, a: true })
    step(c, { down: true })               // low sweep, tier 1: band [192, 208]
    for (let i = 0; i < 15; i++) step(c, { down: true })
    ok('the low sweep misses the head-height candle',
        c.candle.alive === true && c.heart == null,
        `candle alive ${c.candle.alive}, heart ${c.heart}`)
    step(c, {})                           // stand
    step(c, { a: true })                  // standing charge — low must be false
    const cLow = c.player.low
    for (let i = 0; i < 20; i++) step(c, { a: true })
    step(c, {})                           // release → the standing whip: band [176, 208]
    for (let i = 0; i < 15; i++) step(c, {})
    ok('the standing whip at the same spot breaks the candle — the band is the difference',
        cLow === false && c.candle.alive === false && c.heart != null,
        `standing low ${cLow}, candle alive ${c.candle.alive}, heart ${c.heart != null}`)

    // the Sovereign's crown stays out of the low sweep's reach — the body
    // still rings, so the sweep is not a free pass under the throne
    const b = makeGame()
    b.room = 2
    b.player.x = 132                      // facing 1 (default); boss posed at 176 —
                                          // tier-1 reach [136,174] just touches the body [168,184]
    // pin the king's own clock every tick: the audit sees one posed Sovereign,
    // never a walking, volleying or folding one
    const pin = () => {
        b.boss.state = 'stalk'; b.boss.stateT = 0; b.boss.x = 176
        b.boss.teleportT = 9999; b.boss.dashCd = 9999; b.boss.volleyCd = 9999
    }
    pin()
    step(b, { down: true, a: true })
    for (let i = 0; i < 20; i++) { pin(); step(b, { down: true, a: true }) }
    pin()
    step(b, { down: true })               // low sweep toward the Sovereign
    let sawClang = false
    for (let i = 0; i < 15 && b.player.state === 'whip'; i++) {
        pin()
        step(b, { down: true })
        for (const e of b.events) if (e.t === 'clang') sawClang = true
        b.events.length = 0
    }
    ok('the low sweep rings the robed body but cannot reach the crown',
        sawClang && b.boss.hp === 3 && b.boss.state === 'stalk',
        `clang ${sawClang}, boss hp ${b.boss.hp}, state ${b.boss.state}`)
}

// ---------------------------------------------------------------- 17. the banner queue (#7887 item 5)
// The old popup stack garbled a burst: descent + block crack + room arrive
// fired inside a second and the stacked lines overlapped — the age drift
// compressed the 11px spacing toward ~3.5px near expiry while scale-2 glyphs
// are ~10px tall. Now one banner reads on the line at a time and the rest
// wait in a capped queue. Literal frame counts (the check may not import
// banners.js's own constants): a lone banner reads 70 frames; with banners
// waiting the one on the line reads 44 and the last of the burst reads 70.
{
    const bs = makeBanners()
    pushBanner(bs, 'THE VIGIL HALL', '#f8d800')
    let lone = 0
    for (let i = 0; i < 90; i++) if (tickBanners(bs)) lone++
    ok('a lone banner reads exactly 70 frames, then the line is silent', lone === 70, `${lone} frames`)

    const bs2 = makeBanners()
    pushBanner(bs2, 'THE DESCENT', '#f8d800')
    pushBanner(bs2, 'THE CLOCK ROOM', '#f8d800')
    const order = []
    for (let i = 0; i < 200; i++) {
        const cur = tickBanners(bs2)
        if (cur) order.push(cur.msg)
    }
    ok('a burst reads sequentially — never two lines at once',
        order.length === 114
            && order.slice(0, 44).every((m) => m === 'THE DESCENT')
            && order.slice(44).every((m) => m === 'THE CLOCK ROOM'),
        `${order.length} banner-frames: DESCENT 44 then CLOCK ROOM 70`)

    const bs3 = makeBanners()
    for (let i = 1; i <= 8; i++) pushBanner(bs3, `B${i}`, '#f8d800')
    ok('the waiting stack caps at 5 and the oldest falls out first',
        bs3.queue.length === 5 && bs3.queue[0].msg === 'B4' && bs3.queue[4].msg === 'B8',
        `queue: ${bs3.queue.map((q) => q.msg).join(',')}`)

    const bs4 = makeBanners()
    pushBanner(bs4, 'X', '#f8d800')
    pushBanner(bs4, 'Y', '#f8d800')
    tickBanners(bs4)
    clearBanners(bs4)
    ok('clear empties the line and the queue — a fresh run shows no old banner',
        tickBanners(bs4) === null && bs4.queue.length === 0 && bs4.active === null)
}

// ---------------------------------------------------------------- 18. the bone corridor — the deeper keep (#8135)
{
    // The gap's own words: "the classic's corridor of optional rooms (the
    // bone-pillar maze, the clock room) ... are still ahead." The corridor is
    // the graph's next stair, in the clock room's shape: a room off the graph
    // no plan enters, so the ledgers never move (pinned in sections 3/3b).
    // Its laws, one test each: the door (an intact pillar is a plain wall;
    // any lash OR the steel breaks it — no score for scenery), the descent
    // (hold left at the broken door, land by the corridor's west wall), the
    // pillars (+150 each to whip and steel alike, and they stay broken — a
    // room is a place, not a once), the cache (the fourth's absence pays
    // +1000 and four hearts, once), the bonewright (he walks and throws in
    // here, +500 on the lash, and his reset is his own — a kill stands), the
    // return (hold right at the far end, land at the Gate Hall's WEST door —
    // the one you came through, not the east edge), the cross's law (the
    // pillars are architecture: the cross passes through them unbroken while
    // still striking the foe), and the plan's exclusion (no plan enters — the
    // unit law behind the ledger pins). Constants position the audit; every
    // expectation is a LITERAL number.
    const evs = []
    const runEv = (g, inputFn, ticks, evList = evs) => {
        for (let i = 0; i < ticks && !g.end; i++) {
            step(g, inputFn(g, i))
            for (const e of g.events) evList.push(e)
            g.events.length = 0
        }
        return evList
    }

    // 18a. the door — an intact pillar is a plain wall
    const gs = makeGame()
    gs.player.x = 20; gs.player.y = GROUND_Y; gs.player.onGround = true; gs.player.state = 'idle'
    runEv(gs, () => ({ left: true }), 30)
    ok('an intact bone door is a plain wall',
        gs.room === 0 && gs.trans === null && gs.boneDoor.alive,
        `room ${gs.room}, door ${gs.boneDoor.alive}, x ${gs.player.x.toFixed(1)}`)

    // any lash breaks the door pillar — and no score for scenery
    gs.player.x = 16; gs.player.y = GROUND_Y; gs.player.onGround = true
    gs.player.state = 'idle'; gs.player.facing = 1
    const scoreDoor = gs.score
    runEv(gs, (g, i) => (i < 3 ? { a: true } : {}), 20)
    ok('any lash breaks the bone door', !gs.boneDoor.alive && evs.some((e) => e.t === 'bonebreak'),
        `door ${gs.boneDoor.alive}`)
    ok("no score for scenery — the door is the corridor's mouth", gs.score === scoreDoor,
        `score ${gs.score}`)

    // the broken door opens the Gate Hall's west end — and the corridor takes
    // you in by its west wall
    runEv(gs, () => ({ left: true }), 4)
    ok('the broken door opens the west end',
        gs.trans !== null && gs.trans.to === 4 && gs.trans.from === 0,
        `trans ${gs.trans && gs.trans.to}`)
    runEv(gs, () => ({}), DESCENT_TICKS + 2)
    ok('the corridor takes you in by its west wall',
        gs.room === 4 && gs.trans === null && Math.abs(gs.player.x - 30) < 0.01 && gs.player.y === GROUND_Y,
        `room ${gs.room}, x ${gs.player.x.toFixed(2)}`)

    // steel breaks the door too — a dagger spent on the pillar is a dagger gone
    {
        const g = makeGame()
        g.hearts = 1
        g.player.x = 16; g.player.y = GROUND_Y; g.player.onGround = true
        g.player.state = 'idle'; g.player.facing = 1
        const evsD = []
        runEv(g, (gi, i) => (i === 0 ? { down: true, a: true } : { down: true }), 30, evsD)
        ok('steel breaks the bone door too',
            !g.boneDoor.alive && g.daggers.length === 0 && evsD.some((e) => e.t === 'bonebreak' && e.x === 22),
            `door ${g.boneDoor.alive}, daggers ${g.daggers.length}`)
    }

    // 18b. the pillars — the whip's pay, each on its own (the guard pinned
    // out of the measure: a dead bonewright walks no beat)
    const gs2 = makeGame()
    gs2.room = 4
    gs2.boneDoor.alive = false          // the way in was through the broken door
    gs2.corridorFoe.state = 'dead'; gs2.corridorFoe.hp = 0
    for (let i = 0; i < 3; i++) {
        gs2.player.x = CORRIDOR_PILLAR_XS[i] - 6; gs2.player.y = GROUND_Y
        gs2.player.onGround = true; gs2.player.state = 'idle'; gs2.player.facing = 1
        const s = gs2.score
        runEv(gs2, (g, ti) => (ti < 3 ? { a: true } : {}), 20)
        ok(`pillar ${i + 1} pays +150 to the whip`,
            gs2.corridor.pillars[i] === false && gs2.score === s + 150 && !gs2.corridor.paid,
            `score ${gs2.score}, paid ${gs2.corridor.paid}`)
    }

    // 18c. the cache — the fourth's absence pays the keep's ammo, once
    gs2.player.x = CORRIDOR_PILLAR_XS[3] - 6; gs2.player.y = GROUND_Y
    gs2.player.onGround = true; gs2.player.state = 'idle'; gs2.player.facing = 1
    const evsPay = []
    runEv(gs2, (g, ti) => (ti < 3 ? { a: true } : {}), 20, evsPay)
    ok('the cache pays +1000 and four hearts — once',
        gs2.corridor.pillars.every((alive) => !alive) && gs2.corridor.paid &&
        gs2.score === 1600 && gs2.hearts === 4 &&
        evsPay.filter((e) => e.t === 'corridorpay').length === 1,
        `pillars [${gs2.corridor.pillars}], score ${gs2.score}, hearts ${gs2.hearts}`)

    // steel breaks the pillars too — a dagger spent on a pillar is a dagger gone
    {
        const g = makeGame()
        g.room = 4
        g.corridorFoe.state = 'dead'; g.corridorFoe.hp = 0
        g.hearts = 1
        g.player.x = 88; g.player.y = GROUND_Y; g.player.onGround = true
        g.player.state = 'idle'; g.player.facing = 1
        const s = g.score
        const evsG = []
        runEv(g, (gi, i) => (i === 0 ? { down: true, a: true } : { down: true }), 30, evsG)
        ok('steel breaks a pillar too',
            g.corridor.pillars[1] === false && g.daggers.length === 0 && g.score === s + 150 &&
            evsG.some((e) => e.t === 'bonebreak' && e.x === 110),
            `pillars [${g.corridor.pillars}], score ${g.score}, daggers ${g.daggers.length}`)
    }

    // 18d. the bonewright — the corridor's own guard
    {
        // he walks his beat and throws in here — the room steps him like any hall
        const g = makeGame()
        g.room = 4
        g.player.x = 30; g.player.y = GROUND_Y; g.player.onGround = true; g.player.state = 'idle'
        const evsB = []
        runEv(g, () => ({}), 75, evsB)
        ok("the corridor's bonewright walks his beat and throws",
            evsB.some((e) => e.t === 'throw') && g.axes.length >= 1,
            `throws ${evsB.filter((e) => e.t === 'throw').length}, bones ${g.axes.length}`)
    }
    {
        // the lash kills him — the same toll as any hall (the foe pinned hurt
        // and quiet: the slash lands inside the hurt window, before he walks;
        // pillar 3 pre-broken so the slash's band is the foe's alone — a
        // broken pillar pays nothing again, the room is a place, not a once)
        const g = makeGame()
        g.room = 4
        g.corridor.pillars[2] = false
        g.corridorFoe.hp = 1; g.corridorFoe.state = 'hurt'; g.corridorFoe.stateT = 0
        g.corridorFoe.cooldown = 9999
        g.player.x = 115; g.player.y = GROUND_Y; g.player.onGround = true
        g.player.state = 'idle'; g.player.facing = 1
        const s = g.score, k = g.stats.kills
        const evsK = []
        runEv(g, (gi, i) => (i < 3 ? { a: true } : {}), 20, evsK)
        ok("the lash kills the corridor's bonewright — +500",
            g.corridorFoe.state === 'dead' && g.score === s + 500 && g.stats.kills === k + 1 &&
            evsK.some((e) => e.t === 'skeldead'),
            `state ${g.corridorFoe.state}, score ${g.score}`)
    }
    {
        // his death law — the corridor resets its own bonewright; the pillars
        // stay broken. The executioner is a manual fall now: the clock's own
        // execution ends the run (#8782), so it can no longer stand in for a
        // death that respawns by the corridor's west wall.
        const g = makeGame()
        g.room = 4
        g.corridorFoe.x = 200; g.corridorFoe.hp = 2; g.corridorFoe.cooldown = 9999
        g.corridor.pillars[0] = false
        g.player.state = 'dead'; g.player.deadT = 0
        g.player.vy = -3.2; g.player.inv = 9999
        runEv(g, () => ({}), 113)
        ok('the corridor resets its own bonewright on death',
            g.room === 4 && g.lives === 2 && g.corridorFoe.hp === 3 &&
            g.corridorFoe.state === 'walk' && g.corridorFoe.cooldown <= 40 &&
            g.corridorFoe.x > 115 && g.corridorFoe.x < 128 && g.corridor.pillars[0] === false,
            `lives ${g.lives}, foe ${g.corridorFoe.x.toFixed(1)}/${g.corridorFoe.hp}/${g.corridorFoe.state}, pillar ${g.corridor.pillars[0]}`)
    }
    {
        // ...and a kill stands — the dead bonewright does not rise
        const g = makeGame()
        g.room = 4
        g.corridorFoe.state = 'dead'; g.corridorFoe.hp = 0; g.corridorFoe.x = 200
        g.player.state = 'dead'; g.player.deadT = 0
        g.player.vy = -3.2; g.player.inv = 9999
        runEv(g, () => ({}), 113)
        ok('a kill stands — the dead bonewright does not rise',
            g.room === 4 && g.lives === 2 && g.corridorFoe.state === 'dead' &&
            g.corridorFoe.hp === 0 && g.corridorFoe.x === 200,
            `lives ${g.lives}, foe ${g.corridorFoe.state} at ${g.corridorFoe.x}`)
    }

    // 18e. the return — hold right at the far end, land at the WEST door
    gs2.player.x = 226; gs2.player.y = GROUND_Y; gs2.player.onGround = true
    gs2.player.state = 'idle'; gs2.player.facing = 1
    runEv(gs2, () => ({ right: true }), 4)
    ok('hold right at the far end opens the way back',
        gs2.trans !== null && gs2.trans.to === 0 && gs2.trans.from === 4,
        `trans ${gs2.trans && gs2.trans.to}`)
    runEv(gs2, () => ({}), DESCENT_TICKS + 2)
    ok("the return lands at the Gate Hall's WEST door — the one you came through",
        gs2.room === 0 && Math.abs(gs2.player.x - 28) < 0.01 && gs2.player.y === GROUND_Y,
        `room ${gs2.room}, x ${gs2.player.x.toFixed(2)}`)

    // the door stays open, the pillars stay broken — a room is a place, not a once
    const scoreRe = gs2.score
    runEv(gs2, () => ({ left: true }), 8)
    ok('the corridor takes you back in through the open door',
        gs2.trans !== null && gs2.trans.to === 4 && gs2.trans.from === 0,
        `trans ${gs2.trans && gs2.trans.to}`)
    const evsRe = []
    runEv(gs2, () => ({}), DESCENT_TICKS + 2, evsRe)
    ok('re-entry pays nothing — the cache was once',
        gs2.room === 4 && Math.abs(gs2.player.x - 30) < 0.01 && gs2.score === scoreRe &&
        gs2.corridor.pillars.every((alive) => !alive) && !evsRe.some((e) => e.t === 'corridorpay'),
        `room ${gs2.room}, score ${gs2.score}`)

    // 18f. the plan's exclusion — no plan moves a hand in the corridor, not
    // the proof's, not the demo's: the output stands empty (the unit law
    // behind the ledger pins)
    {
        const g = makeGame()
        g.room = 4
        ok("no plan moves a hand in the corridor — the proof's", Object.keys(plan(g)).length === 0,
            `plan keys ${Object.keys(plan(g)).join(',') || 'none'}`)
        ok("no plan moves a hand in the corridor — the demo's", Object.keys(plan(g, 1)).length === 0,
            `plan keys ${Object.keys(plan(g, 1)).join(',') || 'none'}`)
    }

    // 18g. the cross — the pillars are architecture, not scenery
    {
        const g = makeGame()
        g.room = 4
        g.hearts = 1; g.cross = 1
        g.corridorFoe.hp = 1; g.corridorFoe.cooldown = 9999
        g.player.x = 96; g.player.y = GROUND_Y; g.player.onGround = true
        g.player.state = 'idle'; g.player.facing = 1
        const s = g.score
        const evsC = []
        runEv(g, (gi, i) => (i === 0 ? { up: true, a: true } : {}), 150, evsC)
        ok('the cross passes the pillars unbroken — architecture, not scenery',
            g.corridor.pillars.every((alive) => alive) && !evsC.some((e) => e.t === 'bonebreak'),
            `pillars [${g.corridor.pillars}]`)
        ok('and still strikes the bonewright — one heart, one charge, one toll',
            g.corridorFoe.state === 'dead' && g.score === s + 500 &&
            g.crosses.length === 0 && g.stats.crosses === 1,
            `foe ${g.corridorFoe.state}, score ${g.score}, crosses ${g.stats.crosses}`)
    }
}

// ---------------------------------------------------------------- 19. the axe — the knight's sub-weapon, stage 4 of #8127
{
    // The Iron Knight's fall arms two prizes: the blessed cross and his own
    // steel — the axe drops nine px west of the cross, same floor law, same
    // hall promise, and standing on it banks three charges silently. ↓+B with
    // a banked axe (hearts left, none in flight) is the HURL: one heart and
    // one charge become one axe that arcs like any thrown axe — walls kill it
    // silently, the ground takes it with a stick, scenery and foes answer it
    // under the dagger's own law, the glass never slows it, the watch never
    // holds it, and only one flies at a time. Literal numbers throughout,
    // measured against the same sim the tab runs.

    // 19a. the payout — the knight's fall arms the axe beside the cross
    {
        const gs = makeGame()
        gs.room = 1
        gs.hearts = 3
        gs.player.x = 100; gs.player.facing = 1
        gs.knight.x = 130; gs.knight.hp = 1; gs.knight.cooldown = 9999
        for (let i = 0; i < 40; i++) step(gs, { a: true })   // the full charge
        step(gs, { a: false })                               // the kill
        gs.player.x = 70          // out of the pickup window before the drop lands
        for (let i = 0; i < 30; i++) { step(gs, {}); gs.events.length = 0 }
        ok('the knight\'s fall drops the axe beside the cross — nine px west, never stacked',
            gs.knight.hp === 0 && gs.score === 750 && !!gs.axedrop &&
            gs.axedrop.landed && gs.axedrop.room === 1 &&
            gs.axedrop.y === 203 && gs.axedrop.restY === 203 &&
            Math.abs(gs.axedrop.x - 110.95) < 0.01 &&
            !!gs.crossdrop && Math.abs(gs.crossdrop.x - 119.95) < 0.01,
            `axe x ${gs.axedrop && gs.axedrop.x.toFixed(2)}, cross x ${gs.crossdrop && gs.crossdrop.x.toFixed(2)}`)

        // the drop waits in its own hall — room 0 standing on it banks nothing
        {
            const g = makeGame()
            g.room = 0
            g.axedrop = { x: 120, y: 203, vy: 0, landed: true, restY: 203, room: 1 }
            g.player.x = 120; g.player.y = GROUND_Y; g.player.onGround = true
            for (let i = 0; i < 60; i++) { step(g, {}); g.events.length = 0 }
            ok('the axe waits in its own hall', !!g.axedrop && g.axe === 0, `axe ${g.axe}`)
        }

        // walking over it banks the charges — silently, no score (the steel is the prize)
        {
            const evs = []
            const scoreBefore = gs.score
            for (let i = 0; i < 180 && gs.axedrop; i++) {
                step(gs, { right: gs.player.x < gs.axedrop.x - 2 })
                for (const e of gs.events) evs.push(e.t)
                gs.events.length = 0
            }
            ok('walking over the axe banks the charges, silently',
                gs.axe === 3 && gs.axedrop === null && evs.includes('axeget') &&
                gs.score === scoreBefore,
                `axe ${gs.axe}, score delta ${gs.score - scoreBefore}`)
        }
    }

    // 19b. the hurl — one heart, one charge, one axe leaving the hand
    {
        const g = makeGame()
        g.room = 0
        g.hearts = 3
        g.axe = 3
        g.player.x = 60; g.player.facing = 1
        g.skeleton.cooldown = 9999
        step(g, { down: true, b: true })
        ok('↓+B hurls the banked axe — one heart, one charge, one arc from the hand',
            g.hearts === 2 && g.axe === 2 && g.stats.axes === 1 &&
            g.player.state === 'throw' &&
            g.events.map((e) => e.t).join(',') === 'axe' &&
            g.paxes.length === 1 &&
            Math.abs(g.paxes[0].x - 70.2) < 0.01 && Math.abs(g.paxes[0].y - 178.8) < 0.01 &&
            g.paxes[0].vx === 2.2 && Math.abs(g.paxes[0].vy + 3.05) < 1e-9 &&
            g.paxes[0].spin === 0.25,
            `paxes ${JSON.stringify(g.paxes[0])}`)
    }

    // 19c. the ground takes it — the stick, and the axe is gone
    {
        const g = makeGame()
        g.room = 0
        g.hearts = 3
        g.axe = 3
        g.player.x = 60; g.player.facing = 1
        g.skeleton.hp = 0; g.skeleton.state = 'dead'; g.skeleton.deadT = 0
        g.candle.alive = false   // the sconce at (86,176) sits in the lane — dark it for a clean flight
        step(g, { down: true, b: true })   // the throw tick
        let stickStep = -1
        const evs = []
        for (let i = 1; g.paxes.length && i < 200; i++) {
            step(g, {})
            for (const e of g.events) { evs.push(e.t); if (e.t === 'axegone' && stickStep < 0) stickStep = i }
            g.events.length = 0
        }
        ok('the ground takes the axe — it sticks at step 50 and is gone',
            stickStep === 50 && g.paxes.length === 0 &&
            [...new Set(evs)].join(',') === 'axe,axegone',
            `stick step ${stickStep}, evs [${[...new Set(evs)]}]`)
    }

    // 19d. the walls kill it — silently, no event, the mirrored arc
    {
        const g = makeGame()
        g.room = 0
        g.hearts = 3
        g.axe = 3
        g.player.x = 60; g.player.facing = -1
        g.skeleton.cooldown = 9999
        step(g, { down: true, b: true })
        const spawn = { ...g.paxes[0] }
        g.events.length = 0
        let killStep = -1
        const evs = []
        for (let i = 1; g.paxes.length && i < 200; i++) {
            step(g, {})
            for (const e of g.events) evs.push(e.t)
            if (g.paxes.length === 0 && killStep < 0) killStep = i   // the wall kill is silent — checked outside the events loop
            g.events.length = 0
        }
        ok('the west wall kills the axe at step 19 — silently, the spawn mirrored',
            Math.abs(spawn.x - 49.8) < 0.01 && Math.abs(spawn.y - 178.8) < 0.01 &&
            spawn.vx === -2.2 && Math.abs(spawn.vy + 3.05) < 1e-9 && spawn.spin === 0.25 &&
            killStep === 19 && evs.length === 0,
            `spawn ${JSON.stringify(spawn)}, kill step ${killStep}, evs [${evs}]`)
    }

    // 19e. the glass never slows it, the watch never holds it — the keeper's steel answers to no clock
    {
        const flight = (mut) => {
            const g = makeGame()
            g.room = 0; g.hearts = 3; g.axe = 3
            g.player.x = 60; g.player.facing = 1
            g.skeleton.hp = 0; g.skeleton.state = 'dead'; g.skeleton.deadT = 0
            g.candle.alive = false   // dark sconce — the flight law, unobstructed
            mut(g)
            step(g, { down: true, b: true })
            let n = 0
            while (g.paxes.length && n < 200) { step(g, {}); g.events.length = 0; n++ }
            return n  // steps after the throw tick
        }
        const baseline = flight(() => {})
        const glass = flight((g) => { g.slowT = 100 })
        const watch = flight((g) => { g.stopT = 100 })
        ok('the glass never slows the axe and the watch never holds it — the flight is the same 50 ticks',
            baseline === 50 && glass === 50 && watch === 50,
            `baseline ${baseline}, glass ${glass}, watch ${watch}`)
    }

    // 19f. the clock room: steel breaks the gilded candles too — the dagger's own promise
    {
        const g = makeGame()
        g.room = 3
        g.hearts = 3
        g.axe = 3
        g.player.x = 30; g.player.facing = 1
        const scoreBefore = g.score
        step(g, { down: true, b: true })
        const evs = g.events.map((e) => e.t)
        g.events.length = 0
        ok('the axe breaks the first gilded candle on the throw tick — +150, spent on the scenery',
            !g.clock.candles[0].alive && g.clock.broken === 1 &&
            g.score === scoreBefore + 150 && g.paxes.length === 0 &&
            g.axe === 2 && g.hearts === 2 &&
            evs.join(',') === 'axe,clockcandle' &&
            g.clock.candles.slice(1).every((c) => c.alive),
            `evs [${evs}], score delta ${g.score - scoreBefore}`)
    }

    // 19g. the skeleton pays the toll — one hit, one point, exactly one 'hurt'
    {
        const g = makeGame()
        g.room = 0
        g.hearts = 3
        g.axe = 3
        g.player.x = 60; g.player.facing = 1
        g.skeleton.x = 160; g.skeleton.cooldown = 9999
        g.candle.alive = false   // dark sconce — the toll, unobstructed
        step(g, { down: true, b: true })
        let hurts = 0, hurtStep = -1
        const evs = []
        for (let i = 1; g.paxes.length && i < 100; i++) {
            g.skeleton.x = 160   // the pin: the knockback would walk him off the line
            step(g, {})
            for (const e of g.events) { evs.push(e.t); if (e.t === 'hurt') { hurts++; if (hurtStep < 0) hurtStep = i } }
            g.events.length = 0
        }
        ok('the skeleton pays the toll — one hurt at step 42, one point, the axe spent',
            hurtStep === 42 && hurts === 1 && g.skeleton.hp === 2 &&
            g.paxes.length === 0 && g.axe === 2 &&
            evs.join(',') === 'axe,hurt',
            `hurt step ${hurtStep}, hp ${g.skeleton.hp}`)
    }

    // 19h. the throne — the robed body rings, the bare crown pays
    {
        // clang: the robed body rings, the axe is spent, no damage
        const g = makeGame()
        g.room = 2; g.hearts = 3; g.axe = 3
        g.player.x = 60; g.player.facing = 1
        const b = g.boss
        b.x = 165; b.y = GROUND_Y; b.state = 'recover'; b.stateT = 0; b.facing = -1; b.hp = 5
        step(g, { down: true, b: true })
        let clangStep = g.events.some((e) => e.t === 'clang') ? 1 : -1
        const evs = clangStep > 0 ? g.events.map((e) => e.t) : []
        g.events.length = 0
        for (let i = 2; clangStep < 0 && g.paxes.length && i < 100; i++) {
            b.x = 165; b.state = 'recover'; b.stateT = 0   // the pin
            step(g, {})
            for (const e of g.events) { evs.push(e.t); if (e.t === 'clang' && clangStep < 0) clangStep = i }
            g.events.length = 0
        }
        ok('the robed body rings — clang at step 43, no toll, the axe spent on the hood',
            clangStep === 43 && b.hp === 5 && g.paxes.length === 0 &&
            evs.join(',') === 'clang',
            `clang step ${clangStep}, boss hp ${b.hp}`)

        // crown: the bare crown pays when exposed
        const g2 = makeGame()
        g2.room = 2; g2.hearts = 3; g2.axe = 3
        g2.player.x = 60; g2.player.facing = 1
        const b2 = g2.boss
        b2.x = 156; b2.y = GROUND_Y; b2.state = 'windup2'; b2.stateT = 0; b2.facing = -1; b2.hp = 5
        step(g2, { down: true, b: true })
        let hitStep = g2.events.some((e) => e.t === 'hurt') ? 1 : -1
        const evs2 = hitStep > 0 ? g2.events.map((e) => e.t) : []
        g2.events.length = 0
        for (let i = 2; hitStep < 0 && g2.paxes.length && i < 100; i++) {
            b2.x = 156; b2.state = 'windup2'; b2.stateT = 0
            step(g2, {})
            for (const e of g2.events) { evs2.push(e.t); if (e.t === 'hurt' && hitStep < 0) hitStep = i }
            g2.events.length = 0
        }
        ok('the bare crown pays — one point off the king at step 39, no clang',
            hitStep === 39 && b2.hp === 4 && g2.paxes.length === 0 &&
            evs2.join(',') === 'hurt',
            `hit step ${hitStep}, boss hp ${b2.hp}`)
    }

    // 19i. one axe in flight at a time — the gate holds the second ↓+B
    {
        // one in flight: ↓+B falls through to the jump (no glass in hand)
        const g = makeGame()
        g.room = 0; g.hearts = 3; g.axe = 3; g.glass = 0
        g.player.x = 60; g.player.facing = 1
        g.skeleton.cooldown = 9999
        g.candle.alive = false   // dark sconce — the first axe must survive to the second press
        step(g, { down: true, b: true })            // the hurl
        for (let i = 0; i < 16; i++) { step(g, { down: true }); g.events.length = 0 }  // release + the throw lock
        step(g, { down: true, b: true })            // ↓+B again
        ok('a second ↓+B while one flies falls through to the jump — nothing spent',
            g.hearts === 2 && g.axe === 2 && g.paxes.length === 1 &&
            g.player.state === 'air' && g.events.map((e) => e.t).join(',') === 'jump',
            `state ${g.player.state}, paxes ${g.paxes.length}`)

        // one in flight, a glass in hand: the flip, not the hurl
        const g2 = makeGame()
        g2.room = 0; g2.hearts = 3; g2.axe = 3; g2.glass = 1
        g2.player.x = 60; g2.player.facing = 1
        g2.skeleton.cooldown = 9999
        g2.candle.alive = false   // dark sconce — the first axe must survive to the second press
        step(g2, { down: true, b: true })
        for (let i = 0; i < 16; i++) { step(g2, { down: true }); g2.events.length = 0 }
        step(g2, { down: true, b: true })
        ok('with a glass in hand the second ↓+B flips the glass — the axe stays banked',
            g2.hearts === 2 && g2.axe === 2 && g2.glass === 0 && g2.slowT > 0 &&
            g2.stats.flips === 1 && g2.paxes.length === 1 &&
            g2.events.map((e) => e.t).join(',') === 'glass',
            `glass ${g2.glass}, paxes ${g2.paxes.length}`)

        // empty hand: ↓+B is the flip — the axe branch never fires
        const g3 = makeGame()
        g3.room = 0; g3.hearts = 3; g3.axe = 0; g3.glass = 1
        g3.player.x = 60
        step(g3, { down: true, b: true })
        ok('at zero banked axe ↓+B is still the flip — the axe branch never fires',
            g3.hearts === 3 && g3.axe === 0 && g3.glass === 0 && g3.slowT > 0 &&
            g3.stats.flips === 1 && g3.paxes.length === 0 &&
            g3.events.map((e) => e.t).join(',') === 'glass',
            `glass ${g3.glass}, hearts ${g3.hearts}`)

        // ↑+B wins the hand: the watch raises, the axe stays banked
        const g4 = makeGame()
        g4.room = 0; g4.hearts = 3; g4.axe = 3; g4.stop = 1
        g4.player.x = 60
        step(g4, { up: true, down: true, b: true })
        ok('↑ wins the hand — the watch raises, the banked axe is untouched',
            g4.stop === 0 && g4.stopT > 0 && g4.axe === 3 && g4.hearts === 2 &&
            g4.stats.stops === 1 && g4.paxes.length === 0 &&
            g4.events.map((e) => e.t).join(',') === 'stopfire',
            `stop ${g4.stop}, axe ${g4.axe}`)
    }

    // 19j. the banked axe survives CONTINUE — the drop on the floor does not
    {
        const g = makeGame()
        g.room = 1; g.axe = 2
        g.axedrop = { x: 120, y: 203, vy: 0, landed: true, restY: 203, room: 1 }
        g.paxes.push({ x: 100, y: 182, vx: 2.2, vy: -3, spin: 0 })
        g.phase = 'lost'; g.end = { reason: 'slain' }
        const cont = continueRun(g)
        ok('continue keeps the banked axe and clears the floor',
            cont === true && g.axe === 2 && g.axedrop === null && g.paxes.length === 0,
            `continued ${cont}, axe ${g.axe}`)

        const ha = makeGame()
        const hb = makeGame(); hb.axe = 3
        ok('the state hash sees the banked axe', stateHash(ha) !== stateHash(hb), `${stateHash(ha)} vs ${stateHash(hb)}`)
        const hc = makeGame(); hc.paxes.push({ x: 100, y: 182, vx: 2.2, vy: -3, spin: 0 })
        ok('the state hash sees the axe in flight', stateHash(ha) !== stateHash(hc), `${stateHash(ha)} vs ${stateHash(hc)}`)
    }
}

// ---------------------------------------------------------------- 20. the item economy — the keep pays its fallen (#8127)
{
    // Every foe that falls in the halls pays a coin; the corridor's bonewright
    // pays the ancestral bell IN PLACE of a coin; the Sovereign drops his ring
    // as the veil burns. Coins and bells are score; the ring is armour — worn,
    // the first wound of each pair costs no blood (eight hp, sixteen beats).
    // Drops obey the shared law: they fall where the source stood, wait in
    // their room, bank on the walk-over, and CONTINUE sweeps the floor — the
    // worn ring stays, like the morning star. Literal numbers throughout.

    // 20a. the skeleton's pay — a coin in the hall it fell in, +100 on the walk-over
    {
        const gs = makeGame()
        gs.room = 0
        gs.skeleton.hp = 1; gs.skeleton.cooldown = 9999   // pinned out of throwing
        gs.player.x = gs.skeleton.x - 20                  // inside the tap's 26, clear of contact
        gs.player.y = GROUND_Y; gs.player.onGround = true
        gs.player.state = 'idle'; gs.player.facing = 1
        for (let i = 0; i < 3; i++) step(gs, { a: true })  // the tap's slash
        step(gs, { a: false })                             // the kill
        for (let i = 0; i < 40 && gs.skeleton.hp > 0; i++) step(gs, {})
        ok('the skeleton\'s fall pays a coin where it stood — the dead do not move',
            gs.skeleton.hp === 0 && gs.coins.length === 1 &&
            Math.abs(gs.coins[0].x - gs.skeleton.x) < 0.01 && gs.coins[0].room === 0,
            `coin x ${gs.coins[0] && gs.coins[0].x.toFixed(2)}, foe x ${gs.skeleton.x.toFixed(2)}`)
        ok('the coin is the keep\'s gold, not scenery — the fall itself pays 500',
            gs.score === 500 && gs.stats.coins === 0, `score ${gs.score}`)
        for (let i = 0; i < 20; i++) { step(gs, {}); gs.events.length = 0 }
        ok('the coin lands on the floor law', gs.coins[0].landed && gs.coins[0].y === 203 && gs.coins[0].restY === 203,
            `landed ${gs.coins[0].landed}, y ${gs.coins[0].y}`)
        // walking over it banks the wage — score, never ammo
        gs.player.x = gs.coins[0].x
        const evs = []
        for (let i = 0; i < 5; i++) { step(gs, {}); for (const e of gs.events) evs.push(e.t); gs.events.length = 0 }
        ok('the walk-over banks the coin — +100, once',
            gs.score === 600 && gs.stats.coins === 1 && gs.coins.length === 0 && evs.includes('coin'),
            `score ${gs.score}, coins ×${gs.stats.coins}, evs [${evs}]`)
        // and it waits in its own hall — room 1 standing on it banks nothing
        {
            const g = makeGame()
            g.room = 1
            g.coins = [{ x: 120, y: 203, vy: 0, landed: true, restY: 203, room: 0 }]
            g.player.x = 120; g.player.y = GROUND_Y; g.player.onGround = true
            for (let i = 0; i < 30; i++) { step(g, {}); g.events.length = 0 }
            ok('the coin waits in its own hall', g.coins.length === 1 && g.score === 0, `score ${g.score}`)
        }
    }

    // 20b. the corridor's greater toll — the bell, in place of a coin, +1000
    {
        const gs = makeGame()
        gs.room = 4
        gs.corridorFoe.hp = 1; gs.corridorFoe.cooldown = 9999
        // east of the wright, facing west: the arc [122,148] holds the foe. The
        // pillar at 150 stands behind but its sweep edge grazes the arc, so it
        // is pre-broken — the bell is the wright's pay alone, no pillar wage.
        gs.corridor.pillars[2] = false
        gs.player.x = CORRIDOR_FOE_X + 20; gs.player.y = GROUND_Y; gs.player.onGround = true
        gs.player.state = 'idle'; gs.player.facing = -1
        for (let i = 0; i < 3; i++) step(gs, { a: true })
        step(gs, { a: false })
        for (let i = 0; i < 40 && gs.corridorFoe.hp > 0; i++) step(gs, {})
        ok('the bonewright pays a greater toll — the bell, never a coin',
            gs.corridorFoe.hp === 0 && !!gs.bell && gs.bell.room === 4 && gs.coins.length === 0 &&
            Math.abs(gs.bell.x - gs.corridorFoe.x) < 0.01,
            `bell ${!!gs.bell}, coins ${gs.coins.length}, score ${gs.score}`)
        ok('the wright\'s fall pays 500 — the bell is the toll on top', gs.score === 500, `score ${gs.score}`)
        for (let i = 0; i < 20; i++) { step(gs, {}); gs.events.length = 0 }
        ok('the bell lands like any drop', gs.bell.landed && gs.bell.y === 203, `y ${gs.bell.y}`)
        gs.player.x = gs.bell.x
        const evs = []
        for (let i = 0; i < 5; i++) { step(gs, {}); for (const e of gs.events) evs.push(e.t); gs.events.length = 0 }
        ok('the ancestral bell rings — +1000, the keeper hears it',
            gs.score === 1500 && gs.bell === null && evs.includes('bell'),
            `score ${gs.score}, evs [${evs}]`)
    }

    // 20c. the Sovereign's ring — dropped as the veil burns, worn for the run
    {
        const gs = makeGame()
        gs.room = 2
        gs.player.x = 40; gs.player.inv = 200            // the court is busy; the keeper stands clear
        let guard = 0
        while (gs.boss.state !== 'unveil' && guard++ < 50) hitBoss(gs)
        ok('the veil burns — the ring falls at the Sovereign\'s feet',
            gs.boss.state === 'unveil' && !!gs.ringdrop && gs.ringdrop.room === 2 &&
            Math.abs(gs.ringdrop.x - gs.boss.x) < 0.01 && gs.score === 0,
            `ringdrop ${!!gs.ringdrop}, score ${gs.score}`)
        for (let i = 0; i < 20; i++) { step(gs, {}); gs.events.length = 0 }
        ok('the ring lands on the floor law', gs.ringdrop.landed && gs.ringdrop.y === 203, `y ${gs.ringdrop.y}`)
        gs.player.x = gs.ringdrop.x
        const evs = []
        for (let i = 0; i < 5; i++) { step(gs, {}); for (const e of gs.events) evs.push(e.t); gs.events.length = 0 }
        ok('the walk-over wears the ring — no score, the ring IS the prize',
            gs.player.ring === true && gs.ringdrop === null && gs.score === 0 && evs.includes('ringget'),
            `ring ${gs.player.ring}, score ${gs.score}, evs [${evs}]`)
    }

    // 20d. the ring's law — the first wound of each pair costs no blood
    {
        const gs = makeGame()
        gs.room = 0
        gs.player.ring = true
        gs.skeleton.hp = 3; gs.skeleton.cooldown = 9999  // living, quiet — contact only
        gs.player.x = gs.skeleton.x + 6                  // inside the contact band (adx < 13)
        gs.player.y = GROUND_Y; gs.player.onGround = true
        gs.player.state = 'idle'
        const seq = []
        for (let i = 0; i < 300; i++) {
            step(gs, {})
            for (const e of gs.events) if (e.t === 'ringblock' || e.t === 'hit') seq.push(e.t)
            gs.events.length = 0
        }
        const hits = seq.filter((t) => t === 'hit').length
        const blocks = seq.filter((t) => t === 'ringblock').length
        let paired = seq.length > 0 && seq[0] === 'ringblock'
        for (let i = 1; i < seq.length; i++) if (seq[i] === 'hit' && seq[i - 1] !== 'ringblock') paired = false
        ok('the ring takes the blow — the hit lands, the blood does not, in pairs',
            paired && blocks >= 2 && hits >= 1 && gs.player.hp === 8 - hits,
            `seq [${seq.join(',')}] hp ${gs.player.hp}`)
    }

    // 20e. CONTINUE sweeps the economy — and the worn ring stays (the star's law)
    {
        const g = makeGame()
        g.room = 0
        g.coins = [{ x: 100, y: 203, vy: 0, landed: true, restY: 203, room: 0 }]
        g.bell = { x: 120, y: 203, vy: 0, landed: true, restY: 203, room: 4 }
        g.ringdrop = { x: 140, y: 203, vy: 0, landed: true, restY: 203, room: 2 }
        g.player.ring = true; g.player.wound = 1
        g.phase = 'lost'; g.end = { reason: 'slain' }
        const cont = continueRun(g)
        ok('continue sweeps the floor — coins, bell and ring gone; the worn ring and a clean count stay',
            cont === true && g.coins.length === 0 && g.bell === null && g.ringdrop === null &&
            g.player.ring === true && g.player.wound === 0,
            `continued ${cont}, ring ${g.player.ring}, wound ${g.player.wound}`)
    }

    // 20f. the hash sees the economy — determinism covers the new state
    {
        const ha = makeGame()
        const hb = makeGame(); hb.coins.push({ x: 50, y: 203, vy: 0, landed: true, restY: 203, room: 0 })
        ok('the state hash sees the coin', stateHash(ha) !== stateHash(hb), `${stateHash(ha)} vs ${stateHash(hb)}`)
        const hc = makeGame(); hc.player.ring = true
        ok('the state hash sees the worn ring', stateHash(ha) !== stateHash(hc), `${stateHash(ha)} vs ${stateHash(hc)}`)
        const hd = makeGame(); hd.player.wound = 1
        ok('the state hash sees the wound count', stateHash(ha) !== stateHash(hd), `${stateHash(ha)} vs ${stateHash(hd)}`)
        const he = makeGame(); he.bell = { x: 60, y: 203, vy: 0, landed: true, restY: 203, room: 4 }
        ok('the state hash sees the bell', stateHash(ha) !== stateHash(he), `${stateHash(ha)} vs ${stateHash(he)}`)
    }

    // 20g. a worn ring is never re-dropped — one ring per keeper
    {
        const gs = makeGame()
        gs.room = 2
        gs.player.ring = true
        let guard = 0
        while (gs.boss.state !== 'unveil' && guard++ < 50) hitBoss(gs)
        ok('the re-veiled king drops nothing for a keeper who already wears it',
            gs.boss.state === 'unveil' && gs.ringdrop === null, `ringdrop ${!!gs.ringdrop}`)
    }
}

// ---------------------------------------------------------------- 21. the area law (#8127 stage 7)
// One bed per space: ROOM_BEDS is pure data the shell reads on `arrive`; the
// beds live in the shared MUSIC table. Literals throughout — the check must
// see a moved bed, a swapped key or a flattened recipe, and the shell must
// still be reading the law.
{
    const rooms = Object.keys(ROOM_BEDS).map(Number).sort((a, b) => a - b)
    ok('ROOM_BEDS covers the six rooms', rooms.join() === '0,1,2,3,4,5', rooms.join())
    ok('the halls keep the underground loop',
        ROOM_BEDS[0] === 'underground' && ROOM_BEDS[1] === 'underground' && ROOM_BEDS[4] === 'underground')
    ok('the throne room has its own bed', ROOM_BEDS[2] === 'throne', ROOM_BEDS[2])
    ok('the clock room has its own bed', ROOM_BEDS[3] === 'clocktower', ROOM_BEDS[3])
    ok('the cathedral top has its own bed', ROOM_BEDS[5] === 'summit', ROOM_BEDS[5])
    ok('every bed resolves in MUSIC', Object.values(ROOM_BEDS).every((b) => !!MUSIC[b]))

    const bedOk = (name, bed, step, lead0, bass0) => {
        const P = MUSIC[bed]
        const midi = (n) => Number.isInteger(n) && (n === 0 || (n >= 21 && n <= 108))
        const shape = P && P.step === step && Array.isArray(P.lead) && Array.isArray(P.bass)
            && P.lead.length === 16 && P.bass.length === 16
            && P.lead.every(midi) && P.bass.every(midi)
        ok(`${name} shape`, !!shape, `step ${P && P.step}`)
        ok(`${name} motif`, P.lead[0] === lead0 && P.bass[0] === bass0, `lead[0] ${P.lead[0]}, bass[0] ${P.bass[0]}`)
    }
    bedOk('throne', 'throne', 0.22, 57, 33)
    ok('the throne bed carries the curse', MUSIC.throne.lead[4] === 51 && MUSIC.throne.bass[4] === 32,
        `E♭ at ${MUSIC.throne.lead[4]}, G♯ dip at ${MUSIC.throne.bass[4]}`)
    bedOk('clocktower', 'clocktower', 0.12, 64, 40)
    ok('the clock bed never resolves', MUSIC.clocktower.lead[8] === 62 && MUSIC.clocktower.bass[8] === 38,
        `D swing at ${MUSIC.clocktower.lead[8]}/${MUSIC.clocktower.bass[8]}`)
    bedOk('summit', 'summit', 0.26, 74, 38)
    ok('the summit bed is the sparsest — more rest than note',
        MUSIC.summit.lead.filter((m) => m !== 0).length * 2 < MUSIC.summit.lead.length,
        `${MUSIC.summit.lead.filter((m) => m !== 0).length} notes of 16`)
    ok('the summit bed walks i–VI–III–VII and never resolves',
        MUSIC.summit.bass.join() === '38,0,0,0,34,0,0,0,41,0,0,0,36,0,0,0'
        && MUSIC.summit.lead[14] === 77 && MUSIC.summit.bass[12] === 36,
        `lead ends ${MUSIC.summit.lead[14]}, bass walks to ${MUSIC.summit.bass[12]}`)
    ok('the throne bed is its own voice',
        MUSIC.throne.step !== MUSIC.underground.step && MUSIC.throne.lead.join() !== MUSIC.underground.lead.join())
    ok('the clock bed is its own voice',
        MUSIC.clocktower.step !== MUSIC.underground.step && MUSIC.clocktower.lead.join() !== MUSIC.underground.lead.join())
    ok('the summit bed is its own voice',
        MUSIC.summit.step !== MUSIC.throne.step && MUSIC.summit.step !== MUSIC.clocktower.step
        && MUSIC.summit.lead.join() !== MUSIC.underground.lead.join()
        && MUSIC.summit.lead.join() !== MUSIC.throne.lead.join()
        && MUSIC.summit.lead.join() !== MUSIC.clocktower.lead.join())

    const sting = SFX.thronesting
    ok('the throne sting exists', Array.isArray(sting) && sting.length === 4, sting && sting.length)
    ok('the sting is well-formed', sting.every((v) =>
        (v.k === 'tone' && v.f > 0 && v.d > 0 && v.v > 0)
        || (v.k === 'sweep' && v.f0 > 0 && v.f1 > 0 && v.d > 0 && v.v > 0)
        || (v.k === 'noise' && v.d > 0 && v.v > 0)))
    ok('the sting falls the tritone', sting[2].f1 === 155.56, `lands at ${sting[2].f1} Hz (E♭3)`)

    const shell = readFileSync('src/games/WhipAndCandle/index.jsx', 'utf8')
    ok('the shell reads the area law',
        shell.includes('ROOM_BEDS[e.room]') && shell.includes('ROOM_BEDS[gs.room]'))
    ok('the top announces itself on arrival', shell.includes('THE CATHEDRAL TOP'))
}

// ---------------------------------------------------------------- 22. the holy water — the knight's second prize, stage 8 of #8127
// The Iron Knight's fall arms a third prize: the flask drops eighteen px west
// of the cross, at the steel row's far end (flask −18, axe −9, cross 0, coin
// +9), same floor law, same hall promise. ↓+B with a banked flask (steel
// first, then flame) is the LOB: one heart and one charge become one flat,
// fast bottle — the ground takes it and the glass breaks into a pillar of
// blessed fire, one toll per foe per burn window, and the pillar waits in its
// own hall like every drop. Literal numbers throughout.
{
    // 22a. the payout — the knight's fall arms the flask beside the steel row
    {
        const gs = makeGame()
        gs.room = 1
        gs.hearts = 3
        gs.player.x = 100; gs.player.facing = 1
        gs.knight.x = 130; gs.knight.hp = 1; gs.knight.cooldown = 9999
        for (let i = 0; i < 40; i++) step(gs, { a: true })   // the full charge
        step(gs, { a: false })                               // the kill
        gs.player.x = 70          // out of the pickup window before the drop lands
        for (let i = 0; i < 30; i++) { step(gs, {}); gs.events.length = 0 }
        const kx = gs.knight.x
        ok('the knight\'s fall drops the flask at the steel row\'s far end — eighteen px west, never stacked',
            gs.knight.hp === 0 && gs.score === 750 && !!gs.hwdrop &&
            gs.hwdrop.landed && gs.hwdrop.room === 1 &&
            gs.hwdrop.y === 203 && gs.hwdrop.restY === 203 &&
            Math.abs(gs.hwdrop.x - (kx - 18)) < 0.01 &&
            !!gs.axedrop && Math.abs(gs.axedrop.x - (kx - 9)) < 0.01 &&
            !!gs.crossdrop && Math.abs(gs.crossdrop.x - kx) < 0.01 &&
            gs.coins.length === 1 && Math.abs(gs.coins[0].x - (kx + 9)) < 0.01,
            `row hwd ${gs.hwdrop && (gs.hwdrop.x - kx).toFixed(2)}, axed ${gs.axedrop && (gs.axedrop.x - kx).toFixed(2)}, ` +
            `crossd ${gs.crossdrop && (gs.crossdrop.x - kx).toFixed(2)}, coin ${gs.coins[0] && (gs.coins[0].x - kx).toFixed(2)}`)

        // the drop waits in its own hall — room 0 standing on it banks nothing
        {
            const g = makeGame()
            g.room = 0
            g.hwdrop = { x: 120, y: 203, vy: 0, landed: true, restY: 203, room: 1 }
            g.player.x = 120; g.player.y = GROUND_Y; g.player.onGround = true
            for (let i = 0; i < 30; i++) { step(g, {}); g.events.length = 0 }
            ok('the flask waits in its own hall', !!g.hwdrop && g.hw === 0, `hw ${g.hw}`)
        }

        // walking over it banks the charges — silently, no score (the water is the prize)
        {
            const evs = []
            const scoreBefore = gs.score
            for (let i = 0; i < 180 && gs.hwdrop; i++) {
                step(gs, { right: gs.player.x < gs.hwdrop.x - 2 })
                for (const e of gs.events) evs.push(e.t)
                gs.events.length = 0
            }
            ok('walking over the flask banks the charges, silently — the steel row stays',
                gs.hw === 2 && gs.hwdrop === null && evs.includes('hwget') &&
                !evs.includes('axeget') && gs.axe === 0 && gs.score === scoreBefore &&
                gs.coins.length === 1 && !!gs.crossdrop,
                `hw ${gs.hw}, axe ${gs.axe}, score delta ${gs.score - scoreBefore}, evs [${[...new Set(evs)]}]`)
        }
    }

    // 22b. the lob — one heart, one charge, one flat fast bottle; the ground
    // takes it and the glass breaks into the pillar
    {
        const g = makeGame()
        g.room = 0
        g.hearts = 3
        g.hw = 2
        g.glass = 0
        g.player.x = 60; g.player.facing = 1
        g.skeleton.cooldown = 9999
        g.candle.alive = false   // the sconce sits in the lane — dark it for a clean flight
        step(g, { down: true, b: true })
        ok('↓+B lobs the banked flask — one heart, one charge, one skip from the hand',
            g.hearts === 2 && g.hw === 1 && g.stats.holy === 1 &&
            g.player.state === 'throw' &&
            g.events.map((e) => e.t).join(',') === 'hw' &&
            g.bottles.length === 1 &&
            Math.abs(g.bottles[0].x - 70.6) < 0.01 && Math.abs(g.bottles[0].y - 179.6) < 0.01 &&
            Math.abs(g.bottles[0].vy + 2.23) < 1e-9 && g.bottles[0].spin === 0.3,
            `bottles ${JSON.stringify(g.bottles[0])}`)
        let shatterSeen = false
        for (let i = 1; g.bottles.length && i < 100; i++) {
            step(g, { down: true })
            for (const e of g.events) if (e.t === 'shatter') shatterSeen = true
            g.events.length = 0
        }
        ok('the ground takes the flask — the glass shatters into the pillar, same tick',
            g.bottles.length === 0 && shatterSeen && g.flames.length === 1 &&
            g.flames[0].room === 0 && g.flames[0].t === 149 &&
            Math.abs(g.flames[0].x - 164.2) < 0.01,
            `flame ${JSON.stringify(g.flames[0])}`)
    }

    // 22c. steel first, then flame — the axe's branch answers before the water's
    {
        const g = makeGame()
        g.room = 0
        g.hearts = 3
        g.axe = 1
        g.hw = 2
        g.glass = 0
        g.player.x = 60; g.player.facing = 1
        g.skeleton.cooldown = 9999
        step(g, { down: true, b: true })
        ok('steel first — with an axe in hand ↓+B hurls the axe, the flask stays banked',
            g.hearts === 2 && g.axe === 0 && g.stats.axes === 1 &&
            g.hw === 2 && g.bottles.length === 0 && g.paxes.length === 1 &&
            g.events.map((e) => e.t).join(',') === 'axe',
            `axe ${g.axe}, hw ${g.hw}, bottles ${g.bottles.length}`)
    }

    // 22d. the water needs its own air — one flask, one pillar; a busy hand jumps
    {
        const g = makeGame()
        g.room = 0
        g.hearts = 3
        g.hw = 2
        g.glass = 0
        g.player.x = 60; g.player.facing = 1
        g.skeleton.cooldown = 9999
        g.candle.alive = false
        step(g, { down: true, b: true })               // the lob
        for (let i = 0; i < 16; i++) step(g, { down: true })   // release + the throw lock
        step(g, { down: true, b: true })               // a second ↓+B mid-flight
        ok('a flask in flight denies the hand — the second ↓+B is the jump, nothing spent',
            g.hearts === 2 && g.hw === 1 && g.bottles.length === 1 && g.stats.holy === 1 &&
            g.player.state === 'air',
            `hearts ${g.hearts}, hw ${g.hw}, bottles ${g.bottles.length}, state ${g.player.state}`)
    }
    {
        const g = makeGame()
        g.room = 0
        g.hearts = 3
        g.hw = 1
        g.glass = 0
        g.flames = [{ x: 120, t: 100, room: 0 }]
        g.player.x = 60; g.player.facing = 1
        g.skeleton.cooldown = 9999
        step(g, { down: true, b: true })
        ok('a pillar standing denies the hand — ↓+B is the jump, the flask stays',
            g.hearts === 3 && g.hw === 1 && g.bottles.length === 0 &&
            g.flames.length === 1 && g.player.state === 'air',
            `hearts ${g.hearts}, hw ${g.hw}, flames ${g.flames.length}, state ${g.player.state}`)
    }

    // 22e. the pillar's toll — one point per foe per burn window, then dry stone
    {
        const gs = makeGame()
        gs.room = 0
        gs.player.x = 40; gs.player.inv = 9999
        gs.skeleton.hp = 10; gs.skeleton.cooldown = 9999
        gs.flames = [{ x: gs.skeleton.x, t: 150, room: 0 }]
        let hurts = 0
        for (let i = 0; i < 150; i++) {
            step(gs, {})
            gs.skeleton.x = gs.flames[0] ? gs.flames[0].x : gs.skeleton.x   // pinned in the column
            gs.skeleton.state = 'hurt'; gs.skeleton.stateT = 0              // the hurt pose skips the walk AI
            for (const e of gs.events) if (e.t === 'hurt') hurts++
            gs.events.length = 0
        }
        ok('the pillar burns one toll per window — five hits in 150 ticks, then the stone is dry',
            hurts === 5 && gs.skeleton.hp === 5 && gs.flames.length === 0,
            `hurts ${hurts}, hp ${gs.skeleton.hp}, flames ${gs.flames.length}`)
    }

    // 22f. the pillar waits in its own hall — a flame never burns the wrong room
    {
        const gs = makeGame()
        gs.room = 1
        gs.player.x = 40; gs.player.inv = 9999
        gs.knight.hp = 4; gs.knight.cooldown = 9999
        gs.flames = [{ x: gs.knight.x, t: 150, room: 0 }]
        let hurts = 0
        for (let i = 0; i < 150; i++) {
            step(gs, {})
            gs.knight.x = gs.flames[0] ? gs.flames[0].x : gs.knight.x
            for (const e of gs.events) if (e.t === 'hurt') hurts++
            gs.events.length = 0
        }
        ok('the pillar waits in its own hall — the knight of room 1 never burns for a room-0 flame',
            hurts === 0 && gs.knight.hp === 4 && gs.flames.length === 0,
            `hurts ${hurts}, hp ${gs.knight.hp}, flames ${gs.flames.length}`)
    }

    // 22g. CONTINUE sweeps the water — the drop, the bottle and the pillar are
    // gone; the charge banked in hand carries on
    {
        const g = makeGame()
        g.room = 1
        g.hw = 2
        g.hwdrop = { x: 100, y: 203, vy: 0, landed: true, restY: 203, room: 1 }
        g.bottles = [{ x: 100, y: 100, vx: 1, vy: 0, spin: 0 }]
        g.flames = [{ x: 100, t: 50, room: 0 }]
        g.phase = 'lost'; g.end = { reason: 'slain' }
        const cont = continueRun(g)
        ok('continue sweeps the water — drop, bottle and pillar gone; the banked flask carries on',
            cont === true && g.hw === 2 && g.hwdrop === null &&
            g.bottles.length === 0 && g.flames.length === 0,
            `continued ${cont}, hw ${g.hw}, bottles ${g.bottles.length}, flames ${g.flames.length}`)
    }

    // 22h. the hash sees the water — determinism covers the new state, and the
    // pillar's hall is part of it
    {
        const ha = makeGame()
        const hb = makeGame(); hb.hw = 1
        ok('the state hash sees the banked flask', stateHash(ha) !== stateHash(hb), `${stateHash(ha)} vs ${stateHash(hb)}`)
        const hc = makeGame(); hc.hwdrop = { x: 50, y: 203, vy: 0, landed: true, restY: 203, room: 1 }
        ok('the state hash sees the flask drop', stateHash(ha) !== stateHash(hc), `${stateHash(ha)} vs ${stateHash(hc)}`)
        const hd = makeGame(); hd.bottles.push({ x: 50, y: 100, vx: 1, vy: 0, spin: 0 })
        ok('the state hash sees the bottle in flight', stateHash(ha) !== stateHash(hd), `${stateHash(ha)} vs ${stateHash(hd)}`)
        const he = makeGame(); he.flames.push({ x: 50, t: 100, room: 0 })
        const hf = makeGame(); hf.flames.push({ x: 50, t: 100, room: 1 })
        ok('the state hash sees the pillar — and the hall it waits in',
            stateHash(ha) !== stateHash(he) && stateHash(he) !== stateHash(hf),
            `${stateHash(he)} vs ${stateHash(hf)}`)
    }

    // 22i. scenery answers the flask — the sconce breaks and the pillar kindles
    {
        const g = makeGame()
        g.room = 0
        g.bottles = [{ x: 80, y: 176, vx: 2.6, vy: 0, spin: 0 }]   // six px west of the candle
        const evs = []
        step(g, {})
        for (const e of g.events) evs.push(e.t)
        ok('the flask breaks the scenery — the candle darks and the pillar kindles in the same hall',
            g.candle.alive === false && g.bottles.length === 0 &&
            g.flames.length === 1 && g.flames[0].room === 0 &&
            evs.includes('shatter') && evs.includes('candle'),
            `candle ${g.candle.alive}, flames ${g.flames.length}, evs [${evs}]`)
    }
}

// ---------------------------------------------------------------- 23. the demon beneath the crown (#8629, stage 1)
{
    // The third form's whole contract, audited beat by beat: the king's fall
    // interrupts the win wash (converge, never dead); the demon rises on the
    // room's breath; EVERY part of the demon tolls (the clang law dies with
    // the king); the fold-away lands on the SAME fixed table; the triple
    // volley is aimed ONCE — one line, one jump — and only at those who keep
    // away; the stalk is faster than the king's; the held-breath forms do not
    // bite. The win proof (section 3) and the deterministic replay (section
    // 1) carry the rest: the autopilot clears the demon, and the run is the
    // same run twice.

    // ── the inversion: every part of the demon tolls ──
    {
        const gs = makeGame()
        gs.room = 2
        const b = gs.boss, p = gs.player
        b.phase = 3; b.hp = 7; b.state = 'stalk'; b.stateT = 0
        b.teleportT = 9999; b.volleyCd = 9999; b.dashCd = 9999
        b.x = 176; b.y = 208
        p.x = 150; p.y = 208; p.onGround = true; p.facing = 1
        // the body — not the crown, and not an exposed state: the demon tolls
        step(gs, { a: true })
        step(gs, { a: false })
        let clang = false, toll = false
        for (let i = 0; i < 14; i++) {
            step(gs, {})
            for (const e of gs.events) { if (e.t === 'clang') clang = true; if (e.t === 'hurt') toll = true }
            gs.events.length = 0
        }
        ok('every part of the demon tolls — the body pays in the stalk',
            toll && !clang && b.hp === 6, `toll ${toll}, clang ${clang}, hp ${b.hp}`)
        // and the king's hood law is untouched: the veil still rings, it does
        // not toll — the inversion is the demon's, not the throne's (section
        // 11 audits the king's law beat by beat; this is the leak check)
        b.phase = 1; b.hp = 3; b.state = 'stalk'; b.stateT = 0; b.x = 176
        p.x = 150; p.facing = 1
        step(gs, { a: true })
        step(gs, { a: false })
        let clang2 = false
        for (let i = 0; i < 14; i++) {
            step(gs, {})
            for (const e of gs.events) if (e.t === 'clang') clang2 = true
            gs.events.length = 0
        }
        ok('and the king\'s hood law stands — the veil rings, it does not toll',
            clang2 && b.hp === 3, `clang ${clang2}, hp ${b.hp}`)
    }

    // ── the triple volley: aimed once, one line, only at those who keep away ──
    {
        const gs = makeGame()
        gs.room = 2
        const b = gs.boss, p = gs.player
        b.phase = 3; b.hp = 7; b.state = 'stalk'; b.stateT = 0
        b.x = 176; b.y = 208; b.teleportT = 9999; b.volleyCd = 0; b.dashCd = 9999
        p.x = 40; p.y = 208; p.onGround = true; p.facing = 1   // adx 136 — far away
        step(gs, {})
        ok('the demon winds the volley at range', b.state === 'windup' && b.stateT === 0,
            `state ${b.state}, stateT ${b.stateT}`)
        // beat 8 aims the line at the keeper's column and fires it
        for (let i = 0; i < 8; i++) step(gs, {})
        ok('beat 8 — the volley is aimed at the keeper\'s column',
            gs.bolts.length === 1 && gs.bolts[0].y === 200 && gs.bolts[0].flame === true,
            `bolts ${gs.bolts.length}, y ${gs.bolts[0] && gs.bolts[0].y}, flame ${gs.bolts[0] && gs.bolts[0].flame}`)
        // the keeper takes to the air — beats 13 and 18 must NOT re-aim at
        // his new height: the volley is aimed once, the line is the line
        step(gs, { b: true })
        for (let i = 0; i < 4; i++) step(gs, { b: false })   // beat 13 — flame two, on the old line
        ok('beat 13 inherits the line — no re-aim at the airborne keeper',
            gs.bolts.length === 2 && gs.bolts[1].y === 200,
            `bolts ${gs.bolts.length}, ys ${gs.bolts.map((bo) => bo.y).join(',')}`)
        for (let i = 0; i < 5; i++) step(gs, { b: false })   // beat 18 — flame three
        ok('beats 13 and 18 inherit the line — the triple flies ONE line',
            gs.bolts.length === 3 && gs.bolts.every((bo) => bo.y === 200 && bo.flame === true),
            `bolts ${gs.bolts.length}, ys ${gs.bolts.map((bo) => bo.y).join(',')}`)
        ok('and the flame is fire\'s own speed — 3.0, faster than the curse\'s 2.6',
            gs.bolts.every((bo) => Math.abs(Math.abs(bo.vx) - 3.0) < 1e-9),
            `vxs ${gs.bolts.map((bo) => bo.vx).join(',')}`)
        // the windup ends at its 24 beats — the recover follows, and the cd
        for (let i = 0; i < 6; i++) step(gs, { b: false })
        ok('the windup ends at its 24 beats — the recover follows',
            b.state === 'recover' && b.volleyCd === 88,
            `state ${b.state}, volleyCd ${b.volleyCd}`)
        // and the close window is the king's law, kept: no volley when the
        // keeper stands near
        const g2 = makeGame()
        g2.room = 2
        const b2 = g2.boss, p2 = g2.player
        b2.phase = 3; b2.hp = 7; b2.state = 'stalk'; b2.stateT = 0
        b2.x = 176; b2.y = 208; b2.teleportT = 9999; b2.volleyCd = 0; b2.dashCd = 9999
        p2.x = 150; p2.y = 208; p2.onGround = true   // adx 26 — near
        for (let i = 0; i < 3; i++) step(g2, {})
        ok('no volley when the keeper stands near — the close window is kept',
            b2.state === 'stalk' && g2.bolts.length === 0, `state ${b2.state}, bolts ${g2.bolts.length}`)
    }

    // ── the fold-away lands on the SAME fixed table ──
    {
        const gs = makeGame()
        gs.room = 2
        const b = gs.boss, p = gs.player
        p.x = 28   // far from every table place — the measure reads the fold, not the bite
        b.phase = 3; b.hp = 7; b.state = 'stalk'; b.stateT = 0
        b.teleportT = 1; b.tpIndex = 0; b.volleyCd = 9999; b.dashCd = 9999
        b.x = 176; b.y = 208
        step(gs, {})
        ok('the demon\'s fold announces itself — the next knee is the next table place',
            b.state === 'vanish' && b.tpIndex === 1, `state ${b.state}, tpIndex ${b.tpIndex}`)
        for (let i = 0; i < 18; i++) step(gs, {})
        ok('the fold lands on the SAME table — 210, the second place',
            b.state === 'emerge' && b.x === 210, `state ${b.state}, x ${b.x}`)
    }

    // ── the pace: faster than the king's, and the keeper can still hold his band ──
    {
        const gs = makeGame()
        gs.room = 2
        const b = gs.boss, p = gs.player
        b.phase = 3; b.hp = 7; b.state = 'stalk'; b.stateT = 0
        b.x = 176; b.y = 208; b.teleportT = 9999; b.volleyCd = 9999; b.dashCd = 9999
        p.x = 40; p.y = 208; p.onGround = true
        for (let i = 0; i < 10; i++) step(gs, {})
        ok('the demon\'s stalk is 0.8 a beat — ten beats, eight px',
            Math.abs(b.x - 168) < 1e-9, `x ${b.x}`)
        // and the king's is still the slower 0.7 — the demon did not slow the throne
        b.phase = 2; b.x = 176; b.stateT = 0
        for (let i = 0; i < 10; i++) step(gs, {})
        ok('the king\'s stalk is still 0.7 — ten beats, seven px',
            Math.abs(b.x - 169) < 1e-9, `x ${b.x}`)
    }

    // ── the held breath: the converge and the rise do not bite ──
    {
        const gs = makeGame()
        gs.room = 2
        const b = gs.boss, p = gs.player
        b.phase = 2; b.hp = 0; b.state = 'converge'; b.stateT = 0
        b.x = 176; b.y = 208; b.teleportT = 9999; b.volleyCd = 9999
        p.x = 170; p.y = 208; p.onGround = true   // adx 6 — inside the bite band
        let hits = 0
        for (let i = 0; i < 10; i++) {
            step(gs, {})
            for (const e of gs.events) if (e.t === 'hit') hits++
            gs.events.length = 0
        }
        ok('the converge holds the room\'s breath — no bite at adx 6', hits === 0, `hits ${hits}`)
        b.state = 'rise'; b.stateT = 0
        for (let i = 0; i < 10; i++) {
            step(gs, {})
            for (const e of gs.events) if (e.t === 'hit') hits++
            gs.events.length = 0
        }
        ok('and the rise holds it too — the demon has not arrived to bite', hits === 0, `hits ${hits}`)
    }
}

// ---------------------------------------------------------------- 24. the cathedral top (#8629, stage 2)
// The summit's whole contract, audited beat by beat: the ascent is up-ALONE at
// the gallery's east end (the utility hand keeps its throws — the keep's own
// separation), the return is a door at the west arch (not a one-way), the
// heads ride FIXED roads (y = 165 + 30·sin(phase + x·0.05), 0.8 a beat,
// ping-pong at the walls — never a coin-flip), bite on contact, answer every
// steel with the stun window as the uniform immunity, and reset on death with
// the kills standing; the vigil candles pay +150 whole and the clear banks the
// keep's last hearts (+3, +1000) without ever contesting the heart slot. And
// the proof never enters: the ledger run (section 3) never sees room 5, so
// the 3850/5600 ledgers stand.

// ── the ascent: up ALONE at the gallery's east end ──
{
    const gs = makeGame()
    gs.room = 1
    const p = gs.player
    p.x = 232; p.y = GALLERY.y; p.onGround = true; p.facing = 1
    let fired = false
    for (let i = 0; i < 5 && !fired; i++) { step(gs, { up: true }); if (gs.trans) fired = true }
    ok('hold ↑ at the gallery\'s east end — the ascent begins',
        fired && gs.trans.to === 5 && gs.trans.from === 1,
        `trans → ${gs.trans && gs.trans.to}`)
    for (let i = 0; i < DESCENT_TICKS && gs.trans; i++) step(gs, {})
    ok('the ascent lands on the top — the west end, by the arch',
        gs.room === 5 && !gs.trans && p.x === 30 && p.y === GROUND_Y,
        `room ${gs.room}, x ${p.x}, y ${p.y}`)
    ok('the top announces itself on the arrival',
        gs.events.some((e) => e.t === 'arrive' && e.room === 5),
        `events ${gs.events.map((e) => e.t).join(',')}`)
}

// ── the separation: up+A at the east end throws the cross, not the climb ──
// Held through the throw pose and beyond: the cross flies on the edge, and
// once the body is free again the climb must STILL not begin while the
// utility hand is engaged — up ALONE is the climb (the keep's own separation)
{
    const gs = makeGame()
    gs.room = 1
    const p = gs.player
    p.x = 232; p.y = GALLERY.y; p.onGround = true
    gs.hearts = 5; gs.cross = 3
    let threw = false, climbed = false
    for (let i = 0; i < 20; i++) {
        step(gs, { up: true, a: true })
        if (gs.crosses.length > 0) threw = true
        if (gs.trans) climbed = true
    }
    ok('↑+A held at the east end — the cross flies, the climb never begins',
        threw && !climbed, `threw ${threw}, trans ${!!gs.trans}`)
}

// ── the return: a door at the west arch, not a one-way ──
{
    const gs = makeGame()
    gs.room = 5
    const p = gs.player
    p.x = 30; p.y = GROUND_Y; p.onGround = true
    let fired = false
    for (let i = 0; i < 20 && !fired; i++) { step(gs, { left: true }); if (gs.trans) fired = true }
    ok('hold left at the west arch — the descent begins',
        fired && gs.trans.to === 1 && gs.trans.from === 5,
        `trans → ${gs.trans && gs.trans.to}, x ${p.x}`)
    for (let i = 0; i < DESCENT_TICKS && gs.trans; i++) step(gs, {})
    ok('the return lands ON the gallery it came from — facing west',
        gs.room === 1 && !gs.trans && p.x === 228 && p.y === GALLERY.y && p.facing === -1,
        `room ${gs.room}, x ${p.x}, y ${p.y}, facing ${p.facing}`)
}

// ── the heads ride FIXED roads — never a coin-flip ──
{
    const gs = makeGame()
    gs.room = 5
    const g = gs.gorgons[0]
    // head A: post 60, dir east, phase 0 — every height on the road for its x
    let onRoad = true
    for (let i = 0; i < 40; i++) {
        step(gs, {})
        if (Math.abs(g.y - (165 + 30 * Math.sin(0 + g.x * 0.05))) > 1e-9) onRoad = false
    }
    ok('the head\'s height is the road, every beat', onRoad, `x ${g.x.toFixed(1)} y ${g.y.toFixed(1)}`)
    ok('the head drifts 0.8 a beat — forty beats, thirty-two px',
        Math.abs(g.x - 92) < 1e-9, `x ${g.x}`)
    // and the ping-pong: run it to the east wall — the wall turns it
    for (let i = 0; i < 200; i++) step(gs, {})
    ok('the wall turns the head — ping-pong, never through',
        g.dir === -1 && g.x <= 234, `dir ${g.dir}, x ${g.x.toFixed(1)}`)
}

// ── the bite: contact bites like every foe's ──
{
    const gs = makeGame()
    gs.room = 5
    const p = gs.player, g = gs.gorgons[0]
    p.x = 100; p.y = GROUND_Y; p.onGround = true
    // the head's road through the keeper's column, low enough to bite:
    // phase chosen so y ≈ 190 at x = 104 (|208 − 190| < 20, |100 − 104| < 13)
    g.x = 104; g.dir = -1
    g.phase = Math.asin((190 - 165) / 30) - 104 * 0.05
    g.y = 165 + 30 * Math.sin(g.phase + g.x * 0.05)
    gs.gorgons[1].x = 234
    step(gs, {})
    ok('contact bites — the head takes the keeper',
        p.state === 'hurt' && gs.events.some((e) => e.t === 'hit'),
        `state ${p.state}`)
}

// ── the steel: every path answers, the window is the uniform immunity ──
{
    const gs = makeGame()
    gs.room = 5
    for (const ac of gs.apex.candles) ac.alive = false
    const p = gs.player, g = gs.gorgons[0]
    p.x = 60; p.y = GROUND_Y; p.onGround = true; p.facing = 1; p.state = 'idle'; p.stateT = 0
    gs.gorgons[1].x = 234; gs.gorgons[1].dir = -1
    gs.hearts = 5; gs.score = 0

    // the first toll: head on its road through the band — phase 2.0 puts it
    // at y≈182 near x≈98 (the geometry the scratch trace proved)
    g.x = 100; g.phase = 2.0; g.dir = -1
    g.y = 165 + 30 * Math.sin(2.0 + g.x * 0.05)
    step(gs, { down: true, a: true })
    step(gs, { down: false, a: false })
    for (let i = 0; i < 40 && gs.daggers.length > 0; i++) step(gs, {})
    ok('the dagger answers the head — one toll, the stun, no score',
        g.hp === 1 && g.state === 'hurt' && gs.score === 0,
        `hp ${g.hp}, state ${g.state}, score ${gs.score}`)

    // the window: a fresh stun, the head staged five beats from the throw
    // line — the second dagger flies THROUGH it (no double-dip in one beat)
    g.state = 'hurt'; g.stateT = 0; g.x = 85
    p.state = 'idle'; p.stateT = 0
    step(gs, { down: true, a: true })
    step(gs, { down: false, a: false })
    for (let i = 0; i < 6; i++) step(gs, {})
    ok('the stunned head answers no steel — the window holds',
        g.hp === 1 && g.state === 'hurt', `hp ${g.hp}, state ${g.state}, stateT ${g.stateT}`)

    // the window expires at its ten beats — the road resumes
    for (let i = 0; i < 2; i++) step(gs, {})
    ok('the stun ends at its ten beats — the road resumes',
        g.state === 'drift' && g.stateT === 0, `state ${g.state}, stateT ${g.stateT}`)

    // the window dagger flew on through (a stunned head spends no steel) —
    // clear it; the fall stages its own
    gs.daggers.length = 0

    // the fall: the head staged back on the band, the next dagger lands —
    // +200, the kill standing, the coin where it fell, the crumble announced
    // with its own place
    g.x = 97.7; g.dir = -1
    g.y = 165 + 30 * Math.sin(2.0 + g.x * 0.05)
    p.state = 'idle'; p.stateT = 0
    gs.hearts = 5
    step(gs, { down: true, a: true })
    step(gs, { down: false, a: false })
    let deadEvent = null
    for (let i = 0; i < 60 && g.state !== 'dead'; i++) {
        step(gs, {})
        for (const e of gs.events) if (e.t === 'gorgondead') deadEvent = e
        gs.events.length = 0
    }
    ok('the fall — the head comes apart: +200, the kill, the coin where it fell',
        g.state === 'dead' && gs.score === 200 && gs.stats.kills === 1
        && deadEvent && typeof deadEvent.x === 'number' && gs.coins.some((c) => c.room === 5),
        `state ${g.state}, score ${gs.score}, kills ${gs.stats.kills}, event x ${deadEvent && deadEvent.x}`)
}

// ── the cross: one strike per leg, the candle broken WITHOUT spending ──
{
    const gs = makeGame()
    gs.room = 5
    for (const ac of gs.apex.candles) ac.alive = false
    const p = gs.player, g = gs.gorgons[0]
    p.x = 60; p.y = GROUND_Y; p.onGround = true; p.facing = 1; p.state = 'idle'; p.stateT = 0
    g.x = 100; g.phase = 2.0; g.dir = -1
    g.y = 165 + 30 * Math.sin(2.0 + g.x * 0.05)
    gs.gorgons[1].x = 234; gs.gorgons[1].dir = -1
    gs.hearts = 5; gs.cross = 3
    step(gs, { up: true, a: true })
    step(gs, { up: false, a: false })
    ok('the cross leaves — one charge spent on the throw',
        gs.crosses.length === 1 && gs.cross === 2 && gs.hearts === 4,
        `crosses ${gs.crosses.length}, cross ${gs.cross}, hearts ${gs.hearts}`)
    for (let i = 0; i < 12 && gs.crosses.length > 0; i++) step(gs, {})
    ok('the cross strikes the head on its leg — the stun answers',
        g.hp === 1 && g.state === 'hurt', `hp ${g.hp}, state ${g.state}`)
}
{
    // the candle: the cross breaks it and passes through — not spent on it
    const gs = makeGame()
    gs.room = 5
    gs.gorgons[0].x = 234; gs.gorgons[0].dir = -1
    gs.gorgons[1].x = 220; gs.gorgons[1].dir = -1
    const p = gs.player
    p.x = 40; p.y = GROUND_Y; p.onGround = true; p.facing = 1; p.state = 'idle'; p.stateT = 0
    gs.hearts = 5; gs.cross = 3; gs.score = 0
    step(gs, { up: true, a: true })
    step(gs, { up: false, a: false })
    for (let i = 0; i < 20; i++) step(gs, {})
    ok('the cross breaks a vigil candle and passes through — not spent on it',
        !gs.apex.candles[0].alive && gs.score === 150 && gs.crosses.length === 1 && gs.cross === 2,
        `candle ${!gs.apex.candles[0].alive}, score ${gs.score}, crosses ${gs.crosses.length}`)
}

// ── the vigil candles: +150 whole, the clear banks the keep's last hearts ──
{
    const gs = makeGame()
    gs.room = 5
    // the heads parked at the east wall — the candles are the room's only answer
    gs.gorgons[0].x = 234; gs.gorgons[0].dir = -1
    gs.gorgons[1].x = 220; gs.gorgons[1].dir = -1
    const p = gs.player
    p.y = GROUND_Y; p.onGround = true; p.facing = 1; p.state = 'idle'; p.stateT = 0
    gs.hearts = 5; gs.score = 0; gs.heart = null
    // the first dagger — candle 0 at x=64, +150 whole, the others standing
    p.x = 40
    step(gs, { down: true, a: true })
    step(gs, { down: false, a: false })
    for (let i = 0; i < 16; i++) step(gs, {})
    ok('the first vigil candle pays +150 — the clock candles\' own language',
        !gs.apex.candles[0].alive && gs.apex.candles[1].alive && gs.apex.candles[2].alive
        && gs.score === 150, `score ${gs.score}`)
    // and the payout says where it happened (#8661): the top holds three
    // candles, so the event must ride the struck one's own coordinates — the
    // wordless curse-candle {t:'candle'} leaves the dust to land in the wrong
    // hall, and the wrong words on the banner
    const apx = gs.events.filter((e) => e.t === 'apexcandle')
    ok('the vigil payout rides the struck candle\'s coordinates',
        apx.length === 1 && apx[0].x === gs.apex.candles[0].x && apx[0].y === gs.apex.candles[0].y,
        `apexcandle events ${JSON.stringify(apx)}`)
    // and the other two — each at its own throw line. The gap between throws
    // clears the 14-tick throw pose (the body locks; the next edge is the
    // next throw)
    for (const px of [104, 168]) {
        p.x = px
        step(gs, { down: true, a: true })
        step(gs, { down: false, a: false })
        for (let i = 0; i < 16; i++) step(gs, {})
    }
    ok('all three broken — 450 of candles, then the clear\'s 1000',
        gs.apex.candles.every((ac) => !ac.alive) && gs.score === 1450,
        `score ${gs.score}`)
    ok('the clear banks the keep\'s last hearts — +3 whole',
        gs.apex.cleared && gs.hearts === 5 && gs.stats.hearts === 3,
        `cleared ${gs.apex.cleared}, hearts ${gs.hearts}, stats ${gs.stats.hearts}`)
    ok('the single heart slot is never contested', gs.heart === null, `heart ${gs.heart}`)
}

// ── the pillar burns the head that dips into it ──
{
    const gs = makeGame()
    gs.room = 5
    for (const ac of gs.apex.candles) ac.alive = false
    const g = gs.gorgons[0]
    // head A at the west wall, phase 0: at the burn tick (30 beats) it is at
    // x = 22 + 0.8·30 = 46, y = 165 + 30·sin(2.3) ≈ 187 — dipped into the
    // pillar's column (the fire's band reaches y 176 and up)
    g.x = 22; g.dir = 1; g.phase = 0
    g.y = 165 + 30 * Math.sin(0 + g.x * 0.05)
    gs.gorgons[1].x = 234
    gs.flames.push({ x: 46, t: 60, room: 5 })
    for (let i = 0; i < 31; i++) step(gs, {})
    ok('the pillar burns the head that dips into its column — one toll per window',
        g.hp === 1 && g.state === 'hurt', `hp ${g.hp}, state ${g.state}`)
}

// ── the reset: death restores the heads, the kills stand ──
{
    const gs = makeGame()
    gs.room = 5
    const g0 = gs.gorgons[0], g1 = gs.gorgons[1]
    // head A fallen (the kill stands), head B wounded and out of post
    g0.state = 'dead'; g0.hp = 0; g0.deadT = 5
    g1.x = 150; g1.hp = 1; g1.state = 'hurt'; g1.stateT = 3
    gs.stats.kills = 1
    gs.score = 200
    gs.phase = 'lost'; gs.end = { reason: 'time' }
    const cont = continueRun(gs)
    ok('CONTINUE restores the top — the living head back at its post',
        cont && g1.hp === 2 && g1.state === 'drift' && g1.x === 196 && g1.dir === -1,
        `hp ${g1.hp}, state ${g1.state}, x ${g1.x}, dir ${g1.dir}`)
    ok('a kill stands — the fallen head stays down, the count keeps',
        g0.state === 'dead' && gs.stats.kills === 1,
        `state ${g0.state}, kills ${gs.stats.kills}`)
}

// ── the shell's voice: the events handled, the SFX well-formed ──
{
    const shell = readFileSync('src/games/WhipAndCandle/index.jsx', 'utf8')
    ok('the shell answers the head\'s fall and the top\'s clear',
        shell.includes("e.t === 'gorgondead'") && shell.includes("e.t === 'apexclear'")
        && shell.includes("playSfx('gorgonhit')"))
    // the plate is the room's, not the Gate Hall's: room 5 used to fall through
    // to the BONEWRIGHT default and count a body that is not in the room
    const art = readFileSync('src/games/WhipAndCandle/art.js', 'utf8')
    ok('the top carries its own foe plate — the heads, not the bonewright',
        art.includes("'CURSED HEADS'") && art.includes('GORGON_HP * gs.gorgons.length'),
        'the plate name and the pip count')
    const well = (id) => Array.isArray(SFX[id]) && SFX[id].length > 0 && SFX[id].every((v) =>
        (v.k === 'tone' && v.f > 0 && v.d > 0 && v.v > 0)
        || (v.k === 'sweep' && v.f0 > 0 && v.f1 > 0 && v.d > 0 && v.v > 0)
        || (v.k === 'noise' && v.d > 0 && v.v > 0))
    ok('the top\'s three voices are well-formed',
        well('gorgonhit') && well('gorgondead') && well('apexclear'))
    // the meat's own voice (#12323): the shell answers the walk-over, and the
    // well holds a formed call — blood restored is never a silent meal
    ok('the shell answers the meat — the walk-over speaks, the call is well-formed',
        shell.includes("e.t === 'meat'") && shell.includes("playSfx('meat')") && well('meat'))
}

// ── the roost (#12312): the swoop answers the lash, the hover is the cut-down ──
{
    // fresh world: the roost hangs, and a WALKING keeper never wakes it.
    // The bonewright is down for the audit — the pins below are the ROOST's
    // own laws, and a bite from the hall's other foe is not one of them.
    const gs = makeGame()
    gs.skeleton.hp = 0; gs.skeleton.state = 'dead'
    ok('the roost hangs over the open floor — the perch law',
        gs.bat.state === 'perch' && gs.bat.x === 120 && gs.bat.y === 88,
        `state ${gs.bat.state}, x ${gs.bat.x}, y ${gs.bat.y}`)
    for (let i = 0; i < 120; i++) step(gs, { right: true })
    ok('a walking keeper never wakes the roost — the coil is the tell',
        gs.bat.state === 'perch', `state ${gs.bat.state}, x ${Math.round(gs.player.x)}`)
    // the lash from OUTSIDE the column reads nothing — the coil answers the
    // keeper under its own wing, not the hall at large
    for (let i = 0; i < 10; i++) step(gs, { right: true })   // x 145, 25 px off
    step(gs, { a: true }); step(gs, { a: true })
    step(gs, {})
    ok('the lash from outside the column reads nothing — the coil holds',
        gs.bat.state === 'perch', `state ${gs.bat.state}, x ${Math.round(gs.player.x)}`)
    // the release UNDER the roost cracks the lash — the swoop answers
    const gb = makeGame()
    gb.skeleton.hp = 0; gb.skeleton.state = 'dead'
    for (let i = 0; i < 102; i++) step(gb, { right: true })  // x 119.8, under the wing
    step(gb, { a: true }); step(gb, { a: true })
    step(gb, {})
    ok('the release under the roost wakes it — the dive',
        gb.bat.state === 'dive', `state ${gb.bat.state}, x ${Math.round(gb.player.x)}`)
    // the gather: the body descends the trigger column to the lash's own band
    for (let i = 0; i < 52; i++) step(gb, {})
    ok('the gather lands the body in the lash\'s own band — y 190',
        Math.abs(gb.bat.y - 190) < 4, `y ${gb.bat.y.toFixed(1)}`)
    ok('the swoop\'s body is the bite — the column keeper takes it',
        gb.player.hp === 7, `hp ${gb.player.hp}`)
    // the hover holds its window: the body circles the band, no bite, for
    // the full cut-down window — twenty beats in it still circles, one beat
    // past the window the climb carries it home
    for (let i = 0; i < 20; i++) step(gb, {})
    ok('the hover holds the band — twenty beats in, still circling',
        gb.bat.state === 'hover', `state ${gb.bat.state}, t ${gb.bat.t}`)
    ok('the circle is the band — y holds head height',
        Math.abs(gb.bat.y - 190) < 4, `y ${gb.bat.y.toFixed(1)}`)
    for (let i = 0; i < 5; i++) step(gb, {})
    ok('one beat past the window the climb carries it home',
        gb.bat.state === 'climb', `state ${gb.bat.state}, t ${gb.bat.t}`)
    // the hover is the cut-down window — its own world, keeper unharmed so
    // the bite cannot cancel the coil: charge from mid-gather, release INTO
    // the band (the gather's last beats + the hover + the climb's first):
    // the window is thirty-four ticks wide, exactly one full charge
    const g5 = makeGame()
    g5.skeleton.hp = 0; g5.skeleton.state = 'dead'
    g5.player.inv = 9999
    for (let i = 0; i < 110; i++) step(g5, { right: true })   // under the roost
    step(g5, { a: true }); step(g5, { a: true })
    step(g5, {})                                  // the release wakes the roost
    for (let i = 0; i < 14; i++) step(g5, {})
    for (let i = 0; i < 34; i++) step(g5, { a: true })
    step(g5, {})                                  // full charge releases into the band
    for (let i = 0; i < 12; i++) step(g5, {})
    ok('the hover is the cut-down window — the lash fells the swoop',
        g5.bat.hp === 0 && g5.bat.state === 'fall', `hp ${g5.bat.hp}, state ${g5.bat.state}`)
    ok('the cut-down pays its wage — 250 and the kill',
        g5.score === 250 && g5.stats.kills === 1, `score ${g5.score}, kills ${g5.stats.kills}`)
    // the landing tick, not a minute later: the coin is the fallen's pay and
    // banks on the walk-over — the keeper stands on the column, so the pin
    // reads the coin the tick it is pushed (the coin law runs before the
    // swoop's fall in the step's own order)
    for (let i = 0; i < 40 && g5.bat.state !== 'gone'; i++) step(g5, {})
    ok('the cut-down swoop falls, lands and pays — the coin waits in room 0',
        g5.bat.state === 'gone' && g5.coins.length === 1 && g5.coins[0].room === 0,
        `state ${g5.bat.state}, coins ${g5.coins.length}`)
    // the freeze laws: the watch holds the living swoop dead still; the glass
    // halves it (the hall's own half-rate law — the swoop is in the hall)
    const g2 = makeGame()
    g2.bat.state = 'dive'; g2.bat.t = 10; g2.stopT = 20
    const y0 = g2.bat.y, t0 = g2.bat.t
    for (let i = 0; i < 4; i++) step(g2, {})
    ok('the watch holds the swoop mid-air — the living law',
        g2.bat.y === y0 && g2.bat.t === t0, `y ${g2.bat.y}, t ${g2.bat.t}`)
    const g2b = makeGame()
    g2b.bat.state = 'dive'; g2b.bat.t = 10; g2b.slowT = 8
    const t1 = g2b.bat.t
    for (let i = 0; i < 4; i++) step(g2b, {})
    ok('the glass halves the swoop — half rate, never stopped',
        g2b.bat.t === t1 + 2, `t ${g2b.bat.t} from ${t1}`)
    // the death reset: the roost wakes on its own feet — and a kill stands.
    // The fall runs its beats before the respawn cleans the room.
    const g3 = makeGame()
    g3.bat.cd = 100
    g3.timeLeft = 1
    for (let i = 0; i < 150; i++) step(g3, {})
    ok('the roost wakes on its own feet after a death — the cooldown cleans',
        g3.bat.state === 'perch' && g3.bat.cd === 0, `state ${g3.bat.state}, cd ${g3.bat.cd}`)
    const g4 = makeGame()
    g4.bat.hp = 0; g4.bat.state = 'gone'
    g4.timeLeft = 1
    for (let i = 0; i < 150; i++) step(g4, {})
    ok('a kill stands — the fallen swoop stays down',
        g4.bat.state === 'gone', `state ${g4.bat.state}`)
    // the shell's and the roost's voices are well-formed
    const well2 = (id) => Array.isArray(SFX[id]) && SFX[id].length > 0 && SFX[id].every((v) =>
        (v.k === 'tone' && v.f > 0 && v.d > 0 && v.v > 0)
        || (v.k === 'sweep' && v.f0 > 0 && v.f1 > 0 && v.d > 0 && v.v > 0)
        || (v.k === 'noise' && v.d > 0 && v.v > 0))
    ok('the roost\'s two voices are well-formed', well2('batdive') && well2('batdead'))
    const shell2 = readFileSync('src/games/WhipAndCandle/index.jsx', 'utf8')
    ok('the shell answers the swoop — the wake screech and the cut-down',
        shell2.includes("e.t === 'batdive'") && shell2.includes("e.t === 'batdead'"))
}

// ---------------------------------------------------------------- 25. the wage law — every fourth wage turns to meat (#12323)
{
    // The keep's economy has a second law: the wage streak. Every fourth
    // coin-wage the keep pays turns to meat instead — the original's halls
    // drop food from their fallen, and this keeper heals on it. The streak
    // counts the coin each wage would have paid: the bell (the corridor), the
    // ring (the throne) and the bat's own coin pay no wage at all. Meat is
    // blood, never score: half the bar on the walk-over, capped at full,
    // waiting in the hall it fell in like any drop. Literal numbers throughout.

    // 25a. the streak's turn — the fourth wage is meat, not coin
    {
        const gs = makeGame()
        gs.room = 0
        gs.bat.hp = 0; gs.bat.state = 'gone'         // the roost stays down — the window is quiet
        gs.wages = 3                                 // the next wage turns
        gs.skeleton.hp = 1; gs.skeleton.cooldown = 9999   // pinned out of throwing
        // the keeper stands EAST of the skeleton, facing west: the meat lands
        // 27 px WEST of the fall — the one side the kill stance never covers.
        // (Stand west of the foe and the meat lands 7 px from the keeper's own
        // feet, inside the walk-over window, and is eaten on the spawn tick —
        // the coin's +0 offset never had this problem.)
        gs.player.x = gs.skeleton.x + 20                  // inside the tap's 26, clear of contact
        gs.player.y = GROUND_Y; gs.player.onGround = true
        gs.player.state = 'idle'; gs.player.facing = -1
        for (let i = 0; i < 3; i++) step(gs, { a: true })  // the tap's slash
        step(gs, { a: false })                             // the kill
        for (let i = 0; i < 40 && gs.skeleton.hp > 0; i++) step(gs, {})
        ok('the fourth wage turns to meat — the streak counts the coin it would have paid',
            gs.skeleton.hp === 0 && gs.wages === 4 && !!gs.meatdrop && gs.coins.length === 0 &&
            gs.meatdrop.room === 0 && Math.abs(gs.meatdrop.x - (gs.skeleton.x - 27)) < 0.01,
            `meat x ${gs.meatdrop && gs.meatdrop.x.toFixed(2)}, foe x ${gs.skeleton.x.toFixed(2)}, wages ${gs.wages}`)
        for (let i = 0; i < 30; i++) { step(gs, {}); gs.events.length = 0 }
        ok('the meat lands on the floor law — the same rest as every drop',
            gs.meatdrop.landed && gs.meatdrop.y === 203 && gs.meatdrop.restY === 203,
            `landed ${gs.meatdrop.landed}, y ${gs.meatdrop.y}`)
        // the walk-over: blood, never score
        gs.player.hp = 3
        gs.player.x = gs.meatdrop.x
        const evs = []
        for (let i = 0; i < 5; i++) { step(gs, {}); for (const e of gs.events) evs.push(e.t); gs.events.length = 0 }
        ok('the walk-over restores blood — four of the eight, half the bar',
            gs.player.hp === 7 && gs.stats.meat === 1 && gs.meatdrop === null && evs.includes('meat'),
            `hp ${gs.player.hp}, meat ×${gs.stats.meat}, evs [${evs}]`)
        ok('the meat is blood, never score — the fall\'s 500 stands alone',
            gs.score === 500, `score ${gs.score}`)
    }

    // 25b. the cap — a full bar eats but is not filled further
    {
        const gs = makeGame()
        gs.room = 0
        gs.bat.hp = 0; gs.bat.state = 'gone'
        gs.wages = 3
        gs.skeleton.hp = 1; gs.skeleton.cooldown = 9999
        gs.player.x = gs.skeleton.x + 20                  // east of the fall — clear of the meat's −27
        gs.player.y = GROUND_Y; gs.player.onGround = true
        gs.player.state = 'idle'; gs.player.facing = -1
        for (let i = 0; i < 3; i++) step(gs, { a: true })
        step(gs, { a: false })
        for (let i = 0; i < 40 && gs.skeleton.hp > 0; i++) step(gs, {})
        for (let i = 0; i < 30; i++) { step(gs, {}); gs.events.length = 0 }
        gs.player.hp = 8                                 // the full bar
        gs.player.x = gs.meatdrop.x
        for (let i = 0; i < 5; i++) { step(gs, {}); gs.events.length = 0 }
        ok('the full bar eats the meat and keeps its fullness',
            gs.player.hp === 8 && gs.stats.meat === 1 && gs.meatdrop === null,
            `hp ${gs.player.hp}, meat ×${gs.stats.meat}`)
    }

    // 25c. the streak's patience — the fifth wage pays a coin
    {
        const gs = makeGame()
        gs.room = 0
        gs.wages = 4                                 // the next wage is the fifth
        gs.skeleton.hp = 1; gs.skeleton.cooldown = 9999
        gs.player.x = gs.skeleton.x - 20
        gs.player.y = GROUND_Y; gs.player.onGround = true
        gs.player.state = 'idle'; gs.player.facing = 1
        for (let i = 0; i < 3; i++) step(gs, { a: true })
        step(gs, { a: false })
        for (let i = 0; i < 40 && gs.skeleton.hp > 0; i++) step(gs, {})
        ok('the fifth wage pays a coin — the turn comes only every fourth',
            gs.wages === 5 && gs.meatdrop === null && gs.coins.length === 1 &&
            Math.abs(gs.coins[0].x - gs.skeleton.x) < 0.01,
            `wages ${gs.wages}, meat ${!!gs.meatdrop}, coins ${gs.coins.length}`)
    }

    // 25d. the room lock — the meat waits in the hall it fell in
    {
        const gs = makeGame()
        gs.room = 1
        gs.knight.cooldown = 9999                    // keep the hall quiet
        gs.meatdrop = { x: 60, y: 203, vy: 0, landed: true, restY: 203, room: 0 }
        gs.player.x = 60; gs.player.y = GROUND_Y; gs.player.onGround = true
        gs.player.hp = 3
        for (let i = 0; i < 30; i++) { step(gs, {}); gs.events.length = 0 }
        ok('the meat waits in its own hall', gs.meatdrop !== null && gs.player.hp === 3,
            `meat ${!!gs.meatdrop}, hp ${gs.player.hp}`)
        gs.room = 0
        for (let i = 0; i < 5; i++) { step(gs, {}); gs.events.length = 0 }
        ok('back in its hall the walk-over feeds — blood at last',
            gs.player.hp === 7 && gs.meatdrop === null && gs.stats.meat === 1,
            `hp ${gs.player.hp}, meat ×${gs.stats.meat}`)
    }

    // 25e. CONTINUE — the floor is swept, the streak is kept (like the score)
    {
        const gs = makeGame()
        gs.wages = 4
        gs.stats.meat = 1
        gs.meatdrop = { x: 120, y: 203, vy: 0, landed: true, restY: 203, room: 0 }
        gs.phase = 'lost'; gs.end = { reason: 'time' }
        const cont = continueRun(gs)
        ok('CONTINUE sweeps the meat away — and the streak survives the death',
            cont && gs.meatdrop === null && gs.wages === 4 && gs.stats.meat === 1,
            `cont ${cont}, meat ${!!gs.meatdrop}, wages ${gs.wages}`)
    }

    // 25f. the hash sees the streak and the meat
    {
        const ha = makeGame()
        const hb = makeGame(); hb.wages = 1
        ok('the state hash sees the wage streak', stateHash(ha) !== stateHash(hb),
            `${stateHash(ha)} vs ${stateHash(hb)}`)
        const hc = makeGame()
        hc.meatdrop = { x: 100, y: 203, vy: 0, landed: true, restY: 203, room: 0 }
        ok('the state hash sees the meat on the floor', stateHash(ha) !== stateHash(hc),
            `${stateHash(ha)} vs ${stateHash(hc)}`)
        const hd = makeGame(); hd.stats.meat = 1
        ok('the state hash sees the meal banked', stateHash(ha) !== stateHash(hd),
            `${stateHash(ha)} vs ${stateHash(hd)}`)
    }

    // 25g. the knight's turn — the fourth wage lands west of the whole steel row
    {
        const gs = makeGame()
        gs.room = 1
        gs.hearts = 3
        gs.wages = 3
        gs.player.x = 100; gs.player.facing = 1
        gs.knight.x = 130; gs.knight.hp = 1; gs.knight.cooldown = 9999
        for (let i = 0; i < 40; i++) step(gs, { a: true })   // the full charge
        step(gs, { a: false })                               // the kill
        gs.player.x = 60          // out of every pickup window before the drops land
        for (let i = 0; i < 30; i++) { step(gs, {}); gs.events.length = 0 }
        const kx = gs.knight.x
        ok('the knight\'s fourth wage — the meat at the steel row\'s far west, −27, never stacked',
            gs.knight.hp === 0 && gs.wages === 4 && gs.coins.length === 0 &&
            !!gs.meatdrop && gs.meatdrop.landed && gs.meatdrop.room === 1 &&
            gs.meatdrop.y === 203 && Math.abs(gs.meatdrop.x - (kx - 27)) < 0.01 &&
            !!gs.axedrop && Math.abs(gs.axedrop.x - (kx - 9)) < 0.01 &&
            !!gs.crossdrop && Math.abs(gs.crossdrop.x - kx) < 0.01 &&
            !!gs.hwdrop && Math.abs(gs.hwdrop.x - (kx - 18)) < 0.01,
            `meat ${gs.meatdrop && gs.meatdrop.x.toFixed(2)}, knight x ${kx.toFixed(2)}`)
    }

    // 25h. the top's turn — the head's wage obeys the same law
    {
        const gs = makeGame()
        gs.room = 5
        for (const ac of gs.apex.candles) ac.alive = false
        const p = gs.player, g = gs.gorgons[0]
        p.x = 60; p.y = GROUND_Y; p.onGround = true; p.facing = 1; p.state = 'idle'; p.stateT = 0
        gs.gorgons[1].x = 234; gs.gorgons[1].dir = -1
        gs.hearts = 5
        gs.wages = 3
        // the head on its road, one toll from the fall: the staged dagger
        // geometry the scratch trace proved (phase 2.0, y≈182 near x≈98)
        g.x = 100; g.phase = 2.0; g.dir = -1; g.hp = 1; g.state = 'drift'
        g.y = 165 + 30 * Math.sin(2.0 + g.x * 0.05)
        step(gs, { down: true, a: true })
        step(gs, { down: false, a: false })
        for (let i = 0; i < 60 && g.state !== 'dead'; i++) step(gs, {})
        ok('the head\'s fourth wage — the meat falls where the head fell, −27 west',
            g.state === 'dead' && gs.wages === 4 && gs.score === 200 && gs.coins.length === 0 &&
            !!gs.meatdrop && gs.meatdrop.room === 5 &&
            Math.abs(gs.meatdrop.x - (g.x - 27)) < 0.01,
            `meat ${gs.meatdrop && gs.meatdrop.x.toFixed(2)}, head x ${g.x.toFixed(2)}, wages ${gs.wages}`)
    }
}

// ---------------------------------------------------------------- 26. the water's own air — the air lob (#12335)
// The flask's combo was not its own: ↓+B answered steel-first-then-flame, so
// a keeper carrying both could not reach the water until the axe was spent.
// The water's own air: a B-edge taken in a clean jump lobs the banked flask
// on the water's law — one heart, one charge, one bottle, the same flight and
// the same shatter-into-pillar — and the release needs no plant: the keeper
// keeps their arc, unlocked. The ground chain is untouched (22c still proves
// steel-first), and the autopilot's B-presses are all grounded-guarded, so
// the pinned ledger cannot move. Literal numbers throughout.
{
    // the shared setup: the Vigil floor, the bonewright down, the sconce's
    // candle lit but far above the flight lane — a keeper at x=60 facing east
    const airSetup = () => {
        const g = makeGame()
        g.hearts = 3
        g.hw = 2
        g.axe = 3
        g.glass = 0
        g.player.x = 60; g.player.facing = 1
        g.skeleton.hp = 0; g.skeleton.state = 'dead'; g.skeleton.deadT = 0
        return g
    }
    // jump, fly eight ticks, take the B-edge in the air
    const airLob = (g) => {
        step(g, { b: true, right: true })                    // B on the ground is the jump
        for (let i = 0; i < 8; i++) step(g, { b: false, right: true })
        step(g, { b: true, right: true })                    // B in the flight — the water's own air
    }

    // 26a. the burial is gone — the axe banked beside the water, the air lob
    // answers the WATER and leaves the steel alone: one heart, one charge,
    // one bottle on the water's launch, the keeper's arc untouched
    {
        const g = airSetup()
        airLob(g)
        ok('the air lob answers the water with the steel banked — the burial is gone',
            g.hearts === 2 && g.hw === 1 && g.stats.holy === 1 &&
            g.axe === 3 && g.paxes.length === 0 &&
            g.bottles.length === 1 &&
            Math.abs(g.bottles[0].x - 78.7) < 0.01 && Math.abs(g.bottles[0].y - 140.9) < 0.01 &&
            Math.abs(g.bottles[0].vy + 2.23) < 1e-9 && g.bottles[0].spin === 0.3 &&
            g.player.state === 'air' && Math.abs(g.player.vx - 0.9) < 1e-9 &&
            g.events.map((e) => e.t).join(',') === 'jump,hw',
            `hearts ${g.hearts}, hw ${g.hw}, axe ${g.axe}, bottle ${JSON.stringify(g.bottles[0])}, ` +
            `state ${g.player.state}, vx ${g.player.vx}`)
    }

    // 26b. the flight is the water's own — the ground takes it, the glass
    // breaks into the pillar, same tick, in its own hall
    {
        const g = airSetup()
        airLob(g)
        let shatterSeen = false
        for (let i = 1; g.bottles.length && i < 100; i++) {
            step(g, {})
            for (const e of g.events) if (e.t === 'shatter') shatterSeen = true
            g.events.length = 0
        }
        ok('the air lob flies the water\'s law — the ground takes it, the pillar kindles',
            g.bottles.length === 0 && shatterSeen && g.flames.length === 1 &&
            g.flames[0].room === 0 && g.flames[0].t === 149 &&
            Math.abs(g.flames[0].x - 195.7) < 0.01,
            `flame ${JSON.stringify(g.flames[0])}`)
    }

    // 26c. no water, no lob — the air stays dead, as it was
    {
        const g = airSetup()
        g.hw = 0
        step(g, { b: true })
        for (let i = 0; i < 8; i++) step(g, { b: false })
        step(g, { b: true })
        ok('no banked flask, no lob — the air stays dead',
            g.bottles.length === 0 && g.hearts === 3 && g.hw === 0 && g.stats.holy === 0 &&
            g.player.state === 'air',
            `bottles ${g.bottles.length}, hearts ${g.hearts}, state ${g.player.state}`)
    }

    // 26d. no hearts, no lob — the quiver's law holds in the air
    {
        const g = airSetup()
        g.hearts = 0
        step(g, { b: true })
        for (let i = 0; i < 8; i++) step(g, { b: false })
        step(g, { b: true })
        ok('no hearts, no lob — the air stays dead',
            g.bottles.length === 0 && g.hearts === 0 && g.hw === 2 && g.player.state === 'air',
            `bottles ${g.bottles.length}, hw ${g.hw}`)
    }

    // 26e. the exclusivity holds in the air — one flask in flight, one pillar
    // burning: the busy air stays dead, as the ground's does
    {
        const g = airSetup()
        g.bottles.push({ x: 100, y: 150, vx: 0, vy: 0, spin: 0 })
        step(g, { b: true })
        for (let i = 0; i < 8; i++) step(g, { b: false })
        step(g, { b: true })
        ok('a flask already in flight denies the lob — the exclusivity holds in the air',
            g.bottles.length === 1 && g.hearts === 3 && g.hw === 2,
            `bottles ${g.bottles.length}, hearts ${g.hearts}`)
    }
    {
        const g = airSetup()
        g.flames.push({ x: 100, t: 150, room: 0 })
        step(g, { b: true })
        for (let i = 0; i < 8; i++) step(g, { b: false })
        step(g, { b: true })
        ok('a pillar burning denies the lob — the exclusivity holds in the air',
            g.bottles.length === 0 && g.hearts === 3 && g.hw === 2 && g.flames.length === 1,
            `bottles ${g.bottles.length}, hearts ${g.hearts}, flames ${g.flames.length}`)
    }

    // 26f. the pose-locked air is dead — A in the flight is the charge, and
    // the charge is the commitment: B inside the held charge answers nothing,
    // as it never did
    {
        const g = airSetup()
        step(g, { b: true })                       // the jump
        step(g, { a: true })                       // A in the flight — the air charge
        step(g, { a: true, b: true })              // B inside the held charge — dead
        ok('the pose-locked air stays dead — the charge is the commitment',
            g.player.state === 'charge' &&
            g.bottles.length === 0 && g.hearts === 3 && g.hw === 2,
            `state ${g.player.state}, bottles ${g.bottles.length}`)
    }

    // 26g. CONTINUE sweeps the flying flask like any steel — the banked water
    // carries on, the floor is swept
    {
        const g = airSetup()
        airLob(g)
        g.phase = 'lost'; g.end = { reason: 'slain' }
        const cont = continueRun(g)
        ok('CONTINUE sweeps the flying flask — the banked water carries on',
            cont === true && g.bottles.length === 0 && g.flames.length === 0 && g.hw === 1,
            `continued ${cont}, bottles ${g.bottles.length}, hw ${g.hw}`)
    }

    // 26h. the hash sees the lob — the jump and the flight are both in the
    // hash like every state's
    {
        const g = airSetup()
        const before = stateHash(g)
        step(g, { b: true })
        for (let i = 0; i < 8; i++) step(g, { b: false })
        const mid = stateHash(g)
        step(g, { b: true })
        ok('the air lob moves the state hash — the flight is seen',
            mid !== before && stateHash(g) !== mid,
            `hash ${before} -> ${mid} -> ${stateHash(g)}`)
    }

    // 26i. the autopilot never presses B in the air — the air lob is dead
    // input to the proof and the demo alike, so the pinned ledger cannot move
    {
        const audit = (variant, cap) => {
            const g = makeGame()
            let airB = 0
            let ticks = 0
            while (!g.end && ticks < cap) {
                const inp = plan(g, variant)
                if (inp.b && !g.player.onGround) airB++
                step(g, inp)
                g.events.length = 0
                ticks++
            }
            return { airB, ticks, won: g.phase === 'won' }
        }
        const proof = audit(undefined, 9000)
        ok('the proof autopilot never presses B in the air — the ledger run is untouched',
            proof.airB === 0 && proof.won,
            `airB ${proof.airB}, ticks ${proof.ticks}, won ${proof.won}`)
        const demo = audit(1, 9000)
        ok('the attract demo never presses B in the air either',
            demo.airB === 0,
            `airB ${demo.airB}, ticks ${demo.ticks}`)
    }
}

// ---------------------------------------------------------------- mutants: prove the checks can fail
// NOTE: plant() refuses a dirty tree (#2047/#2049) — run --mutate only from a
// committed state.
if (process.argv.includes('--mutate')) {
    const CHILD = 'scripts/whipcandlecheck.mjs'
    const MUTANTS = [
        ['the roost never wakes — the swoop law dies', 'src/games/WhipAndCandle/sim.js',
            "if (b.cd <= 0 && p.state === 'whip' && p.whipT <= 2 && Math.abs(p.x - b.x) <= BAT_TRIGGER_X) {",
            "if (false && b.cd <= 0 && p.state === 'whip' && p.whipT <= 2 && Math.abs(p.x - b.x) <= BAT_TRIGGER_X) {"],
        ['the hover never holds — the cut-down window dies', 'src/games/WhipAndCandle/sim.js',
            'export const BAT_HOVER_TICKS = 24', 'export const BAT_HOVER_TICKS = 4'],
        ['the descent never swaps the hall', 'src/games/WhipAndCandle/sim.js', 'gs.room = gs.trans.to', 'gs.room = 0'],
        ['a heart banks from any hall', 'src/games/WhipAndCandle/sim.js', 'h.room === gs.room', 'true'],
        ['the crumble never ends the run', 'src/games/WhipAndCandle/sim.js', 'foe.deadT >= cfg.dead + WIN_HOLD', 'foe.deadT >= 999999'],
        ['lives are infinite', 'src/games/WhipAndCandle/sim.js', 'gs.lives--', 'gs.lives -= 0'],
        ['the candle never breaks', 'src/games/WhipAndCandle/sim.js', 'c.alive = false', 'c.alive = true'],
        ['the dagger never spends hearts', 'src/games/WhipAndCandle/sim.js', 'gs.hearts--', 'gs.hearts -= 0'],
        ['the pillar burns every tick, not per window', 'src/games/WhipAndCandle/sim.js', 'fl.t % BURN_EVERY === 0', 'fl.t % 1 === 0'],
        ['the flask never banks', 'src/games/WhipAndCandle/sim.js', 'gs.hw += HW_CHARGES', 'gs.hw += 0'],
        ['the pillar burns the wrong hall', 'src/games/WhipAndCandle/sim.js', 'fl.room === gs.room && ', ''],
        ['the throw never spends a charge', 'src/games/WhipAndCandle/sim.js', 'gs.hw--', 'gs.hw -= 0'],
        ['the flip never spends the glass', 'src/games/WhipAndCandle/sim.js', 'gs.glass--', 'gs.glass -= 0'],
        ['the hall never slows', 'src/games/WhipAndCandle/sim.js',
            'function hallHold(gs) { return gs.slowT > 0 && gs.tick % 2 === 0 }',
            'function hallHold(gs) { return false }'],
        // the demon beneath the crown's own laws (#8629, stage 1)
        ['the king\'s fall is death again — the demon never rises', 'src/games/WhipAndCandle/sim.js',
            "b.state = 'converge'; b.stateT = 0", "b.state = 'dead'; b.stateT = 0; b.deadT = 0"],
        ['the demon\'s body still rings — the inversion is dead', 'src/games/WhipAndCandle/sim.js',
            'if (b.phase === 3) {', 'if (b.phase === 99) {'],
        ['the volley re-aims at every beat — the triple is no longer one unit', 'src/games/WhipAndCandle/sim.js',
            'if (b.stateT === 13) fireFlame(gs, b.aimY)', 'if (b.stateT === 13) fireFlame(gs, p.y - 8)'],
        // the throne's own laws (slice 6)
        ['the crown is not the only weak point', 'src/games/WhipAndCandle/sim.js',
            "new Set(['emerge', 'windup', 'windup2', 'recover2'])",
            "new Set(['emerge', 'windup', 'windup2', 'recover2', 'stalk'])"],
        ['the fold-away is no longer the fixed table', 'src/games/WhipAndCandle/sim.js',
            'BOSS_TP = [70, 210, 120, 190, 90, 160]', 'BOSS_TP = [70, 211, 120, 190, 90, 160]'],
        ['the hidden stair ignores the iron flame', 'src/games/WhipAndCandle/sim.js',
            'input.right && !gs.ironCandle.alive', 'input.right && true'],
        // the throne's way back up (#8122)
        ['the throne room stays one-way', 'src/games/WhipAndCandle/sim.js',
            'gs.room === 2 && p.x <= RETURN_R2_X && input.left', 'false'],
        ['the stair up lands at the spawn, not the arch', 'src/games/WhipAndCandle/sim.js',
            'p.x = ROOM1_R2_RETURN_X', 'p.x = ROOM1_SPAWN_X'],
        ['the emerge grace never protects', 'src/games/WhipAndCandle/sim.js',
            'BOSS_EMERGE_GRACE = 8', 'BOSS_EMERGE_GRACE = 0'],
        ['the king never unveils', 'src/games/WhipAndCandle/sim.js',
            "b.state = 'unveil'; b.stateT = 0", "b.state = 'stalk'; b.stateT = 0"],
        ['the crumble never ends the throne', 'src/games/WhipAndCandle/sim.js',
            'b.deadT >= BOSS_DEAD + WIN_HOLD', 'b.deadT >= 999999'],
        ['the dash never locks its lean', 'src/games/WhipAndCandle/sim.js',
            'b.dashDir = b.facing', 'b.dashDir = -b.facing'],
        // the clock room's own law (slice 7)
        ['the clear never pays the clock back', 'src/games/WhipAndCandle/sim.js',
            'gs.timeLeft = Math.min(gs.timeLeft + CLOCK_CLEAR_TIME, TIME_LIMIT)',
            'gs.timeLeft = Math.min(gs.timeLeft + 0, TIME_LIMIT)'],
        // the orb's own law (stage 1 of #7904)
        ['the clock never arms the quiver', 'src/games/WhipAndCandle/sim.js',
            'gs.orb = ORB_VOLLEYS', 'gs.orb = 0'],
        ['the blessed quiver never spends a charge', 'src/games/WhipAndCandle/sim.js',
            'gs.orb--', 'gs.orb -= 0'],
        // the cross's own law (stage 2 of #7904)
        ['the knight\'s fall never arms the boomerang', 'src/games/WhipAndCandle/sim.js',
            'if (cfg.crossDrop) {', 'if (false) {'],
        ['the blessed cross never spends a charge', 'src/games/WhipAndCandle/sim.js',
            'gs.cross--', 'gs.cross -= 0'],
        ['the cross never comes home', 'src/games/WhipAndCandle/sim.js',
            'Math.abs(c.x - c.x0) < 3', 'Math.abs(c.x - c.x0) < 0'],
        ['the drop never banks', 'src/games/WhipAndCandle/sim.js',
            'gs.cross += CROSS_CHARGES', 'gs.cross += 0'],
        // the watch's own law (stage 3 of #7904)
        // #8787 reshaped the guard (one paren, `&& gs.timeLeft > 0` added) —
        // the anchor below is the current shape; the mutant still strips the
        // stopHold freeze and the 15c clock law kills it (299 hold ticks burn
        // exactly the raise tick, t0 - 1, never the full rate).
        ['the watch never freezes the torch clock', 'src/games/WhipAndCandle/sim.js',
            '!hallHold(gs) && !stopHold(gs) && gs.timeLeft > 0) gs.timeLeft--',
            '!hallHold(gs) && gs.timeLeft > 0) gs.timeLeft--'],
        ['the freeze never holds the living', 'src/games/WhipAndCandle/sim.js',
            'const held = stopHold(gs)', 'const held = false'],
        ['the Sovereign freezes too', 'src/games/WhipAndCandle/sim.js',
            'else if (gs.room === 2) stepBoss(gs)', 'else if (gs.room === 2 && !stopHold(gs)) stepBoss(gs)'],
        ['axes bite in the frozen air', 'src/games/WhipAndCandle/sim.js',
            'if (stopHold(gs)) { keep.push(ax); continue }', 'if (false) { keep.push(ax); continue }'],
        ['the bolts hang in the frozen air', 'src/games/WhipAndCandle/sim.js',
            'bo.x += bo.vx', 'bo.x += stopHold(gs) ? 0 : bo.vx'],
        ['the sconce never drops the watch', 'src/games/WhipAndCandle/sim.js',
            'gs.stopNiche.alive = false', 'gs.stopNiche.alive = true'],
        ['the banked watch never arrives', 'src/games/WhipAndCandle/sim.js',
            'gs.stop += STOP_CHARGES', 'gs.stop += 0'],
        ['the raise never spends a charge', 'src/games/WhipAndCandle/sim.js',
            'gs.stop--', 'gs.stop -= 0'],
        ['the freeze never ends', 'src/games/WhipAndCandle/sim.js',
            'gs.stopT--', 'gs.stopT -= 0'],
        ['a running freeze survives CONTINUE', 'src/games/WhipAndCandle/sim.js',
            'gs.stopT = 0', 'gs.stopT = 300'],
        // the squat's lash (#8070)
        ['the crouch-whip still stands up to swing', 'src/games/WhipAndCandle/sim.js',
            'p.low = !!(p.onGround && input.down && gs.hearts === 0)', 'p.low = false'],
        ['the low sweep rides at head height', 'src/games/WhipAndCandle/sim.js',
            'y0: p.whipLow ? p.y - 16 : p.y - 32', 'y0: p.y - 32'],
        ['the stance does not survive the lash', 'src/games/WhipAndCandle/sim.js',
            "p.state = p.onGround ? (p.whipLow && input.down ? 'crouch' : 'idle') : 'air'",
            "p.state = p.onGround ? 'idle' : 'air'"],
        // the corridor's own laws (#8135)
        ['the bone door never breaks', 'src/games/WhipAndCandle/sim.js',
            'gs.boneDoor.alive = false', 'gs.boneDoor.alive = true'],
        ['a pillar pays nothing', 'src/games/WhipAndCandle/sim.js',
            'gs.score += CORRIDOR_PILLAR_SCORE', 'gs.score += 0'],
        ['the cache never pays the hearts', 'src/games/WhipAndCandle/sim.js',
            'gs.hearts += CORRIDOR_CLEAR_HEARTS', 'gs.hearts += 0'],
        ['the corridor stays one-way', 'src/games/WhipAndCandle/sim.js',
            'gs.room === 4 && p.x >= ROOM4_EXIT_X && input.right', 'false'],
        ["the return lands at the hall's east edge", 'src/games/WhipAndCandle/sim.js',
            'gs.trans.to === 0 && gs.trans.from === 4', 'false'],
        ["the corridor's foe is out of the whip's reach", 'src/games/WhipAndCandle/sim.js',
            'gs.room === 2 ? gs.boss : gs.room === 4 ? gs.corridorFoe : null',
            'gs.room === 2 ? gs.boss : null'],
        ['the plan rewrites the hand in the corridor', 'src/games/WhipAndCandle/planner.js',
            'if (gs.room === 4) return inp', 'if (gs.room === 4) return { ...inp, left: !inp.left }'],
        // the axe's own law (stage 4 of #8127)
        ['the hurl never spends a charge', 'src/games/WhipAndCandle/sim.js',
            'gs.axe--', 'gs.axe -= 0'],
        ['the flight gate never holds', 'src/games/WhipAndCandle/sim.js',
            'gs.axe > 0 && gs.hearts > 0 && gs.paxes.length === 0',
            'gs.axe > 0 && gs.hearts > 0'],
        ['the axe drop survives CONTINUE', 'src/games/WhipAndCandle/sim.js',
            '    gs.stopdrop = null\n    gs.axedrop = null', '    gs.stopdrop = null'],
        ['the walls never kill the axe', 'src/games/WhipAndCandle/sim.js',
            '        ax.vy += PAXE_GRAV\n        ax.spin += 0.25\n        if (ax.x < WALL_L - 6 || ax.x > WALL_R + 6) continue',
            '        ax.vy += PAXE_GRAV\n        ax.spin += 0.25\n        if (false) continue'],
        // the keep's economy (stage 5 of #8127)
        ['the coin never pays', 'src/games/WhipAndCandle/sim.js',
            'gs.score += COIN_SCORE', 'gs.score += 0'],
        ["the bell pays the coin's wage", 'src/games/WhipAndCandle/sim.js',
            'gs.score += BELL_SCORE', 'gs.score += COIN_SCORE'],
        ["the ring's promise never holds", 'src/games/WhipAndCandle/sim.js',
            'if (p.ring && p.wound < 2)', 'if (false)'],
        ['the worn ring is lost on CONTINUE', 'src/games/WhipAndCandle/sim.js',
            '    gs.coins = []\n    gs.bell = null\n    gs.ringdrop = null',
            '    gs.coins = []\n    gs.bell = null\n    gs.ringdrop = null\n    p.ring = false'],
        ['the throne room keeps the shared bed', 'src/games/WhipAndCandle/sounds.js',
            "2: 'throne'", "2: 'underground'"],
        ['the clock room keeps the shared bed', 'src/games/WhipAndCandle/sounds.js',
            "3: 'clocktower'", "3: 'underground'"],
        // the cathedral top's own laws (#8629, stage 2)
        ['the climb answers ↑+A too — the utility hand is no longer separate', 'src/games/WhipAndCandle/sim.js',
            'input.up && !aHeld && !bHeld && p.x >= ASCEND_R5_X', 'input.up && p.x >= ASCEND_R5_X'],
        ['the top stays one-way — the west arch is no longer a door', 'src/games/WhipAndCandle/sim.js',
            'gs.room === 5 && p.x <= ROOM5_EXIT_X && input.left', 'false'],
        ['a stunned head still answers steel — the window is not the immunity', 'src/games/WhipAndCandle/sim.js',
            "g.state === 'drift' && g.hp > 0 &&", "g.state !== 'dead' && g.hp > 0 &&"],
        ['the vigil candle pays nothing', 'src/games/WhipAndCandle/sim.js',
            'gs.score += APEX_CANDLE_SCORE', 'gs.score += 0'],
        ["the clear never banks the keep's last hearts", 'src/games/WhipAndCandle/sim.js',
            'gs.hearts += APEX_CLEAR_HEARTS', 'gs.hearts += 0'],
        ["the head's height is a coin-flip, not the fixed road", 'src/games/WhipAndCandle/sim.js',
            '    g.y = GORGON_Y + GORGON_AMP * Math.sin(g.phase + g.x * GORGON_K)\n    const p = gs.player',
            '    g.y = GORGON_Y + GORGON_AMP * Math.sin(g.phase + g.x * GORGON_K + Math.random())\n    const p = gs.player'],
        ['the cathedral top keeps the shared bed', 'src/games/WhipAndCandle/sounds.js',
            "5: 'summit'", "5: 'underground'"],
        // the wage law's own turn (#12323)
        ['the head\'s wage never turns to meat', 'src/games/WhipAndCandle/sim.js',
            'if (gs.wages % MEAT_EVERY === 0) {\n            const mx = Math.max(WALL_L + 10, Math.min(WALL_R - 10, g.x - 27))',
            'if (false) {\n            const mx = Math.max(WALL_L + 10, Math.min(WALL_R - 10, g.x - 27))'],
        ['the hall\'s wage never turns to meat either', 'src/games/WhipAndCandle/sim.js',
            'if (gs.wages % MEAT_EVERY === 0) {\n                    const mx = Math.max(WALL_L + 10, Math.min(WALL_R - 10, foe.x - 27))',
            'if (false) {\n                    const mx = Math.max(WALL_L + 10, Math.min(WALL_R - 10, foe.x - 27))'],
        ['the meat never restores blood', 'src/games/WhipAndCandle/sim.js',
            'p.hp = Math.min(PLAYER_HP, p.hp + MEAT_HEAL)', 'p.hp = Math.min(PLAYER_HP, p.hp)'],
        ['the meat pays the coin\'s score', 'src/games/WhipAndCandle/sim.js',
            'gs.stats.meat++', 'gs.stats.meat++; gs.score += COIN_SCORE'],
        ['the meat survives CONTINUE — the floor is never swept', 'src/games/WhipAndCandle/sim.js',
            '    gs.coins = []\n    gs.bell = null\n    gs.ringdrop = null\n    gs.meatdrop = null',
            '    gs.coins = []\n    gs.bell = null\n    gs.ringdrop = null'],
        // the water's own air (#12335)
        ['the air lob fires without a banked flask', 'src/games/WhipAndCandle/sim.js',
            "p.state === 'air' && gs.hw > 0 && gs.hearts > 0",
            "p.state === 'air' && gs.hearts > 0"],
        ['the air lob answers with an empty quiver — the hearts gate is dead', 'src/games/WhipAndCandle/sim.js',
            "p.state === 'air' && gs.hw > 0 && gs.hearts > 0",
            "p.state === 'air' && gs.hw > 0"],
        ['the air lob hurls the steel instead — the water is not its own prize', 'src/games/WhipAndCandle/sim.js',
            '            throwHolyWaterAir(gs)', '            throwAxe(gs)'],
        ["the air lob zeroes the keeper's arc — the plant follows it into the air", 'src/games/WhipAndCandle/sim.js',
            'function throwHolyWaterAir(gs) {\n    gs.hearts--',
            'function throwHolyWaterAir(gs) {\n    gs.player.vx = 0\n    gs.hearts--'],
        ['the air lob locks the pose in flight', 'src/games/WhipAndCandle/sim.js',
            'function throwHolyWaterAir(gs) {\n    gs.hearts--',
            'function throwHolyWaterAir(gs) {\n    gs.player.state = \'throw\'\n    gs.hearts--'],
        ['the busy air never denies — the exclusivity dies in the air', 'src/games/WhipAndCandle/sim.js',
            'gs.bottles.length === 0 && gs.flames.length === 0) {\n            // the water\'s own air',
            'gs.bottles.length === 0) {\n            // the water\'s own air'],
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