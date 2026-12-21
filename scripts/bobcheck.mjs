// bobcheck — BUBBLE BOBBLE in plain Node, no browser.
//   geometry : all 100 generated levels audited with an INDEPENDENT walker
//              (this file's own reachability model, not the planner's graph):
//              door and every ground spawn reachable from the entry drop
//              BY JUMPS ALONE — no ladders exist, so the generator's
//              two-row jump chain floor->apex is re-walked, not trusted
//   walls    : the cave is boxed in — bubbles bounce off the thick side
//              walls, and a trapped bubble at the ceiling drifts along it
//   rules    : trap -> float -> pop pays BASE_PAY[kind]×CHAIN_LADDER by chain index; unpopped
//              traps release angry and reset the chain; E,X,T,E,N,D = EXTEND
//              1UP; LIGHTNING zaps every free enemy (Blubba survives it);
//              water turns floor walkers into snails (slow, still trappable);
//              red power breathes fire (flat 200 kills); the boss takes three
//              bubble hits; the door opens only when the roster is empty;
//              max-size bubbles block walking; platforms are one-way (jump
//              up through, drop down with down); a HURRY UP! warning leads
//              von Blubba, who is unkillable — even lightning; his speed is
//              the pinned chase law walkSpd < blubbaSpd < fastSpd (#7275),
//              and his chase is a pressure curve (#7382): speed climbs from
//              blubbaSpd toward a cap strictly inside the band on the stall
//              clock since arrival — stalling compounds, thinking never
//              feeds it; his timing is the pinned fairness law (#7288): every cave's
//              blubbaAt equals workBudget(roster, boss) — coverage over the
//              cave's work — and the HURRY UP! warn promises an escape: the
//              worst graph walk-to-door plus slack fits inside hurryTicks
//   win      : testbed clears level 100 -> end 'win'
//   pilot    : seed 0 clears >= 1 level within its lives (3 + the 20k 1up);
//              survives the lives-1 slack; the proven run's score equals its
//              event ledger and its deaths equal the lives played (#7153)
//   shop     : the inter-round shop pays in coins on a non-score event, buys
//              are optional (the census never buys), the shield absorbs one
//              hit with no death (#7378 bullet 1)
//   co-op    : two players drive without error and bank kills
//   determinism : same seed twice -> identical digest
// `-- --mutate` re-plants the fixed bugs in fresh child processes; each MUST die.

import { readFileSync, writeFileSync } from 'node:fs'
import { spawnSync } from 'node:child_process'
import { plant, pull } from './lib/mutateguard.mjs'

let fails = 0, passes = 0
const ok = (cond, name, detail = '') => {
    if (cond) { passes++; console.log(`  ok   ${name}`) }
    else { fails++; console.log(`  FAIL ${name}${detail ? ` — ${detail}` : ''}`) }
}

const L = await import('../src/games/BubbleBobble/levels.js')
const { CELL, COLS, W, H, FIELD_Y0, FLOOR_ROW, chainPay, CHAIN_PAY, CHAIN_LADDER, BASE_PAY, LEVEL_COUNT, isBossLevel } = L

async function fresh() {
    const sim = await import(`../src/games/BubbleBobble/sim.js?c=${Date.now()}${Math.random()}`)
    const planner = await import(`../src/games/BubbleBobble/planner.js?c=${Date.now()}${Math.random()}`)
    return { ...sim, plan: planner.plan, decide: planner.decide, floatPath: planner.floatPath }
}
const S = await fresh()
const { makeGame, step, CFG, floatPath } = S

// ---------------------------------------------------------------- geometry ----
// independent reachability: stand cells, walks, falls, 2-row jumps,
// drop-throughs (down) — written from the rules, not from planner.graphOf.
// No ladder edges: the arcade has no ladders, so a level is only as
// reachable as its jump chain.
console.log('geometry')
{
    const stand = (lv, r, c) => c >= 0 && c < COLS && (r === FLOOR_ROW || lv.platforms.some((p) => p.row === r && c >= p.c0 && c <= p.c1))
    let bad = 0
    for (let n = 0; n < LEVEL_COUNT; n++) {
        const lv = L.genLevel(n)
        const edges = (r, c) => {
            const out = []
            if (stand(lv, r, c + 1)) out.push([r, c + 1])
            if (stand(lv, r, c - 1)) out.push([r, c - 1])
            for (let r2 = r + 1; r2 <= FLOOR_ROW; r2++) if (stand(lv, r2, c)) { out.push([r2, c]); break }
            for (const dr of [-1, -2]) for (let dc = -2; dc <= 2; dc++) {
                if (stand(lv, r + dr, c + dc)) out.push([r + dr, c + dc])
            }
            return out
        }
        // entry falls to the first stand cell below
        let startR = lv.entry.row
        while (startR <= FLOOR_ROW && !stand(lv, startR, lv.entry.col)) startR++
        const seen = new Set()
        const q = [[Math.min(startR, FLOOR_ROW), lv.entry.col]]
        while (q.length) {
            const [r, c] = q.pop()
            const k = `${r},${c}`
            if (seen.has(k)) continue
            seen.add(k)
            for (const [r2, c2] of edges(r, c)) if (!seen.has(`${r2},${c2}`)) q.push([r2, c2])
        }
        const doorOk = seen.has(`${lv.door.row},${lv.door.col}`)
        const ground = lv.spawns.filter((s) => s.kind !== 'pulppul' && s.kind !== 'boss')
        const spawnOk = ground.every((s) => seen.has(`${s.row === FLOOR_ROW || !lv.platforms.some((p) => p.row === s.row && s.col >= p.c0 && s.col <= p.c1) ? FLOOR_ROW : s.row},${s.col}`))
        if (!doorOk || !spawnOk) { bad++; if (bad <= 3) console.log(`  level ${n + 1}: door ${doorOk} groundSpawns ${spawnOk}`) }
    }
    ok(bad === 0, 'all 100 levels: door + ground spawns reachable from entry', `${bad} levels failed`)
}

// ------------------------------------------------------------------ walls ----
console.log('walls')
{
    // the cave is boxed in: a bubble blown into the left wall bounces back
    const gs = makeGame(0)
    const P = platformOf(gs)
    rig(gs, P.row, 2, 8)
    gs.enemies[0].x = (12 + 0.5) * CELL // out of the bubble's road
    const p = gs.players[0]
    p.x = 100; p.dir = -1 // far enough that the bubble reaches the wall first
    step(gs, { fire: true })
    let bounced = false
    for (let i = 0; i < 120 && !bounced; i++) {
        step(gs, {})
        gs.events.length = 0
        const b = gs.bubbles[0]
        if (b && b.vx > 0 && b.x > 16) bounced = true
    }
    ok(bounced, 'a bubble bounces off the thick side wall and back into the field', gs.bubbles[0] ? `x=${gs.bubbles[0].x.toFixed(0)} vx=${gs.bubbles[0].vx.toFixed(2)}` : 'bubble gone')
}
{
    // a trapped bubble parked at the ceiling drifts along it (arcade style)
    const gs = makeGame(0)
    const P = platformOf(gs)
    rig(gs, P.row, 2, 8)
    trapOnce(gs)
    const b0 = gs.bubbles.find((b) => b.trapped)
    ok(!!b0, 'a trap formed for the ceiling test')
    b0.x = W / 2; b0.y = FIELD_Y0 + 18
    gs.players[0].x = 12
    let minX = Infinity, maxX = -Infinity, offCeiling = false
    for (let i = 0; i < 60; i++) {
        step(gs, {})
        gs.events.length = 0
        const b = gs.bubbles.find((x) => x.trapped)
        if (!b) break
        minX = Math.min(minX, b.x); maxX = Math.max(maxX, b.x)
        if (Math.abs(b.y - (FIELD_Y0 + 18)) > 1) offCeiling = true
    }
    ok(maxX - minX > 2 && !offCeiling, 'a trapped bubble at the ceiling drifts along it', `drift ${(maxX - minX).toFixed(1)}px in 60t`)
}
{
    // a water bubble rises and bounces off the ceiling instead of leaving the field
    const gs = makeGame(0)
    gs.lv = L.genLevel(30)
    gs.lv._g = null
    gs.door = { x: (gs.lv.door.col + 0.5) * CELL, y: FIELD_Y0 + gs.lv.door.row * CELL - 12, open: false }
    const p = gs.players[0]
    p.x = 60; p.y = H - 8; p.onGround = true; p.dir = 1; p.cool = 0
    gs.bubbles = []
    step(gs, { fire: true })
    let minY = Infinity, seen = false
    for (let i = 0; i < 120; i++) {
        step(gs, {})
        gs.events.length = 0
        for (const b of gs.bubbles) { seen = true; minY = Math.min(minY, b.y) }
    }
    ok(seen && minY >= FIELD_Y0 + 4, 'a water bubble bounces off the ceiling, never leaves the field', `minY=${seen ? minY.toFixed(0) : 'n/a'}`)
}

// ------------------------------------------------------------------- rules ----
console.log('rules')
const rowOf = (y) => Math.round((y - FIELD_Y0) / CELL)
function platformOf(gs) { return gs.lv.platforms.find((p) => p.c1 - p.c0 >= 4) }

function rig(gs, prow, pcol, ecol, kind = 'zenchan') {
    const p = gs.players[0]
    gs.lv.platforms.forEach((pl) => { if (pl.row === prow) { pl.c0 = 0; pl.c1 = COLS - 1 } })
    p.x = (pcol + 0.5) * CELL; p.y = FIELD_Y0 + prow * CELL - 8; p.vy = 0; p.onGround = true; p.dir = ecol > pcol ? 1 : -1
    gs.enemies = [{
        id: 900, kind, x: (ecol + 0.5) * CELL, y: FIELD_Y0 + prow * CELL - 8,
        dir: ecol > pcol ? -1 : 1, state: 'walk', trapT: 0, angry: false, snail: false,
        hp: 1, span: { row: prow, c0: 0, c1: COLS - 1 }, phase: 7, diveT: 0, home: { x: 0, y: 0 },
    }]
    // a parked dummy on a far row keeps the roster alive: an empty roster
    // opens the door and the level bonus contaminates every ledger
    gs.enemies.push({
        id: 902, kind: 'zenchan', x: (13 + 0.5) * CELL, y: FIELD_Y0 + (prow + 2) * CELL - 8,
        dir: 1, state: 'walk', trapT: 0, angry: false, snail: false, hp: 1,
        span: { row: prow + 2, c0: 12, c1: 13 }, phase: 3, diveT: 0, home: { x: 0, y: 0 },
    })
    gs.bubbles = []
    gs.items = []
    gs.blubbas = []
    gs.kills = 0
    gs.levelPhase = 'play'
    gs.door.open = false
    gs.players[0].invuln = 9999
}
function trapOnce(gs) {
    const dir = gs.players[0].dir > 0 ? { right: true } : { left: true }
    let trapped = false
    for (let i = 0; i < 200 && !trapped; i++) {
        step(gs, { ...dir, fire: i === 0 })
        trapped = gs.bubbles.some((b) => b.trapped)
        gs.events.length = 0
    }
    return trapped
}
function walkIntoAndPop(gs) {
    for (let i = 0; i < 260; i++) {
        const b = gs.bubbles.find((x) => x.trapped)
        if (!b) return true
        const p = gs.players[0]
        step(gs, { left: b.x < p.x - 2, right: b.x > p.x + 2, up: b.y < p.y - 12 })
        gs.events.length = 0
    }
    return false
}
{
    const gs = makeGame(0)
    const P = platformOf(gs)
    rig(gs, P.row, 2, 8)
    ok(trapOnce(gs), 'a walking enemy into a bubble gets TRAPPED')
    const before = gs.score
    ok(walkIntoAndPop(gs), 'the player pops the trapped bubble by touching it')
    const got = gs.score - before
    ok(got === CHAIN_PAY[0], `first pop pays ${CHAIN_PAY[0]}`, `got ${got}`)
    rig(gs, P.row, 2, 8)
    ok(trapOnce(gs), 'second trap')
    const before2 = gs.score
    ok(walkIntoAndPop(gs), 'second pop')
    ok(gs.score - before2 === CHAIN_PAY[1], `chain-2 pop pays ${CHAIN_PAY[1]} (chain ledger escalates)`, `got ${gs.score - before2}`)
}
{
    // #7224: per-enemy pay — the arcade's real table is per-enemy, so ours is:
    // a tougher family pays more at the same chain step.
    const gs = makeGame(0)
    const P = platformOf(gs)
    rig(gs, P.row, 2, 8, 'pulppul')
    gs.chain = 0 // rig keeps the chain on purpose (the block above leans on it)
    ok(trapOnce(gs), 'a pulppul gets TRAPPED')
    const before = gs.score
    ok(walkIntoAndPop(gs), 'the player pops the trapped pulppul')
    ok(gs.score - before === BASE_PAY.pulppul * CHAIN_LADDER[0], `pulppul pop pays ${BASE_PAY.pulppul * CHAIN_LADDER[0]} (base × ladder)`, `got ${gs.score - before}`)
    rig(gs, P.row, 2, 8, 'tongling')
    gs.chain = 0
    ok(trapOnce(gs), 'a tongling gets TRAPPED')
    // The chase lands the pilot ON the bubble: a chain<4 pop always drops a
    // fruit at the enemy's spot (releaseDrop), and a same-tick pickup pays it
    // too (#7607 stage 8 — the old wobble phase chased from slightly off, so
    // the pickup never landed on the pop tick; under the cave-clock law the
    // chase arrives exactly on the bubble and the drop is the norm). The pay
    // table is the pop event's pts; the score delta is the pop plus the
    // standing pickup — the ledger, not the table.
    const before2 = gs.score
    let popPts = 0, dropPts = 0, popped = false
    for (let i = 0; i < 260; i++) {
        const b = gs.bubbles.find((x) => x.trapped)
        if (!b) { popped = true; break }
        const p = gs.players[0]
        step(gs, { left: b.x < p.x - 2, right: b.x > p.x + 2, up: b.y < p.y - 12 })
        for (const ev of gs.events) {
            if (ev.type === 'pop') popPts += ev.pts
            else if (ev.pts && ev.type !== 'score') dropPts += ev.pts
        }
        gs.events.length = 0
    }
    ok(popped, 'the player pops the trapped tongling')
    ok(popPts === BASE_PAY.tongling * CHAIN_LADDER[0], `tongling pop pays ${BASE_PAY.tongling * CHAIN_LADDER[0]} (base × ladder)`, `popPts=${popPts}`)
    ok(gs.score - before2 === popPts + dropPts, 'the delta is the pop plus the same-tick drop pickup (the ledger, not the table)', `delta=${gs.score - before2} pop=${popPts} drop=${dropPts}`)
    ok(chainPay(5, BASE_PAY.pulppul) === 2000 && chainPay(5, BASE_PAY.tongling) === 3000 && chainPay(5, BASE_PAY.gouyu) === 1500, 'the ladder scales the per-enemy base (chain-6: 1500 / 2000 / 3000)')
}
// The hatch loop (#9484): trap -> pop -> baby -> item is the arcade's
// signature. A popped adult leaves its baby at the pop spot — a FRESH id
// (the pop proof's "roster lost it" law holds), the baby falls to the
// surface below by the item's own gravity law, is re-trappable, and its
// pop pays a fixed bounty plus a guaranteed fruit; no second stage hatches.
{
    const gs = makeGame(0)
    const P = platformOf(gs)
    rig(gs, P.row, 2, 8, 'zenchan')
    ok(trapOnce(gs), 'the adult zenchan gets TRAPPED')
    ok(walkIntoAndPop(gs), 'the player pops the trapped zenchan')
    ok(!gs.enemies.some((e) => e.id === 900), 'the popped adult left the roster (the pop-proof law)')
    const baby = gs.enemies.find((e) => e.baby)
    ok(!!baby && baby.kind === 'zenchan', 'the pop hatched a zenchan baby')
    ok(!!baby && baby.id !== 900, 'the baby is a fresh enemy, not the adult reborn')
    // the fall: gravity to the surface below, then the landing span
    let landed = false
    for (let i = 0; i < 300 && !landed; i++) { step(gs, {}); landed = !baby.falling }
    ok(landed && !!baby.span, 'the baby fell to a surface and took its landing span')
    // re-trap the baby and pop it: fixed bounty + guaranteed fruit, no hatch
    baby.state = 'trap'; baby.trapT = 0
    gs.bubbles.push({ id: 950, kind: 'bubble', owner: 0, x: baby.x, y: baby.y, vx: 0, vy: 0, r: 8, max: CFG.bubbleMax, life: 200, letter: null, trapped: baby.id, hitIds: null, wob: 1 })
    gs.players[0].x = baby.x; gs.players[0].y = baby.y; gs.players[0].vy = 0
    gs.events.length = 0
    step(gs, {})
    const bpop = gs.events.find((e) => e.type === 'babyPop')
    ok(!!bpop && bpop.pts === CFG.babyPay, `the baby pop pays the fixed bounty (${CFG.babyPay})`, `bpop=${JSON.stringify(bpop)}`)
    ok(!gs.enemies.some((e) => e.baby), 'the baby is gone — no second stage hatches')
    const fruit = gs.items.find((it) => it.kind === 'fruit') || gs.events.find((e) => e.type === 'fruit')
    ok(!!fruit, 'the baby pop always drops a fruit (the generous dropper)')
}
{
    // flame burns clean (#9484): a flame-popped trap leaves no baby — the
    // fire is the power fantasy, the bubble is the economy
    const gs = makeGame(0)
    const P = platformOf(gs)
    rig(gs, P.row, 2, 8, 'zenchan')
    ok(trapOnce(gs), 'the adult gets TRAPPED for the flame test')
    const bb = gs.bubbles.find((x) => x.trapped)
    ok(!!bb, 'the trap bubble exists')
    gs.bubbles.push({ id: 951, kind: 'flame', owner: 0, x: bb.x, y: bb.y, vx: 0, vy: 0, r: 7, max: 10, life: 40, letter: null, trapped: null, hitIds: [] })
    gs.events.length = 0
    step(gs, {})
    ok(gs.events.some((e) => e.type === 'flameKill'), 'the flame pops the trapped bubble')
    ok(!gs.enemies.some((e) => e.baby), 'flame burns clean — no baby hatches')
}
{
    const gs = makeGame(0)
    const P = platformOf(gs)
    rig(gs, P.row, 2, 8)
    trapOnce(gs)
    let escaped = null
    for (let i = 0; i < CFG.escapeTicks + 60 && !escaped; i++) {
        gs.players[0].x = 20
        step(gs, {})
        escaped = gs.events.find((e) => e.type === 'escape')
        gs.events.length = 0
    }
    ok(!!escaped && gs.enemies[0].angry && gs.chain === 0, 'un-popped trap releases the enemy ANGRY and resets the chain')
}
{
    // The rage burst ends BY LAW (#7335): a freed enemy is angry for
    // angryTicks, then cools with exactly one calm event — the escape economy's
    // promise that a freed enemy is a TEMPORARY threat, not a permanent one
    // (permanent anger made every escape compound past Blubba's arrival). Pin
    // both ends of the window: still-angry 30t in (an instant-cool mutant
    // trips this) and the single calm at the deadline (a never-cool mutant
    // trips this). The loop bound is independent of angryTicks so a giant
    // angryTicks mutant fails fast instead of hanging the suite; rig's invuln
    // keeps the player alive through the angry phase.
    const gs = makeGame(0)
    const P = platformOf(gs)
    rig(gs, P.row, 2, 8)
    trapOnce(gs)
    const window = CFG.escapeTicks + 360
    let escapeTick = -1, calms = 0, angryAt30 = null, calmAt = -1
    for (let i = 0; i < window; i++) {
        gs.players[0].x = 20
        step(gs, {})
        for (const e of gs.events) {
            if (e.type === 'escape') escapeTick = gs.tick
            if (e.type === 'calm' && e.id === 900) { calms++; if (calmAt < 0) calmAt = gs.tick }
        }
        gs.events.length = 0
        const freed = gs.enemies.find((e) => e.id === 900)
        if (escapeTick >= 0 && gs.tick === escapeTick + 30) angryAt30 = freed.angry
    }
    ok(escapeTick >= 0, 'the rig escapes (the burst pin is not vacuous)', `escapeTick=${escapeTick}`)
    ok(angryAt30 === true, 'a freed enemy is still angry 30t into the burst', `angryAt30=${angryAt30}`)
    ok(calmAt >= 0 && calmAt <= escapeTick + CFG.angryTicks + 2, 'the burst cools by its deadline', `calmAt=${calmAt} deadline=${escapeTick + CFG.angryTicks + 2}`)
    ok(calms === 1, 'exactly one calm event per freed enemy', `calms=${calms}`)
}
{
    // max-size bubbles block the walk; small ones pass
    const gs = makeGame(0)
    const P = platformOf(gs)
    rig(gs, P.row, 2, 12)
    gs.bubbles = [{ id: 1, kind: 'bubble', owner: 1, x: (6 + 0.5) * CELL, y: FIELD_Y0 + P.row * CELL - 8, vx: 0, vy: 0, r: CFG.bubbleMax, max: CFG.bubbleMax, life: 200, letter: null, trapped: null, hitIds: null }]
    for (let i = 0; i < 60; i++) { step(gs, { right: true }); gs.events.length = 0 }
    ok(gs.players[0].x < 6 * CELL, 'a max-size bubble blocks the walk', `stopped at ${gs.players[0].x.toFixed(0)}`)
    const g2 = makeGame(0)
    rig(g2, P.row, 2, 12)
    g2.bubbles = [{ id: 1, kind: 'bubble', owner: 1, x: (6 + 0.5) * CELL, y: FIELD_Y0 + P.row * CELL - 8, vx: 0, vy: 0, r: 5, max: CFG.bubbleMax, life: 200, letter: null, trapped: null, hitIds: null }]
    for (let i = 0; i < 60; i++) { step(g2, { right: true }); g2.events.length = 0 }
    ok(g2.players[0].x > 6 * CELL, 'a small bubble does not block', `passed to ${g2.players[0].x.toFixed(0)}`)
}
{
    // bubble schedule carries the EXTEND letters in order…
    const gs = makeGame(0)
    const P = platformOf(gs)
    rig(gs, P.row, 2, 8)
    gs.bubbleSeq = 2
    step(gs, { right: true, fire: true })
    const lb = gs.bubbles.find((b) => b.letter)
    ok(!!lb && lb.letter === 'E', 'every 7th bubble carries the next EXTEND letter (E first)', lb ? lb.letter : 'none')
    // …and collecting all six pays the 1UP
    let got = 0
    let extended = false
    for (let round = 0; round < 6; round++) {
        gs.items.push({ id: 60 + round, kind: 'letter', ch: L.LETTERS[round], x: gs.players[0].x, y: gs.players[0].y, vy: 0, life: 100, grounded: true })
        for (let i = 0; i < 20 && !extended; i++) {
            step(gs, {})
            if (gs.events.some((e) => e.type === 'letter')) got++
            if (gs.events.some((e) => e.type === 'extend')) extended = true
            gs.events.length = 0
        }
    }
    ok(got === 6 && extended && gs.lives === 4, 'E,X,T,E,N,D -> EXTEND -> +1 life', `letters=${got} lives=${gs.lives}`)
}
{
    // LIGHTNING zaps all free enemies — but never Blubba
    const gs = makeGame(0)
    const P = platformOf(gs)
    rig(gs, P.row, 2, 8)
    gs.enemies.push({ id: 901, kind: 'zenchan', x: 30, y: FIELD_Y0 + P.row * CELL - 8, dir: 1, state: 'walk', trapT: 0, angry: false, snail: false, hp: 1, span: { row: P.row, c0: 0, c1: COLS - 1 }, phase: 3, diveT: 0, home: { x: 0, y: 0 } })
    gs.blubbas = [{ id: 999, x: 40, y: 40 }]
    gs.chain = 8
    trapOnce(gs)
    walkIntoAndPop(gs)
    ok(gs.items.some((it) => it.kind === 'lightning'), 'chain 9 drops LIGHTNING')
    const it = gs.items.find((x) => x.kind === 'lightning')
    gs.enemies[0].x = 240
    for (let i = 0; i < 80 && gs.items.some((x) => x.kind === 'lightning'); i++) {
        const p = gs.players[0]
        const cur = gs.items.find((x) => x.kind === 'lightning')
        if (cur) { p.x = cur.x; p.y = cur.y }
        step(gs, {})
        gs.events.length = 0
    }
    ok(gs.enemies.length === 0 && gs.blubbas.length === 1, 'LIGHTNING zaps every free enemy — Blubba survives it', `en ${gs.enemies.length} blubba ${gs.blubbas.length}`)
}
{
    // water -> snail on a wet theme (SEA FLOOR starts at level index 30)
    const gs = makeGame(0)
    gs.lv = L.genLevel(30)
    gs.lv._g = null
    gs.door = { x: (gs.lv.door.col + 0.5) * CELL, y: FIELD_Y0 + gs.lv.door.row * CELL - 12, open: false }
    gs.enemies = gs.lv.spawns.map((s, i) => {
        const col = s.col
        return { id: 800 + i, kind: s.kind === 'boss' ? 'zenchan' : s.kind, x: (col + 0.5) * CELL, y: s.kind === 'pulppul' ? FIELD_Y0 + s.row * CELL : H - 8, dir: 1, state: s.kind === 'pulppul' ? 'float' : 'walk', trapT: 0, angry: false, snail: false, hp: 1, span: { row: FLOOR_ROW, c0: 0, c1: COLS - 1 }, phase: i * 9, diveT: 0, home: { x: 0, y: 0 } }
    })
    step(gs, {})
    const walkers = gs.enemies.filter((e) => e.state === 'walk')
    // The gouyu (#8713) is the rule's one named exception — every OTHER floor
    // walker wears the shell in the shallows (L31's roster carries two).
    const shelled = walkers.filter((e) => e.kind !== 'gouyu')
    ok(walkers.length > 0 && shelled.length > 0 && shelled.every((e) => e.snail), 'floor walkers in water become SNAILS — every kind but the gouyu')
    const x0 = shelled[0].x
    for (let i = 0; i < 30; i++) { shelled[0].x = x0; step(gs, {}); gs.events.length = 0 }
    ok(Math.abs(shelled[0].x - x0) < 12, 'snails crawl slowly', `moved ${(shelled[0].x - x0).toFixed(1)}px in 30t`)
    // trappable
    const p = gs.players[0]
    p.x = x0 - 40; p.y = H - 8; p.onGround = true
    let trapped = false
    for (let i = 0; i < 200 && !trapped; i++) { step(gs, { right: true, fire: i === 0 }); trapped = gs.bubbles.some((b) => b.trapped); gs.events.length = 0 }
    ok(trapped, 'a snail can still be trapped')
}
{
    // The gouyu's law, measured (#8713): the snail rule's one named exception.
    // In a wet cave the gouyu walks the shallows at its full 0.55 patrol while
    // the zenchan rigged beside it wears the shell at 0.3. No charge, no hunt,
    // no pause — every planner site prices it through the ternary default, so
    // the exception is a sim line, not a planner war (#7738's lesson).
    const gs = makeGame(0)
    let wet = null
    for (let lv = 30; lv < 40 && !wet; lv++) { const l = L.genLevel(lv); if (l.water) wet = l }
    gs.lv = wet
    gs.lv._g = null
    gs.enemies = [
        { id: 910, kind: 'gouyu', x: 8 * CELL, y: H - 8, dir: 1, state: 'walk', trapT: 0, angry: false, snail: false, hp: 1, span: { row: FLOOR_ROW, c0: 0, c1: COLS - 1 }, phase: 0, diveT: 0, home: { x: 8 * CELL, y: H - 8 } },
        { id: 911, kind: 'zenchan', x: 8 * CELL, y: H - 8, dir: 1, state: 'walk', trapT: 0, angry: false, snail: false, hp: 1, span: { row: FLOOR_ROW, c0: 0, c1: COLS - 1 }, phase: 0, diveT: 0, home: { x: 8 * CELL, y: H - 8 } },
    ]
    gs.bubbles = []
    gs.items = []
    gs.blubbas = []
    gs.players[0].invuln = 9999
    gs.players[0].x = 2.5 * CELL
    for (let t = 0; t < 30; t++) { step(gs, {}); gs.events.length = 0 }
    const g = gs.enemies.find((e) => e.id === 910)
    const z = gs.enemies.find((e) => e.id === 911)
    ok(!g.snail && g.state === 'walk' && Math.abs(g.x - 8 * CELL - 16.5) < 1.5,
        `the wet gouyu never slows: 0.55/tick through the shallows (moved ${(g.x - 8 * CELL).toFixed(1)}px in 30t)`,
        `snail=${g.snail} state=${g.state}`)
    ok(z.snail && Math.abs(z.x - 8 * CELL - 9) < 1.5,
        `the zenchan beside it does: 0.3/tick under the shell (moved ${(z.x - 8 * CELL).toFixed(1)}px in 30t)`,
        `snail=${z.snail}`)
}
{
    // fire power
    const gs = makeGame(0)
    const P = platformOf(gs)
    rig(gs, P.row, 2, 8)
    gs.players[0].power = 'red'
    const before = gs.score
    let killed = false
    for (let i = 0; i < 120 && !killed; i++) {
        step(gs, { right: true, fire: i === 0 })
        killed = gs.events.some((e) => e.type === 'flameKill')
        gs.events.length = 0
    }
    ok(killed && gs.score - before === CFG.flamePts, `red power breathes fire for a flat ${CFG.flamePts}`, `got ${gs.score - before}`)
}
{
    // boss: three bubble hits
    const gs = makeGame(0)
    gs.lv = L.genLevel(19)
    gs.lv._g = null
    gs.door = { x: (gs.lv.door.col + 0.5) * CELL, y: FIELD_Y0 + gs.lv.door.row * CELL - 12, open: false }
    gs.enemies = gs.lv.spawns.filter((s) => s.kind === 'boss').map((s, i) => ({ id: 700 + i, kind: 'boss', x: (s.col + 0.5) * CELL, y: FIELD_Y0 + s.row * CELL, dir: 1, state: 'boss', trapT: 0, angry: false, snail: false, hp: 3, span: null, phase: 0, diveT: 0, home: { x: 0, y: 0 } }))
    ok(gs.enemies.length === 1 && isBossLevel(19), 'every 20th level carries a boss (level 20)')
    let hits = 0, killedev = false
    for (let i = 0; i < 900 && !killedev; i++) {
        const p = gs.players[0]
        const boss = gs.enemies[0]
        if (boss) {
            p.x = boss.x; p.y = Math.max(FIELD_Y0 + 24, boss.y + 20)
            p.invuln = 999
            gs.bubbles = []
            // a full bubble dead on the boss — the hit rule, not the layout
            if (i % 15 === 0) gs.bubbles.push({ id: 9500 + i, kind: 'bubble', owner: 1, x: boss.x, y: boss.y, vx: 0, vy: 0, r: CFG.bubbleMax, max: CFG.bubbleMax, life: 14, letter: null, trapped: null, hitIds: null })
        }
        step(gs, {})
        hits += gs.events.filter((e) => e.type === 'bossHit').length
        killedev = gs.events.some((e) => e.type === 'bossKill')
        gs.events.length = 0
    }
    ok(hits >= 3 && killedev && gs.score >= L.BOSS_POINTS, 'the boss dies to three bubble hits and pays BIG', `hits=${hits}`)
}
{
    // Blubba: a HURRY UP! warning leads his arrival; nothing kills him
    const gs = makeGame(0)
    gs.lives = 9
    const p = gs.players[0]
    p.invuln = 999999
    gs.lingerT = gs.lv.blubbaAt - CFG.hurryTicks - 1
    step(gs, {})
    ok(gs.events.some((e) => e.type === 'blubbaWarn') && gs.blubbas.length === 0, 'HURRY UP! flashes while Blubba is still off screen')
    let arrived = null
    for (let i = 0; i < CFG.hurryTicks + 10; i++) {
        step(gs, {})
        if (arrived === null && gs.events.some((e) => e.type === 'blubba')) arrived = gs.lingerT
        gs.events.length = 0
    }
    ok(gs.blubbas.length === 1 && arrived === gs.lv.blubbaAt, 'von Blubba arrives exactly when the level timer runs out', `arrived ${arrived} vs ${gs.lv.blubbaAt}`)
    gs.items = [{ id: 5, kind: 'lightning', x: p.x, y: p.y, vy: 0, life: 100, grounded: true }]
    step(gs, {})
    ok(gs.blubbas.length === 1 && !gs.events.some((e) => e.type === 'blubbaGone'), 'Blubba is unkillable — even lightning leaves him on screen')
}
{
    // Blubba's clock runs against STALLING, never thinking: a live chain — a
    // trapped bubble waiting for a pop — pauses it. A stale chain counter or
    // an empty airspace is not a chain and never pauses the rush.
    const gs = makeGame(0)
    gs.lives = 9
    gs.lingerT = gs.lv.blubbaAt - 1 // one tick from arrival
    const e = gs.enemies.find((x) => x.state !== 'trap')
    e.state = 'trap'
    e.trapT = 0
    gs.bubbles.push({ id: gs._nextId++, kind: 'water', owner: 0, x: e.x, y: e.y, vx: 0, vy: 0, r: 10, max: CFG.bubbleMax, life: 60, letter: null, trapped: e.id, hitIds: [] })
    step(gs, {})
    ok(gs.lingerT === gs.lv.blubbaAt - 1, 'the clock never advances while a chain is live', `linger ${gs.lingerT}`)
    ok(!gs.events.some((ev) => ev.type === 'blubbaWarn' || ev.type === 'blubba') && gs.blubbas.length === 0, 'no HURRY UP! / arrival while the chain is live')
    gs.bubbles = gs.bubbles.filter((b) => !b.trapped)
    e.state = 'walk'
    e.angry = true
    gs.chain = 0
    step(gs, {})
    ok(gs.events.some((ev) => ev.type === 'blubba') && gs.blubbas.length === 1, 'the rush arrives once the clock is permitted to run', `linger ${gs.lingerT} blubbas ${gs.blubbas.length}`)
}
{
    // Blubba timing law (#7288), half 1 — COVERAGE. The old ramp
    // (max(2400, 5400 - level*30)) shrank the budget 5400 -> 2430 while the
    // cave's work grew (roster 6 -> 14; honest cost-per-enemy 94 -> 679):
    // Blubba landed MID-CLEAR and mortal play died from cave 6 on. (#7290
    // first retired the ramp with a flat 900/enemy; this law measures the
    // constant and adds the boss allowance.) Now every blubbaAt is
    // workBudget(roster, boss): budget >= work x 1.5 headroom
    // over the worst measured cost-per-enemy (BLUBBA_CPE_MAX 700). The boss
    // counts as BLUBBA_BOSS_UNITS trap cycles (bossHp is pinned at 3 hits).
    let covBad = null
    for (let i = 0; i < LEVEL_COUNT; i++) {
        const lv = L.genLevel(i)
        if (lv.blubbaAt !== L.workBudget(lv.roster, L.isBossLevel(i))) covBad = `cave ${i + 1}: ${lv.blubbaAt} vs ${L.workBudget(lv.roster, L.isBossLevel(i))}`
    }
    ok(covBad === null, 'every cave budgets Blubba by the coverage law', covBad || '')
    ok(L.genLevel(0).blubbaAt === 7350, 'cave 1 (hand-laid, 7 spawns) budgets 7350', String(L.genLevel(0).blubbaAt))
    ok(L.genLevel(11).blubbaAt === 6300, 'cave 12 (generated, roster 6) budgets 6300', String(L.genLevel(11).blubbaAt))
    ok(L.genLevel(19).blubbaAt === 9450, 'boss cave 20 counts the boss as 3 trap cycles -> 9450', String(L.genLevel(19).blubbaAt))
    ok(L.genLevel(LEVEL_COUNT - 1).blubbaAt === 16800, 'cave 100 (boss, roster 14) budgets 16 units -> 16800', String(L.genLevel(LEVEL_COUNT - 1).blubbaAt))
}
{
    // Blubba timing law (#7288), half 2 — THE ESCAPE PROMISE. The HURRY UP!
    // warn leads Blubba by CFG.hurryTicks; for the warn to be a promise, every
    // stand cell must reach the (open) door before Blubba can spawn. W =
    // Dijkstra over the planner's own jump/fall graph, physics-priced hops —
    // upper bounds on true time: walk 16px @ 1.1 -> 15t, fall <= 2 rows ->
    // 20t, jump-up 1-2 rows -> 40t. Law: worst W + SAFETY <= hurryTicks.
    // Measured worst W = 265 (caves 45/51/78 floor corners) -> law value 300.
    // The graph abstraction is the pilot's own; the sim-level escape itself is
    // exercised by the pilot pins above.
    const SAFETY = 30
    const P = await import('../src/games/BubbleBobble/planner.js')
    const hopCost = (a, b) => {
        const ra = Math.floor(a / 100), rb = Math.floor(b / 100)
        if (rb > ra) return 20 // one-way fall, <= 2 rows
        if (rb < ra) return 40 // jump up 1-2 rows
        return 15              // walk one cell
    }
    let worstW = 0, worstAt = '', unreachable = ''
    for (let i = 0; i < LEVEL_COUNT; i++) {
        const lv = L.genLevel(i)
        const g = P.graphOf(lv)
        const rev = new Map() // reverse edges: time FROM each cell TO the door
        for (const [a, set] of g.edges) for (const b of set) {
            if (!rev.has(b)) rev.set(b, [])
            rev.get(b).push([a, hopCost(a, b)])
        }
        const src = g.key(lv.door.row, lv.door.col)
        const dist = new Map([[src, 0]])
        const done = new Set()
        for (;;) {
            let u = null, best = Infinity
            for (const [k, d] of dist) if (!done.has(k) && d < best) { best = d; u = k }
            if (u === null) break
            done.add(u)
            for (const [v, c] of rev.get(u) || []) {
                const nd = best + c
                if (nd < (dist.get(v) ?? Infinity)) dist.set(v, nd)
            }
        }
        if (dist.size < g.edges.size && !unreachable) unreachable = `cave ${i + 1}: ${g.edges.size - dist.size} cells`
        let w = 0
        for (const [, d] of dist) if (d > w) w = d
        if (w > worstW) { worstW = w; worstAt = `cave ${i + 1}` }
    }
    ok(unreachable === '', 'every stand cell can reach the door on the pilot graph', unreachable)
    ok(worstW === 265, 'the law constant is measured: worst door walk is 265t', `maxW ${worstW} at ${worstAt}`)
    ok(worstW + SAFETY <= CFG.hurryTicks, 'the HURRY UP! warn promises an escape that beats Blubba', `maxW ${worstW} + ${SAFETY} vs hurryTicks ${CFG.hurryTicks}`)
}
{
    // door discipline + the win path at level 100
    const gs = makeGame(0)
    gs.lives = 9
    step(gs, {})
    ok(!gs.door.open, 'the door stays shut while the roster lives')
    gs.level = LEVEL_COUNT - 1
    gs.lv = L.genLevel(LEVEL_COUNT - 1)
    gs.lv._g = null
    gs.door = { x: (gs.lv.door.col + 0.5) * CELL, y: FIELD_Y0 + gs.lv.door.row * CELL - 12, open: false }
    gs.enemies = []
    step(gs, {})
    ok(gs.door.open, 'the door OPENS when the roster is dead')
    gs.players[0].x = gs.door.x; gs.players[0].y = gs.door.y
    step(gs, {})
    ok(gs.levelPhase === 'clear', 'walking into the open door clears the level')
    for (let i = 0; i < CFG.clearPause + 2 && !gs.end; i++) { step(gs, {}); gs.events.length = 0 }
    ok(gs.end === 'win', 'clearing level 100 ends the game — WIN')
}
{
    // one-way platforms + drop-through, on a built two-row testbed
    const gs = makeGame(0)
    gs.lives = 9
    gs.lv = L.genLevel(0)
    gs.lv._g = null
    gs.lv.platforms = [{ row: 6, c0: 2, c1: 12 }, { row: 8, c0: 2, c1: 12 }]
    gs.bubbles = []
    gs.players[0].invuln = 9999
    gs.door.open = false
    const p = gs.players[0]
    p.x = (7 + 0.5) * CELL; p.y = FIELD_Y0 + 8 * CELL - 8; p.vy = 0; p.onGround = true; p.dropT = 0
    for (let i = 0; i < 40; i++) { step(gs, { up: i < 6 }); gs.events.length = 0 }
    for (let i = 0; i < 60; i++) { step(gs, {}); gs.events.length = 0 }
    const landedTop = Math.abs(p.y - (FIELD_Y0 + 6 * CELL - 8)) < 2
    ok(landedTop, 'jump UP through a one-way platform and land on its top', `y=${p.y.toFixed(0)}`)
    for (let i = 0; i < 20; i++) { step(gs, { down: i < 3 }); gs.events.length = 0 }
    for (let i = 0; i < 60; i++) { step(gs, {}); gs.events.length = 0 }
    ok(Math.abs(p.y - (FIELD_Y0 + 8 * CELL - 8)) < 2, 'DOWN drops THROUGH the platform onto the one below', `y=${p.y.toFixed(0)}`)
}

// ------------------------------------------------------- monsta (#7605) ----
console.log('monsta (#7605)')
{
    // The switch law: the toggle rides the CAVE clock (#7395's law — same
    // entry, same flips), alternating hot/cold every monstaSwitch ticks.
    // phase 0 → hot at entry: exactly three flips (hot, cold, hot) over
    // 2·switch+10 ticks — a never-flip mutant flips zero, an every-tick
    // mutant flips all.
    const gs = makeGame(0)
    const P = platformOf(gs)
    rig(gs, P.row, 2, 8, 'monsta')
    const m = gs.enemies[0]
    m.phase = 0; m.hot = false; m.hotSince = 0
    gs.levelT = 0
    let flips = 0
    const states = []
    for (let t = 0; t < 2 * CFG.monstaSwitch + 10; t++) {
        step(gs, {})
        for (const ev of gs.events) if (ev.type === 'monstaToggle') { flips++; states.push(ev.hot) }
        gs.events.length = 0
    }
    ok(flips === 3 && states.join(',') === 'true,false,true',
        `the cave-clock toggle flips exactly on schedule (hot at entry, cold at ${CFG.monstaSwitch}t, hot at ${2 * CFG.monstaSwitch}t)`,
        `flips=${flips} states=${states.join(',')}`)
}
{
    // The hunt is measured, not promised — through the real step(): hot
    // closes at monstaSpd (1.2/tick), cold patrols at the walker's 0.55,
    // and monstaSpd sits strictly inside the fairness band (#7275's
    // spirit: faster than a walk, slower than Blubba — answerable pressure).
    ok(CFG.walkSpd < CFG.monstaSpd && CFG.monstaSpd < CFG.blubbaSpd,
        `monstaSpd ${CFG.monstaSpd} sits strictly inside the fairness band (walkSpd ${CFG.walkSpd} < monsta < blubbaSpd ${CFG.blubbaSpd})`)
    const gs = makeGame(0)
    const P = platformOf(gs)
    rig(gs, P.row, 2, 8, 'monsta')
    const m = gs.enemies[0]
    m.phase = 0; m.hot = true; m.hotSince = -1e9 // schedule-hot from entry (levelT 0..239)
    const x0 = m.x
    for (let t = 0; t < 10; t++) { step(gs, {}); gs.events.length = 0 }
    const closed = Math.abs(x0 - m.x)
    ok(m.dir === -1 && Math.abs(closed - 10 * CFG.monstaSpd) < 0.5,
        `a hot monsta closes on the player at exactly ${CFG.monstaSpd}/tick, dir turned to the hunt (measured ${closed.toFixed(2)}px over 10t)`,
        `closed=${closed.toFixed(2)} dir=${m.dir}`)
    rig(gs, P.row, 2, 8, 'monsta')
    const c = gs.enemies[0]
    c.phase = 240; c.hot = false; c.hotSince = -1e9 // cold window (levelT 0..239)
    const x1 = c.x
    for (let t = 0; t < 10; t++) { step(gs, {}); gs.events.length = 0 }
    const crept = Math.abs(x1 - c.x)
    ok(Math.abs(crept - 5.5) < 0.5,
        `a cold monsta patrols at the walker's 0.55/tick (measured ${crept.toFixed(2)}px over 10t)`,
        `crept=${crept.toFixed(2)}`)
}
{
    // The ledger: a monsta pays its own base — 250, between the zenchan's
    // 100 and the tongling's 300 (the value is ours; the ROM's per-enemy
    // table is undocumented, README honest gap #1) — × the chain ladder.
    const gs = makeGame(0)
    const P = platformOf(gs)
    rig(gs, P.row, 2, 8, 'monsta')
    gs.chain = 0
    const m = gs.enemies[0]
    m.phase = 0; m.hot = true // hot closes — it walks into the bubble
    ok(trapOnce(gs), 'a monsta gets TRAPPED')
    const before = gs.score
    ok(walkIntoAndPop(gs), 'the player pops the trapped monsta')
    ok(gs.score - before === BASE_PAY.monsta * CHAIN_LADDER[0],
        `monsta pop pays ${BASE_PAY.monsta} (base × ladder)`, `got ${gs.score - before}`)
}
{
    // Water outranks the switch: a monsta in the shallows is a snail first —
    // 0.3/tick and NEVER the hunt (dir holds away from the player; the
    // turn-toward-the-player flip is the dry hunt's alone).
    const gs = makeGame(0)
    let wet = null
    for (let lv = 30; lv < 40 && !wet; lv++) { const l = L.genLevel(lv); if (l.water) wet = l }
    ok(!!wet, 'a wet cave exists in the 31–40 band (the snail rule has teeth)')
    gs.lv = wet
    gs.lv._g = null
    gs.enemies = [{ id: 900, kind: 'monsta', x: 8 * CELL, y: H - 8, dir: 1, state: 'walk', trapT: 0, angry: false, snail: false, hp: 1, span: { row: FLOOR_ROW, c0: 0, c1: COLS - 1 }, phase: 0, diveT: 0, hot: false, hotSince: 0, home: { x: 8 * CELL, y: H - 8 } }]
    gs.bubbles = []
    gs.items = []
    gs.blubbas = []
    gs.players[0].invuln = 9999
    gs.players[0].x = 2.5 * CELL // the player sits LEFT: a hunting monsta would turn dir to -1
    const m = gs.enemies[0]
    for (let t = 0; t < 10; t++) { step(gs, {}); gs.events.length = 0 }
    ok(m.snail && !m.hot && m.dir === 1 && m.x > 8 * CELL + 2 && m.x < 8 * CELL + 4,
        `a wet monsta is a snail: 0.3/tick AWAY from the player, dir held (moved ${(m.x - 8 * CELL).toFixed(1)}px, dir=${m.dir})`,
        `snail=${m.snail} hot=${m.hot} dir=${m.dir}`)
}
{
    // The depth story, measured: the authored caves keep their fixed spawns
    // (no monsta among them); the generated deep game carries the switcher.
    let authored = 0
    for (let lv = 0; lv < 20; lv++) authored += L.genLevel(lv).spawns.filter((s) => s.kind === 'monsta').length
    ok(authored === 0, 'no monsta in the authored caves 1–20 (their spawns are fixed rooms)', `found ${authored}`)
    let withM = 0
    for (let lv = 20; lv < 100; lv++) if (L.genLevel(lv).spawns.some((s) => s.kind === 'monsta')) withM++
    ok(withM >= 60, `the generated deep game carries monsta — ${withM}/80 rosters hold at least one`, `withM=${withM}`)
    // The gouyu (#8713) tells the same depth story: the authored rooms keep
    // their fixed spawns, the generated deep game carries the water-fast walker.
    let authoredG = 0
    for (let lv = 0; lv < 20; lv++) authoredG += L.genLevel(lv).spawns.filter((s) => s.kind === 'gouyu').length
    ok(authoredG === 0, 'no gouyu in the authored caves 1–20 (their spawns are fixed rooms)', `found ${authoredG}`)
    let withG = 0
    for (let lv = 20; lv < 100; lv++) if (L.genLevel(lv).spawns.some((s) => s.kind === 'gouyu')) withG++
    ok(withG >= 60, `the generated deep game carries the gouyu — ${withG}/80 rosters hold at least one`, `withG=${withG}`)
}

// ------------------------------------------------------------- chase law ----
console.log('chase law (#7275, pressure curve #7382)')
{
    // The law itself: von Blubba must be faster than any walk (stalling still
    // costs a life) and slower than the green power (a thinking player can
    // answer the chase). The old 2.05 broke the second half — arrival was a
    // death sentence for every player speed, punishing thinking, not stalling.
    ok(CFG.walkSpd < CFG.blubbaSpd && CFG.blubbaSpd < CFG.fastSpd,
        'walkSpd < blubbaSpd < fastSpd',
        `walk=${CFG.walkSpd} blubba=${CFG.blubbaSpd} fast=${CFG.fastSpd}`)

    // The pressure curve (#7382): the climb's cap sits strictly inside the
    // band, so no tick of the chase can outrun the green power — the law's
    // second half holds at EVERY tick, not just at the entry speed.
    ok(CFG.blubbaSpd < CFG.blubbaRampCap && CFG.blubbaRampCap < CFG.fastSpd && CFG.blubbaRampTicks > 0,
        'the ramp cap sits inside the fairness band',
        `entry=${CFG.blubbaSpd} cap=${CFG.blubbaRampCap} fast=${CFG.fastSpd} window=${CFG.blubbaRampTicks}`)

    // Replay rig: real arrival on level 0 (lingerT forced to blubbaNext), one
    // far zenchan kept alive so the door stays closed, items cleared — the
    // chase is the only dynamic under test. The sim is deterministic (zero
    // Math.random after seeding), so these are measured numbers, taken
    // through the REAL step():
    //   green runner (fastSpd 1.55): gap 38.2 -> 87.8 by tick 120 (+49.6
    //     under the ramp; the flat cruise measured +54.1), never caught
    //     inside 120 (the dumb runner pins itself at the right wall)
    //   foot runner (walkSpd 1.1):  gap 38.2 -> 27.0 by tick 120 (-11.2),
    //     caught at tick 204 — the flat chase caught at 251, so the ramp
    //     taxes stalling 47 ticks harder — the catch landing on the climbed
    //     ramp at ~1.43, not the flat entry speed
    const replay = (power, ticks) => {
        const g = makeGame(0)
        g.lives = 9
        const pl = g.players[0]
        g.items = []; g.bubbles = []
        pl.invuln = 0
        if (power) pl.power = power
        const far = g.enemies.filter((e) => e.y > 200)
        g.enemies = far.length ? [far[far.length - 1]] : []
        g.lingerT = g.blubbaNext // real arrival: the HURRY UP window is past
        step(g, {})
        const b = g.blubbas[0]
        const d0 = Math.hypot(b.x - pl.x, b.y - pl.y)
        let deathAt = -1
        const gaps = {}
        // per-tick displacement through the real step() — the speed the sim
        // actually moved him; the band law is measured, never read off CFG
        const spds = []
        let px = b.x, py = b.y
        for (let t = 0; t < ticks; t++) {
            step(g, { right: true })
            const ev = g.events.find((e) => e.type === 'death')
            if (ev) { deathAt = t; break }
            g.events.length = 0
            if (g.levelPhase !== 'play') break
            gaps[t + 1] = g.blubbas[0] ? Math.hypot(g.blubbas[0].x - pl.x, g.blubbas[0].y - pl.y) : -1
            if (g.blubbas[0]) {
                spds.push(Math.hypot(g.blubbas[0].x - px, g.blubbas[0].y - py))
                px = g.blubbas[0].x; py = g.blubbas[0].y
            }
        }
        return { d0, deathAt, gaps, spds }
    }

    const inBand = (s) => s > CFG.walkSpd && s < CFG.fastSpd
    const green = replay('green', 120)
    ok(green.deathAt < 0, 'a green runner is never caught inside 120 ticks', `deathAt=${green.deathAt}`)
    ok(green.gaps[120] - green.d0 >= 25, 'the green power opens the gap (measured +49.6 under the ramp)', `d0=${green.d0.toFixed(1)} d120=${green.gaps[120].toFixed(1)}`)
    ok(green.spds.every(inBand), 'the green chase stays inside the fairness band at EVERY tick', `max=${Math.max(...green.spds).toFixed(3)}`)

    const foot = replay(null, 360)
    ok(foot.deathAt >= 0 && foot.deathAt < 300, 'a foot runner IS caught — stalling still costs a life (measured tick 204 under the ramp)', `deathAt=${foot.deathAt}`)
    ok(foot.gaps[120] < foot.d0 - 3, 'the foot gap shrinks from the first ticks (measured -11.2 under the ramp)', `d0=${foot.d0.toFixed(1)} d120=${foot.gaps[120].toFixed(1)}`)
    ok(foot.spds.every(inBand), 'the foot chase stays inside the fairness band at EVERY tick', `max=${Math.max(...foot.spds).toFixed(3)}`)
    // The climb must actually climb inside the chase window — a flat cruise
    // is the reverted feature (#7382): the catch lands on peak pressure, and
    // the curve never reverses on the way.
    const lastS = foot.spds[foot.spds.length - 1]
    ok(lastS > CFG.blubbaSpd + 0.05, 'the catch lands on the climbed ramp, not the flat entry speed (measured 1.428)', `last=${lastS.toFixed(3)}`)
    ok(foot.spds.every((s, i) => i === 0 || s >= foot.spds[i - 1] - 1e-9), 'the pressure curve climbs monotonically', `first=${foot.spds[0].toFixed(3)} last=${lastS.toFixed(3)}`)
}

// ------------------------------------------------------ Blubba budget law ----
// #7290 shipped the first work-scaled budget (blubbaAt = roster × 900, every
// cave): the old depth ramp (max(2400, 5400 − level·30)) shrank the budget
// while the roster grew (6 + floor(level/12)) — from ~level 40 on, even a
// perfect player was chased. #7288 then MEASURED the constants and superseded
// them: the coverage law above pins blubbaAt = workBudget(roster, boss)
// (⌈1.5 × 700 × units⌉, boss = 3 trap cycles) on all 100 caves, and the
// escape-promise law pins the warn lead. What stays from #7290: the
// anti-shrink floor and the measured-pace proof below.
console.log('Blubba budget law (#7290, constants superseded by #7288)')
{
    let shrinkBad = 0
    let minAt = Infinity, maxAt = -Infinity
    for (let n = 0; n < LEVEL_COUNT; n++) {
        const lv = L.genLevel(n)
        // no cave may be stricter than the old shallow intent (5400 = 90 s):
        // the old ramp failed this on every level > 0
        if (lv.blubbaAt < 5400) shrinkBad++
        minAt = Math.min(minAt, lv.blubbaAt)
        maxAt = Math.max(maxAt, lv.blubbaAt)
    }
    ok(shrinkBad === 0, 'no cave is stricter than the old shallow intent (>= 5400 ticks)', `min=${minAt} max=${maxAt}`)
    ok(maxAt > minAt, 'bigger rosters get more time — the depth shrink is gone', `min=${minAt} max=${maxAt}`)

    // Measured pace, through the real step(): replay a pilot run with slack
    // lives and assert that on every cave it clears, the successful attempt
    // finished before von Blubba arrived — a 'blubba' event inside a winning
    // attempt fails the pin. Deaths restart the screen (startLevel + the
    // screenReset event, clock and Blubba reset), so only the winning attempt
    // counts. The run must clear >= 5 caves or the pin is vacuous.
    const r = S.plan(0, { stopAtLevel: 4, livesOverride: 99, maxTicks: 80000 })
    ok(r.levelsCleared >= 5, 'the budget-law pilot clears 5 caves (the pin is not vacuous)', `cleared=${r.levelsCleared} deaths=${r.deaths}`)
    const gs = S.makeGame(0)
    gs.lives = 99 // mirror the run's livesOverride or the replay diverges (it dies out first)
    let blubbaSeen = false
    const chased = []
    let clears = 0
    for (const inp of r.script) {
        S.step(gs, inp)
        for (const ev of gs.events) {
            if (ev.type === 'screenReset') blubbaSeen = false // new attempt: clock and Blubba reset
            else if (ev.type === 'blubba') blubbaSeen = true
            else if (ev.type === 'levelClear') {
                clears++
                if (blubbaSeen) chased.push(ev.level)
                blubbaSeen = false
            }
        }
        gs.events.length = 0
    }
    ok(clears === r.levelsCleared && clears >= 5, 'the replay sees every clear the run reports', `replay=${clears} run=${r.levelsCleared}`)
    ok(chased.length === 0, 'the pilot never meets Blubba on a cave it cleared', `chased on L${chased.join(', L') || '—'}`)
}

// ----------------------------------------------------------------- pilot ----
console.log('pilot')
{
    const r = S.plan(0)
    // #7315: the mortal ceiling WAS the floater stall — every one of the old
    // 4 deaths was how=blubba with 1-2 pulppul/float left on caves 4-5, the
    // pilot never firing because the sweep band sat above every ground-fire
    // window (cave 5's sweep bottoms 27px over the pilot's row). The
    // jump-fire hunt (planner tactic 1b) broke it: seed 0 clears 19 of
    // the 20 caves. #7321's boss hunt then killed the cave-20 wall in
    // isolation (pinned below — zero-death clear), while the mortal census
    // runs further: #7335 (rage burst + "the boss owns the air above a
    // climb") moved seed 0 from 19 clears / 8 deaths to 22 clears / 11. The
    // pressure curve (#7382) moved it again — to 30 clears / 18 deaths, and
    // the shape inverted: the honest rollout steps the REAL sim, so the
    // planner now predicts the climbing Baron and routes around him —
    // Blubba is 1 of the 18 deaths, the rest deep-cave enemy dynamics
    // (zenchan 10, boss 4, pulppul 3) on a run that reaches a cave 8
    // deeper. The conservation gate below proves the lives law exactly.
    // #7395 moved the phase law AND the shape: the floater sweep now rides
    // the CAVE clock (gs.levelT — every entry and every retry presents the
    // same sweep, the arrival-determinism check below is its proof), so the
    // census no longer samples a lucky phase per cave. Measured under the
    // new law: 21 clears / 7 deaths (tongling 2, blubba 3, zenchan 2) —
    // the wall is the L22 cluster (×6, deep-cave dynamics under a sweep
    // that no longer re-rolls per entry) plus one L19; the baseline's
    // L20×7 / L31×6 clusters moved, they did not vanish. The planner
    // travelled with it: airborne leg commitment (the mid-air snap
    // limit-cycled the door run and destabilised the boss-hunt drift),
    // the pop-jump ascent scan (#7315's rule on the ballistic window),
    // and the pop survival tail (a rollout that stopped AT the pop event
    // priced a pop-then-die jump a clean win — the L4 tArr-2475 death).
    // >= 15 keeps the clearing gate a slack bound on the measured run;
    // deaths <= 20 is the new shape's slack bound (an explosion trips it).
    ok(r.levelsCleared >= 15 && r.deaths <= 20, 'seed 0 breaks the deep-cave ceiling — the floater stall is dead', `cleared=${r.levelsCleared} deaths=${r.deaths}`)
    // #7607 stage 3 — THE CLIMB PRICES ITS FLIGHT. 6a's max-clearance pick read
    // the LANDING (the walker at tick+48 vs the cell) but never the jump that
    // GETS there: the arc crosses the row's contact band (~21 t above takeoff),
    // and a walker on the pilot's column at a band-crossing tick kills IN
    // FLIGHT — the idx-21 residual to the letter (a row-10 zenchan caught the
    // apex at dx=0.65, dy=12.2 while tick+48 had already called the cell safe).
    // climbFlightThreat now rejects any commit cell whose rising flight enters a
    // walked row's band — a RANKING (6a picks another cell or waits the patrol
    // out), with a four-price stall breaker so the filter is never a veto. The
    // measured effect: the L22 six-death cluster (zenchan ×4 + tongling + the
    // 2214 t apex silence) collapses to ONE death and the cave CLEARS — the
    // seed-0 run pushes through to 22 caves. >= 22 locks that in: the mutant
    // that disables the filter reverts the run to 21 and dies right here.
    // #7607 stage 6 — THE HUNTER'S CONVERGENCE IS ANSWERED, NOT OUTRUNNED.
    // The L23 family (six deaths at 430-455t, every one at the wall corner
    // after the opening trap+pop): the dodge's 30-tick distance roll cannot
    // see the hot monsta's 1.2 column track over any drift (stage 4's own
    // diagnosis — fleeing only chose WHICH corner), and the pilot owned two
    // answers it never used: pop the riding trapped bubble to free the slot
    // (three attempts rode it 276+t while the hunter converged), and fire at
    // the converging hunter — the trap gift, the hot monsta walks INTO the
    // bubble (trap at ~dx/2.8 vs contact at ~dx/2.3). Planner 2a: seam 1 the
    // pop owns the dodge while the hunter converges; seam 2 a free slot +
    // grounded + row alignment inside 130px IS the fire. Measured: the L23
    // family collapses 6 deaths → 1 (a trap-then-collected residual at
    // sil=70) and the cave CLEARS at 1366t — the seed-0 run pushes through
    // to 23 caves and the wall moves to L24 (pulppul×3 + monsta×2: the
    // pilot traps a pulppul at 644t, the bubble rides to the ceiling while
    // two hot monsta converge on the wall-pinned airborne pilot — the NEXT
    // law, gated out here: the slot was already locked and the hunter only
    // entered 160px once the bubble was unreachable). >= 23 locks the new
    // ceiling in: the mutant that stubs seam 1 (the pop never owns the
    // dodge) reverts the run and dies in this suite. Seam 2 is NOT priced by
    // this bound — the stub run compensates to the same 23 clears on a
    // different trajectory (measured: score 214350 vs 211300, hot-monsta
    // traps 4 vs 3) — the activation pin below is seam 2's proof.
    // #8253 — THE FALL LANDING PRICES ITSELF. The L24 wall was the
    // monsta@1233 family (×6): the dodge's drift was priced on a landing+48
    // projection, and every cold-row walker near the drift's actual landing
    // was invisible to that price — the pilot dodge-fell past row 12's right
    // edge onto the floor monsta (the drift landing sat 16px from it). The
    // law yields the dodge at LANDING time: an effOver pre-filter drops drift
    // that overshoots the priced span, the dodge's drift is rolled out in the
    // real sim (pure horizontal away from t0, <= 90 ticks), and a cold-row
    // walker within 18px of the drift landing AT landing (or a rollout death)
    // sets dodgeYields — the pilot keeps the ballistic straight fall and lands
    // row 12 col 11, inside the row's span. The +48 projection is gone: it was
    // the sole cause of all five perturbed fires (every perturbing fire had
    // dNear >= 23.8; the L24 discriminator is 16.2). Measured: the L24 family
    // collapses 6 deaths → 1 clear (C2324, maxSil=87) and L1–L23 is
    // byte-identical — the seed-0 run pushes through to 24 caves and the wall
    // moves to L25 (zenchan@2369 ×6, the deep-cave frontier — the NEXT law,
    // out of scope here). >= 24 locks the new ceiling in: a run that stubs the
    // landing-time yield reverts to 23 clears and dies in this suite.
    // #8614 then broke the zenchan wall: the ceiling climb's blind steer
    // re-jumped through a calm walker's band (the t3-ceiling caller now
    // prices the hop with climbFlightThreat and falls through to the priced
    // pop rollout). #8635 broke L25's clock: the floater posture's promise
    // was cached {level, roster} with no expiry, so the hold outlived the
    // 900-tick window it proved (the floater's x-center drifted 186 → 59 and
    // c9's commit died with the phase) and the 1-column tolerance stranded
    // the pilot 15 px from the only committing column — blubba@11317 ×5.
    // The posture now re-scans when its window has run and holds only on the
    // proven column. #8651 then broke L26's wall: climbFlightThreat priced
    // only walkers (the state !== 'walk' skip claimed they owned "no patrol
    // band"), so the ceiling climb's blind steer committed LU through a
    // pulppul descending its exact sine over the takeoff column — six
    // byte-identical pulppul@439 deaths. Floaters now ride the same sweep 1b
    // prices (#7315): floatPath over the hop's arc on the sim's contact
    // bands, threatened → the climb falls through to the priced rollout. L26
    // clears (C4139) and L27 follows (C4860). #8667 then broke the L28
    // zenchan@402 ×6 wall with two laws in the climb. (1) The climb's clock:
    // climbTarget's qualifying set flipped to row 7 as the bubble rose out of
    // row 9's window (w = -48 at t=364) — three hops (~108t) with 38t of
    // escape clock left — so the blind LU commit was a stroll into the pincer
    // (the escape clock and the landing tick were the same tick, six
    // byte-identical deaths); climb.len * 36 > clock now falls through to the
    // priced rollout. (2) The horizon's deadline+6 padding became real: the
    // escape used to end the rollout candidate AT the escape tick, so the
    // slack — the exact ticks the pincer needs to land — was never priced and
    // the death arrived one tick past the blind ending. L22's perturbation
    // death (tongling@3857) clears on the diverged trajectory too. The run now
    // clears through L30; the frontier is L31 (#8693's dead end — the #8713
    // roster re-roll re-costumed its wall from zenchan@1128 to gouyu@615, the
    // frontier itself did not move: 30 cleared, 6 deaths, before and after).
    // >= 28 locks the new ceiling in: a run that stubs the climb's clock
    // (or the horizon's real slack) reverts to the old 27-clear wall.
    ok(r.levelsCleared >= 28, 'the fall landing prices itself (#8253)', `cleared=${r.levelsCleared} — the L28/L29/L30 walls are behind the run (#8667: the climb's clock + the horizon's real slack priced the pincer's landing), the frontier is L31 (gouyu@615 — #8693's dead end, re-costumed by the #8713 re-roll)`)
    // The clock prices waiting (#7607): the hold-out stall is tactic-6's
    // mechanism — the pilot shadows a walker's column while the fire window
    // never opens and the cave falls silent (the measured wall: L7 held the
    // corner 6300t after one opening pop; the same room clears in 720t once
    // the hunt commits). The price (CFG.stallTicks) turns a silent cave into
    // a committed hunt, so the pin reads the law's OWN clock (gs.progressT —
    // every trap, pop and flameKill is progress) and scopes it to the roster
    // the law owns: attempts whose LIVE enemies are all walkers. Floaters
    // (#7315's jump-fire hunt) and bosses (#7321) keep their own engagement
    // clocks — a mixed cave's floater time is not a hold-out stall. Measured:
    // the old law holds 7174t silent on L21 (zenchan×3 + tongling×2, all
    // walkers); the priced law's stage 1 left L7 at 5294t, and stage 2's
    // commit fixes (#7607: fire-range gate + directional head guard) took L7
    // to 640t — the price fires once and the hunt clears the room. Stage 3
    // (#7607: the climb prices its flight) then retired the idx 21 deep-cave
    // cluster this max belonged to — the L22 cave CLEARS — leaving 2557t (the
    // one L22 tongling attempt the collapse left) as the walker-cave max. The
    // mutant must cross the bound.
    let ledger = 0, onesUps = 0, eff = 0, wasted = 0, deaths = 0, lives = 3, deepPulp = 0
    let gapMax = 0, blubbaLive = false, inAttempt = false
    // #7607 stage 4: the engage wall's OWN signature — a monsta-roster cave
    // that dies with ZERO traps and ZERO pops (the pilot never engaged; the
    // hunter collected the spawn fall at the shield's expiry tick, six
    // byte-identical retries). Stage 6 widened the signature to traps: the
    // run then reached L24, where the monsta cave died with one trap (the
    // pulppul at 644t) and zero pops — engaged, and the death is the NEXT
    // law's shape (the riding slot + the double convergence), not the
    // un-answered convergence this pin owns. A cave that dies having never
    // trapped and never popped is still the wall's signature. #8614: the
    // post-fix trajectory no longer produces the old wall's shape even with
    // the law stubbed (the stub run clears 24 with the same death family —
    // the signature pin went inert), so the kill moved to the law's OWN
    // output: the spawn falls' landings. The law drifts the L23/L24 spawn
    // falls onto the priced cells (measured: L23 x=46.0 on the floor shelf,
    // L24 x=63.1 on the platform at y=136); stubbed, both falls drop
    // straight to the unpriced corners (17.4 and 10.3 on the floor) — the
    // wall's shape without its death. Both pins read; the mutant dies on
    // the landings.
    let wallDeaths = 0, monstaCave = false, cavePops = 0, caveTraps = 0
    // #7607 stage 6 — seam-2 ACTIVATION count: a fire input while a hot monsta
    // sits in the [16,130) fire band on the pilot's row, pilot grounded. The
    // census replays it exactly (post-step state, same order as the probe that
    // measured the split): the real planner fires twice (L22 lt=340 at hd=97.8,
    // L22 lt=767 at hd=88.5); the seam-2 stub fires zero times — the stub run
    // compensates to the same 23 clears on a DIFFERENT trajectory (score
    // 214350 vs 211300), so the ceiling alone cannot price this seam and the
    // activation pin can. #8614 diverged the trajectory from L8 on (the
    // ceiling-climb veto fires there): the post-fix census fires once — the
    // gift's own tick, L23 lt=382 at hd=49.6 — and the stub no longer fires
    // zero: it compensates with a DIFFERENT law's in-band fire at L23 lt=400
    // (hd=38.5, a pop-path fire 18t later on the diverged trajectory). The
    // count went inert; the TICK is the law's own activation — the gift fires
    // at the measured tick, the stub's fire is another law's, and the pin
    // reads the pair.
    let seamFires = 0, seamGift = 0
    // #7607 stage 4 — the spawn falls' landings (the law's own output; see
    // the wallDeaths comment above for why the kill moved here)
    let l23Landed = false, l23LandX = -1, l24Landed = false, l24LandX = -1
    const gs = makeGame(0)
    for (const inp of r.script) {
        step(gs, inp)
        if (inp.fire) {
            const fp = gs.players[0]
            if (fp.onGround) {
                for (const e of gs.enemies) {
                    if (e.kind === 'monsta' && e.hot && !e.snail) {
                        const hd0 = Math.abs(e.x - fp.x)
                        if (hd0 >= 16 && hd0 < 130 && Math.abs(e.y - fp.y) < 14) {
                            seamFires++
                            // the gift's own measured tick (L23, 0-based 22):
                            // the convergence law's fire, not any in-band fire
                            if (gs.level === 22 && gs.levelT === 382) seamGift++
                        }
                    }
                }
            }
        }
        // the spawn falls: first landing per cave (the pilot spawns AIRBORNE
        // on both; the flag stops the read at the fall's own end)
        if (gs.level === 22 && !l23Landed && gs.players[0].onGround) { l23Landed = true; l23LandX = gs.players[0].x }
        if (gs.level === 23 && !l24Landed && gs.players[0].onGround) { l24Landed = true; l24LandX = gs.players[0].x }
        for (const ev of gs.events) {
            if (ev.type === 'score') ledger += ev.pts
            else if (ev.type === '1up') { onesUps++; if (lives < CFG.maxLives) { lives++; eff++ } else wasted++ }
            // the letter-extend is a life the cap gates exactly like a 1up
            // (#7335: the seed-0 run completed the letters once — a pin that
            // only tracked '1up' under-counted the lives played)
            else if (ev.type === 'extend') { if (lives < CFG.maxLives) { lives++; eff++ } else wasted++ }
            else if (ev.type === 'death') { deaths++; lives--; inAttempt = false; if (monstaCave && cavePops === 0 && caveTraps === 0) wallDeaths++ }
            else if (ev.type === 'trap') { caveTraps++; if (ev.kind === 'pulppul' && gs.level >= 4) deepPulp++ }
            else if (ev.type === 'pop') cavePops++
            else if (ev.type === 'blubba') blubbaLive = true // the chase owns the rest — the escape promise covers it
            else if (ev.type === 'level' || ev.type === 'screenReset') { inAttempt = true; blubbaLive = false; monstaCave = gs.enemies.some((e) => e.kind === 'monsta'); cavePops = 0; caveTraps = 0 }
            else if (ev.type === 'levelClear') inAttempt = false
        }
        const rosterWalkers = gs.enemies.length > 0 && gs.enemies.every((e) => e.state === 'walk')
        if (inAttempt && !blubbaLive && rosterWalkers) gapMax = Math.max(gapMax, gs.levelT - gs.progressT)
        gs.events.length = 0
    }
    // the law fires and commits. Stage 1's two named residuals are gone: the
    // far-cell pick (L7 parked the pilot at d≈190, outside the 130px fire
    // range) is now gated — a commit cell must be within fire range of the
    // walker's patrol span — and the flat 34px head veto that killed every
    // cell of a cornered walker's span is now directional (contact floor
    // 16px; inside 34 only when the walker's heading moves away). L7's
    // silence fell 5294t → 640t. Stage 3 (#7607) then cleared the idx 21
    // deep-cave cluster those worst attempts belonged to: the climb now prices
    // its flight, the L22 cave CLEARS, and 2557t (the one L22 tongling attempt
    // left) is the walker-cave max. The bound stays ten prices (6000t): it sits
    // between the measured clean max (2557t) and the old law's 7174t (L21),
    // and the run is seed-0 deterministic, so the split is exact, not sampled.
    // #8614 moved the L22 max again — 1131t, the perturbation death the
    // ceiling-climb veto left on the diverged trajectory — still far inside
    // the bound; the mutant (stall breaker neutered) holds silent past ten
    // prices and crosses it.
    ok(gapMax <= 6000, 'the clock prices waiting — no walker-cave attempt holds silent past ten prices while the roster lives (#7607)', `maxSilence=${gapMax}t (price=${CFG.stallTicks}t, bound=6000t ten prices; clean max 1131 L22 post-#8614 — was 2557 pre-#8614, old-law 7174 L21)`)
    // #7607 stage 4 — THE HUNTER'S FALL PRICES ITS LANDING. The L23 engage
    // wall: the spawn column has no platform below it, the straight drop fell
    // past the empty door shelf onto the fully-patrolled floor, and the hot
    // monsta — pinned to the wall with the landing column inside its reach —
    // collected the fall at the shield's own expiry tick. Six byte-identical
    // retries, zero pops, sil=90: the pilot never engaged. Law 6b prices the
    // hunter's landing — and ONLY the hunter's: a patrol-priced landing is
    // survivable (land, dodge, engage) and its hold stays byte-identical,
    // which every other cave's census line depends on. An airborne fall a HOT
    // monsta owns now drifts to the nearest standable cell clear at the
    // landing+48 projection. Measured: the L23 deaths move 91t → 430-455t and
    // every one carries pops >= 1 (the pilot traps the hunter first); all
    // other levels are byte-identical to the baseline census. The pin reads
    // the wall's OWN signature — a monsta cave that dies un-engaged — and the
    // mutant (law 6b stubbed) reverts the run to 6 × monsta@91t and dies here.
    ok(wallDeaths === 0, 'the hunter fall prices its landing — no monsta cave dies un-engaged (#7607 stage 4)', `un-engaged monsta deaths=${wallDeaths} (wall: 6 × monsta@91t sil90 zero-pops; law's L23: deaths 430-455t, all pops >= 1)`)
    // #8614: the landing pin — the law's own output. The stub run keeps the
    // death signature clean (it compensates), but it cannot price the falls:
    // the unpriced drop lands in the corner, the priced drift lands on the
    // cell. The bound (30) splits the measured classes exactly — corners
    // 17.4/10.3 (and the old wall's 8) below, priced cells 46.0/63.1 above —
    // and the run is seed-0 deterministic, so the split is not sampled.
    ok(l23LandX >= 30 && l24LandX >= 30, 'the spawn falls land on the priced cells, not the corners (#7607 stage 4)', `L23 landing x=${l23LandX.toFixed(1)} (priced 46.0; the stub falls straight to 17.4), L24 landing x=${l24LandX.toFixed(1)} (priced 63.1 on the platform; the stub to 10.3 on the floor corner)`)
    // #7607 stage 6 — seam 2's OWN proof: the return fire actually fires. The
    // census compensates without it (the stub run clears the same 23 on a
    // different trajectory), so the ceiling cannot price this seam — the
    // activation count can: a fire input while a hot monsta sits in the
    // [16,130) band on the pilot's row, pilot grounded, counted inside the
    // replay above. Measured: the real planner fires twice (L22 lt=340 at
    // hd=97.8, L22 lt=767 at hd=88.5); the seam-2 stub fires zero times and
    // dies here.
    ok(seamFires >= 1 && seamGift >= 1, 'the answered convergence fires at the hot hunter (#7607 stage 6 seam 2)', `seam-2 fires in the census = ${seamFires}, the gift's own tick = ${seamGift} (measured L23 lt=382 hd=49.6; the stub-conv compensates with a different law's in-band fire at lt=400 hd=38.5 — the tick is the law's own activation)`)
    ok(ledger === r.gs.score, 'the run score equals its event ledger', `${ledger} vs ${r.gs.score}`)
    // #7315 tripwire (was: 3 + every 1up, "the cap never binds" — true only
    // while the run peaked at 4 lives). The 169k run earns 8 onesUps and the
    // maxLives=6 cap eats 3 of them; deaths are exactly the lives played.
    // #8614 recalibration: "ending at 0 lives" was the OLD wall's premise —
    // the budget exhausted the lives against zenchan@2369. The ceiling climb
    // now prices its walker band, the pilot breaks that wall, and the budget
    // expires mid-attempt with lives in hand — so the identity generalizes:
    // lives played = 3 + every effective 1up, deaths = lives played minus the
    // lives still alive. Measured: 13 onesUps, the cap eats 9, eff=7,
    // deaths=6, alive=4 (6 === 3 + 7 - 4, end=null). The tracking replays the
    // sim's own rule (addScore: min(maxLives, lives+1), killPlayer decrements
    // before the death event); a counter that under- or over-counts fails here
    // even where a slack pin would pass.
    ok(deaths === r.deaths && r.deaths === 3 + eff - lives && lives >= 0,
        'deaths equal the lives played: 3 + every 1up the cap lets through, minus the life still alive',
        `deaths=${r.deaths} 1ups=${onesUps} effective=${eff} capped=${wasted} alive=${lives} end=${r.gs.end}`)
    // #7315 non-vacuity: the deep caves are cleared BY the hunt, not around
    // it — floaters whose sweep band is above every ground-fire window are
    // trapped mid-air. The old pilot trapped ~none past cave 4 (it stalled
    // there); the measured run traps dozens. A hunt that silently stops
    // working collapses this even where the clearing bound still passes.
    ok(deepPulp >= 20, 'the jump-fire hunt traps the deep-cave floaters (the ceiling pin is not luck)', `pulppul traps on caves 5+ = ${deepPulp}`)
    const sl = S.plan(0, { livesOverride: 2 })
    ok(sl.levelsCleared >= 1, 'the proven run survives the lives-1 slack', `cleared=${sl.levelsCleared}`)
    const co = S.plan(0, { players: 2 })
    ok(co.gs.players.length === 2 && co.gs.tick > 1000, 'two players drive the sim without error', `ticks=${co.gs.tick}`)
}

// ------------------------------------------------------- item shop (#7378) ----
// The inter-round shop is a SEPARATE wallet: the door pays LEVEL_BONUS/100
// coins on a non-'score' event, so the census ledger pin never sees it and
// the shop can never inflate the run score. Buying is optional input — the
// shop auto-advances after shopPause ticks and the census pilot (decide()
// returns idle outside 'play') walks past every shop without buying. The
// shield is the one mechanic that touches the death path: it absorbs one hit
// with NO death event and no life lost, so the deaths/lives conservation pin
// stays exact around it.
console.log('item shop (#7378 bullet 1)')
{
    // door wallet: coins ride a separate event, score is untouched
    const gs = makeGame(0)
    gs.lives = 9
    gs.level = 2
    gs.lv = L.genLevel(2)
    gs.lv._g = null
    gs.door = { x: (gs.lv.door.col + 0.5) * CELL, y: FIELD_Y0 + gs.lv.door.row * CELL - 12, open: false }
    gs.enemies = []
    let ledger = 0, doorPts = 0, earned = -1
    step(gs, {}) // the roster is empty: the door opens and pays
    for (const ev of gs.events) {
        if (ev.type === 'score') ledger += ev.pts
        else if (ev.type === 'doorOpen') doorPts = ev.pts
        else if (ev.type === 'coinsEarn') earned = ev.n
    }
    gs.events.length = 0
    ok(ledger === gs.score, 'the door bonus stays in score — the coin wallet is a separate currency', `${ledger} vs ${gs.score}`)
    ok(earned === doorPts / 100 && gs.coins === earned && gs.coinsEarned === earned,
        'the door pays LEVEL_BONUS/100 coins on its own event', `earned=${earned} pts=${doorPts}`)
    // clear -> shop: the countdown hands over (the final level still wins
    // straight from the countdown — pinned by the win-path test below)
    gs.players[0].x = gs.door.x; gs.players[0].y = gs.door.y
    step(gs, {})
    ok(gs.levelPhase === 'clear', 'walking into the open door clears the cave')
    let sawShop = false
    for (let i = 0; i < CFG.clearPause + 2 && !sawShop; i++) {
        step(gs, {})
        for (const ev of gs.events) if (ev.type === 'shop') sawShop = true
        gs.events.length = 0
    }
    ok(sawShop && gs.levelPhase === 'shop' && gs.phaseT === CFG.shopPause,
        'the clear countdown hands over to the shop with a full countdown', `phase=${gs.levelPhase} t=${gs.phaseT}`)
    // purchases: debit, order slip, deny rules
    gs.coins = 20
    step(gs, { fire: true }) // cursor 0 = speed, cost 3
    ok(gs.coins === 17 && gs.coinsSpent === 3 && gs.pendingPower === 'green' && gs.events.some((e) => e.type === 'shopBuy' && e.item === 'speed'),
        'buying SPEED debits the wallet and sets the pending power', `coins=${gs.coins} spent=${gs.coinsSpent} pending=${gs.pendingPower}`)
    gs.events.length = 0
    // the cursor rides held up/down with sim-side edges: press = move, hold = no repeat
    step(gs, { down: true })
    const cur1 = gs.shopCursor
    step(gs, { down: true })
    ok(cur1 === 1 && gs.shopCursor === 1, 'the cursor steps on the press edge and does NOT repeat while held', `c=${cur1}->${gs.shopCursor}`)
    step(gs, { down: false })
    step(gs, { down: true })
    ok(gs.shopCursor === 2, 'a release-press steps the cursor again', `c=${gs.shopCursor}`)
    gs.events.length = 0
    // power conflict: speed and flame share the p.power slot — the second is denied, never charged
    gs.shopCursor = 1
    step(gs, { fire: true })
    ok(gs.events.some((e) => e.type === 'shopDeny' && e.item === 'flame') && gs.coins === 17 && gs.coinsSpent === 3 && gs.pendingPower === 'green',
        'a second power is DENIED while one is pending — no charge', `coins=${gs.coins} spent=${gs.coinsSpent}`)
    gs.events.length = 0
    // shield: own slot, stacks with the power
    gs.shopCursor = 2
    step(gs, { fire: true })
    ok(gs.events.some((e) => e.type === 'shopBuy' && e.item === 'shield') && gs.coins === 10 && gs.coinsSpent === 10 && gs.pendingShield === true,
        'buying the SHIELD debits and stacks beside the power', `coins=${gs.coins} pending=${gs.pendingShield}`)
    gs.events.length = 0
    step(gs, { fire: true })
    ok(gs.events.some((e) => e.type === 'shopDeny' && e.item === 'shield') && gs.coins === 10,
        'a second shield is DENIED — no charge', `coins=${gs.coins}`)
    gs.events.length = 0
    // insufficient funds
    gs.coins = 2
    gs.shopCursor = 0
    step(gs, { fire: true })
    ok(gs.events.some((e) => e.type === 'shopDeny' && e.item === 'speed') && gs.coins === 2 && gs.coinsSpent === 10,
        'an unaffordable item is DENIED — the wallet is never overdrawn', `coins=${gs.coins}`)
    gs.events.length = 0
    // auto-advance: no input at all, the countdown runs and the buffs ride in
    for (let i = 0; i < CFG.shopPause && gs.levelPhase === 'shop'; i++) { step(gs, {}); gs.events.length = 0 }
    const bp = gs.players[0]
    ok(gs.levelPhase === 'play' && gs.level === 3, 'the shop auto-advances with zero input — never a stall', `phase=${gs.levelPhase} level=${gs.level}`)
    ok(bp.power === 'green' && bp.powerT === L.POWER_TICKS && bp.shield === true,
        'the bought buffs apply at level start', `power=${bp.power} t=${bp.powerT} shield=${bp.shield}`)
    ok(gs.pendingPower === 'green' && gs.pendingShield === true,
        'the order slip survives startLevel — a death retry keeps the buff', `pending=${gs.pendingPower}/${gs.pendingShield}`)
    S.startLevel(gs, gs.level) // the death-retry path
    ok(gs.players[0].power === 'green' && gs.players[0].shield === true, 'the retry re-applies the bought buff', '')
    // the door wipes the slip: a bought buff lives exactly one cave
    gs.pendingPower = 'red'; gs.pendingShield = true
    gs.enemies = []
    step(gs, {}); gs.events.length = 0 // door opens
    gs.players[0].x = gs.door.x; gs.players[0].y = gs.door.y
    step(gs, {})
    ok(gs.levelPhase === 'clear' && gs.pendingPower === null && gs.pendingShield === false,
        'reaching the door wipes the order slip — the next shop starts clean', `pending=${gs.pendingPower}/${gs.pendingShield}`)
    // the shield absorbs one hit on the death path itself
    const rig = (p) => ([{
        id: 9001, kind: 'pulppul', x: p.x, y: p.y, dir: 1, state: 'float',
        trapT: 0, angry: false, angryUntil: 0, snail: false, hp: 1,
        span: null, phase: 0, diveT: 0, home: { x: p.x, y: p.y },
    }])
    const g2 = makeGame(0)
    g2.lives = 9
    S.startLevel(g2, 0)
    const p2 = g2.players[0]
    p2.invuln = 0; p2.shield = true
    g2.enemies = rig(p2)
    g2.events.length = 0
    step(g2, {})
    const t2 = g2.events.map((e) => e.type)
    ok(t2.includes('shieldBreak') && !t2.includes('death'),
        'the shield ABSORBS a lethal touch — no death event', t2.join(','))
    ok(g2.lives === 9 && p2.shield === false && p2.invuln === CFG.invuln,
        'absorb costs no life and opens the invuln window so the break cannot chain', `lives=${g2.lives} invuln=${p2.invuln}`)
    // control: the same rig WITHOUT the shield kills — the absorb is the shield, not luck
    const g3 = makeGame(0)
    g3.lives = 9
    S.startLevel(g3, 0)
    const p3 = g3.players[0]
    p3.invuln = 0
    g3.enemies = rig(p3)
    g3.events.length = 0
    step(g3, {})
    ok(g3.events.some((e) => e.type === 'death') && g3.lives === 8 && p3.deadT > 0,
        'without the shield the same touch kills — the absorb is the item, not a bug', `lives=${g3.lives}`)
    // the census pilot walks past every shop without buying
    const r = S.plan(0, { stopAtLevel: 4, livesOverride: 99 })
    ok(r.gs.coinsEarned > 0 && r.gs.coinsSpent === 0,
        'the census pilot never buys — the shop is optional input, the run is unchanged', `earned=${r.gs.coinsEarned} spent=${r.gs.coinsSpent}`)
}

// ---------------------------------------------------------- boss hunt (#7321) ----
console.log('boss hunt (#7321)')
{
    // L20 in isolation, seed 0, mortal planner. The boss dive is a pure
    // recursion of its own diveT (y bob ±30 around row 3 + the +60 dip while
    // sin(diveT/131) > 0.8, x column track 0.9) — player-independent, so
    // tactic 1c predicts it exactly and must land all three direct hits.
    // Before #7321 the planner had no boss tactic: 0 hits over 6 attempts,
    // 7 of 9 L20 deaths boss-contact, an idle stall under the hovering boss.
    // The ceiling pin cannot catch a boss-tactic regression — it passed at
    // 19 clears while the boss cave sat uncleared.
    //
    // #7395 moved the bound from 0 to 1, with the measurement: the cave
    // clock (every entry presents the same sweep) re-phased L20's arrival,
    // and the pilot now takes ONE zenchan graze on the entry climb (t=165,
    // two rows up — the rise-crosses-a-patrol-row class the census pin's
    // dynamics own), before the hunt engages. The hunt itself is unchanged
    // in shape: all three direct hits land, the cave clears at t=3936, and
    // no death is boss-contact. The zero bound was the #7321 shape under
    // the global-tick phase; <= 1 is the measured shape under the cave
    // clock, and still trips on any regression that stacks deaths.
    const gs = makeGame(0, { players: 1 })
    gs.lives = 99
    S.startLevel(gs, 19)
    let hits = 0, deaths = 0, clearedAt = -1
    for (let t = 0; t < 12000 && gs.levelPhase === 'play' && !gs.end; t++) {
        step(gs, [S.decide(gs, 0)])
        for (const ev of gs.events) {
            if (ev.type === 'bossHit') hits++
            if (ev.type === 'death') deaths++
        }
        gs.events.length = 0
        if (gs.levelPhase !== 'play' && clearedAt < 0) clearedAt = t
    }
    ok(hits >= 3, 'the boss hunt lands all three direct hits on L20', `hits=${hits}`)
    ok(deaths <= 1, 'L20 is cleared with at most the measured entry graze', `deaths=${deaths}`)
    ok(clearedAt >= 0, 'L20 clears inside 12000 ticks', `clearedAt=${clearedAt}`)
}

// ------------------------------- floater prediction law (#7441) ------------
console.log('floater prediction law (#7441)')
{
    // floatPath() claims to replicate sim.js's float branch exactly, and the
    // hunt rides that prediction for 170 ticks. Pin the claim directly: rig a
    // lone floater, run the REAL sim with no input, and compare its true
    // (x, y) against the predicted path tick for tick — the calm leg, then
    // the angry leg across the #7335 calm boundary (angryUntil mid-run).
    // The outcome pins cannot catch a wrong sweep period: mis-prediction
    // only mis-times the pilot's jumps, and the wall clamps plus the
    // generous ceiling/death/pulp budgets absorb it (#7441: the 64 -> 48
    // mutant survived all 95 pins). Phase error compounds — at t=320 the
    // two periods sit 1.7 rad apart, tens of pixels of drift.
    const sweep = (angry, ticks) => {
        const gs = makeGame(0)
        gs.players[0].invuln = 9999
        gs.enemies = [{
            id: 903, kind: 'zenchan', x: W / 2, y: FIELD_Y0 + 2 * CELL,
            dir: 1, state: 'float', trapT: 0, angry, snail: false,
            hp: 1, span: { row: 2, c0: 0, c1: COLS - 1 }, phase: 7, diveT: 0,
            home: { x: 0, y: 0 }, angryUntil: gs.levelT + (angry ? 100 : 0),
        }]
        gs.bubbles = []; gs.items = []; gs.blubbas = []
        gs.levelPhase = 'play'
        gs.door.open = false
        const tick0 = gs.levelT
        const path = floatPath(gs.enemies[0], tick0, ticks)
        const actual = []
        for (let i = 0; i < ticks; i++) {
            step(gs, {})
            actual.push({ x: gs.enemies[0].x, y: gs.enemies[0].y })
        }
        let maxErr = 0
        for (let i = 0; i < ticks; i++) {
            maxErr = Math.max(maxErr, Math.abs(actual[i].x - path[i + 1].x), Math.abs(actual[i].y - path[i + 1].y))
        }
        return maxErr
    }
    const calmErr = sweep(false, 320)
    ok(calmErr === 0, 'floatPath replicates the calm sweep exactly (period 64)', `maxErr=${calmErr}`)
    const rageErr = sweep(true, 200)
    ok(rageErr === 0, 'floatPath replicates the angry sweep and the #7335 calm boundary', `maxErr=${rageErr}`)
}

// ------------------------------------------- fruit decay law (#7378) -------
console.log('fruit decay law (#7378)')
{
    // The law is pure: full above two-thirds of fruitLife, half above
    // one-third, quarter below. Pin the boundaries both ways — the tick
    // ON the boundary belongs to the lower stage (life drains first, then
    // the collect path reads it), so a mutant that flips a comparison dies.
    ok(L.fruitStage(CFG.fruitLife, CFG.fruitLife) === 0, 'a fresh fruit is stage 0 (full pay)')
    ok(L.fruitStage(361, CFG.fruitLife) === 0, 'life 361 (above 2/3) is stage 0')
    ok(L.fruitStage(360, CFG.fruitLife) === 1, 'life 360 (ON the 2/3 mark) is stage 1 — half pay')
    ok(L.fruitStage(181, CFG.fruitLife) === 1, 'life 181 (above 1/3) is stage 1')
    ok(L.fruitStage(180, CFG.fruitLife) === 2, 'life 180 (ON the 1/3 mark) is stage 2 — quarter pay')
    ok(L.fruitStage(1, CFG.fruitLife) === 2, 'life 1 is still stage 2, not gone')
    // Every fruit value divides by 4 exactly: the three stages never
    // produce fractional points (no rounding law to drift on).
    ok(L.FRUIT_POINTS.every((p) => p % 4 === 0 && p / 2 % 2 === 0), 'every fruit value pays whole points at all three stages')

    // Integration: a real step pays the staged amount at pickup. The apple
    // is worth 300; each probe drops one fruit at the player and eats it.
    // life counts down BEFORE the collect reads it, so initial life 362
    // reads as 361 (stage 0) and 361 reads as 360 (stage 1).
    const eat = (life) => {
        const gs = makeGame(0)
        gs.lives = 9
        const p = gs.players[0]
        gs.items.length = 0
        gs.items.push({ id: gs._nextId++, kind: 'fruit', fruit: 0, x: p.x, y: p.y, vy: 0, life, grounded: true })
        const before = gs.score
        step(gs, {})
        const ev = gs.events.find((e) => e.type === 'fruit')
        return { ev, paid: gs.score - before }
    }
    const full = eat(362), half = eat(361), third = eat(182), quarter = eat(181), late = eat(5)
    ok(full.ev?.stage === 0 && full.ev.pts === 300, 'stage 0 pickup pays full face (300)', `got ${full.ev?.pts}`)
    ok(half.ev?.stage === 1 && half.ev.pts === 150, 'stage 1 pickup pays half (150)', `got ${half.ev?.pts}`)
    ok(third.ev?.stage === 1 && third.ev.pts === 150, 'stage 1 pickup at life 182 still pays half')
    ok(quarter.ev?.stage === 2 && quarter.ev.pts === 75, 'stage 2 pickup pays quarter (75)', `got ${quarter.ev?.pts}`)
    ok(late.ev?.stage === 2 && late.ev.pts === 75, 'a nearly-expired fruit still pays quarter, not zero')
    ok(full.paid === 300 && quarter.paid === 75, 'the score delta matches the event pts (ledger self-consistent)')
}

// ---------------------------------------------------------- determinism ----
console.log('determinism')
{
    const a = S.plan(0), b = S.plan(0)
    ok(a.hash === b.hash, 'same seed replays identically', `${a.hash} vs ${b.hash}`)
    // #7395 arrival determinism — the cave-clock law's proof, and a check
    // that CAN fail: the same cave entered at two different global ticks,
    // advanced the same cave-time, must present the same enemy layout.
    // Under the old global-tick law the floater sweep was phased by gs.tick,
    // so the arrival tick itself chose the hazard — this check fails there
    // (it did on origin/main). Under the cave clock (levelT resets at every
    // startLevel) every entry — and every retry after a death — presents the
    // same cave. 80 ticks < the 90-tick entry invuln: the idle pilot cannot
    // die and screen-reset mid-window.
    {
        const snap = (g) => g.enemies.map((e) => `${e.kind}:${e.x.toFixed(4)},${e.y.toFixed(4)}`).join('|')
        const early = makeGame(0)
        S.startLevel(early, 19)
        const late = makeGame(0)
        S.startLevel(late, 19)
        late.tick = 4080 // the same cave, reached 4000 global ticks later
        for (let t = 0; t < 80; t++) { step(early, [{}]); early.events.length = 0 }
        for (let t = 0; t < 80; t++) { step(late, [{}]); late.events.length = 0 }
        ok(snap(early) === snap(late), 'every cave entry presents the same sweep (the cave clock)',
            `early=${snap(early).slice(0, 48)}… late=${snap(late).slice(0, 48)}…`)
    }
    // #7607 stage 8 — bubble-flight identity: the cave-clock law's other
    // half. The enemies' sweep got arrival determinism (the pin above), but
    // the trapped bubble's wobble still rode the GLOBAL tick and a global id
    // phase — so every entry, and every retry after a death, presented a
    // different flight: the L21 butterfly trapped a zenchan, let it ESCAPE
    // angry at a phase the previous retry never showed, and died on contact
    // ×4. The wobble now rides gs.levelT and a per-level fire index
    // (levelFire, reset at startLevel); b.id only backs hand-laid bubbles.
    // Proof: the same cave entered 4000 global ticks apart, fired by the same
    // script, must present a byte-identical flight — trap, wobble and all.
    // Under the old law this check fails (the tick term shifts the phase by
    // 4080/34 ≈ 120 rad), and the mutant restores it.
    {
        const flightOf = (late) => {
            const g = makeGame(0)
            S.startLevel(g, 0) // L1: seven zenchans, no boss — a trappable walker
            if (late) g.tick = 4080
            const p = g.players[0]
            const e = g.enemies[0]
            p.x = e.x - 40; p.y = e.y; p.vx = 0; p.vy = 0; p.dir = 1
            p.invuln = 999999 // the trace cannot death-reset mid-window
            p.power = 'cyan'  // two bubbles in flight: the wobble index walks
            const trace = []
            for (let t = 0; t < 200; t++) {
                step(g, [{ fire: t === 0 || t === 40 }])
                trace.push(g.bubbles.map((b) => `${b.x.toFixed(6)},${b.y.toFixed(6)},${b.trapped ? 1 : 0}`).join(';'))
                for (const ev of g.events) {
                    if (ev.type === 'trap' || ev.type === 'escape' || ev.type === 'pop' || ev.type === 'popFree') trace.push(`ev:${ev.type}:${ev.id ?? ''}@${g.levelT}`)
                }
                g.events.length = 0
            }
            return trace.join('|')
        }
        const early = flightOf(false)
        const late = flightOf(true)
        const traps = (s) => (s.match(/ev:trap/g) || []).length
        ok(early === late && traps(early) >= 1,
            'two cave entries present the same bubble flight — the wobble rides the cave clock (#7607 stage 8)',
            `early==late: ${early === late}, traps=${traps(early)} (the old law's 4080-tick head start shifts every phase)`)
    }
}

// --------------------------------------------------------------- win path ----
console.log('win path (testbed)')
{
    const gs = makeGame(0)
    gs.lives = 9
    let cleared = 0
    for (let lvl = 0; lvl < LEVEL_COUNT; lvl++) {
        gs.level = lvl
        gs.lv = L.genLevel(lvl)
        gs.lv._g = null
        gs.door = { x: (gs.lv.door.col + 0.5) * CELL, y: FIELD_Y0 + gs.lv.door.row * CELL - 12, open: false }
        gs.enemies = []
        gs.levelPhase = 'play'
        step(gs, {})
        if (!gs.door.open) break
        gs.players[0].x = gs.door.x; gs.players[0].y = gs.door.y
        step(gs, {})
        if (gs.levelPhase !== 'clear') break
        cleared++
        for (let i = 0; i < CFG.clearPause + 2 && gs.levelPhase === 'clear'; i++) step(gs, {})
    }
    ok(gs.end === 'win' && cleared === LEVEL_COUNT, `the door-chain carries the game through all ${LEVEL_COUNT} levels to WIN`, `cleared=${cleared}`)
}

// ---------------------------------------------------------- event cover ----
// #9456: every event type the sim emits must be answered by the UI, or sit on
// a declared internal-only list. The silent-lightning gap was a `zapKill`
// nobody handled: the sim paid the volley and the screen never showed it.
{
    const SIM_SRC = readFileSync('src/games/BubbleBobble/sim.js', 'utf8')
    const UI_SRC = readFileSync('src/games/BubbleBobble/index.jsx', 'utf8')
    const emitted = new Set([...SIM_SRC.matchAll(/type: '(\w+)'/g)].map((m) => m[1]))
    const handled = new Set([...UI_SRC.matchAll(/e\.type === '(\w+)'/g)].map((m) => m[1]))
    // internal-only: `score` rides inside the kill events (pop/fruit/zapKill
    // each say their own points), `screenReset` is a sim phase marker the UI
    // never draws. Everything else is a player-facing beat.
    const INTERNAL = ['score', 'screenReset']
    const missing = [...emitted].filter((t) => !handled.has(t) && !INTERNAL.includes(t))
    ok(missing.length === 0, 'every sim event has a UI answer (#9456)', `unhandled: ${missing.join(',')}`)
}

// ------------------------------------------------------------- mutants ----
if (process.argv.includes('--mutate')) {
    console.log('mutants (must die)')
    const SIM = 'src/games/BubbleBobble/sim.js'
    const LEVELS = 'src/games/BubbleBobble/levels.js'
    const PLANNER = 'src/games/BubbleBobble/planner.js'
    const MUTANTS = [
        ['trapped enemies never escape', SIM, 'escapeTicks: 300,', 'escapeTicks: 9999999,'],
        ['door opens while enemies live', SIM, 'const cleared = gs.enemies.length === 0', 'const cleared = gs.enemies.length >= 0'],
        ['chain pay never escalates', LEVELS, 'base * CHAIN_LADDER[Math.min(CHAIN_LADDER.length - 1, chainIndex)]', 'base * CHAIN_LADDER[0]'],
        ['lightning clears Blubba again', SIM, '    // von Blubba is unkillable — the lightning passes right through him\n}', '    if (gs.blubbas.length) { gs.blubbas = []; gs.events.push({ type: \'blubbaGone\' }) }\n}'],
        ['Blubba clock runs during chains', SIM, '    if (!gs.bubbles.some((b) => b.trapped)) {', '    if (true) {'],
        ['bubbles stick to the side walls', SIM, 'if (b.vx < 0) b.vx = -b.vx * 0.5', 'b.vx = 0'],
        ['ceiling bubbles stop drifting', SIM, 'b.vx = Math.sin((gs.levelT + (b.wob ?? b.id) * 31) / 34) * 0.28', 'b.vx = 0'],
        ['the bubble flight rides the global tick again (#7607)', SIM, 'b.vx = Math.sin((gs.levelT + (b.wob ?? b.id) * 31) / 34) * 0.28', 'b.vx = Math.sin((gs.tick + b.id * 31) / 34) * 0.28'],
        ['Blubba outruns the green power', SIM, 'blubbaSpd: 1.3,', 'blubbaSpd: 2.05,'],
        ['Blubba ramp outruns the green power', SIM, 'blubbaRampCap: 1.45,', 'blubbaRampCap: 2.05,'],
        ['the escape promise breaks again (90t warn)', SIM, 'hurryTicks: 300,', 'hurryTicks: 90,'],
        ['Blubba budget reverts to the anti-proportional ramp', LEVELS, 'blubbaAt: workBudget(kinds.length, isBossLevel(level)), // the coverage law (#7288): budget >= work x headroom', 'blubbaAt: Math.max(2400, 5400 - level * 30),'],
        ['the boss gets no trap-cycle allowance', LEVELS, 'const units = roster + (boss ? BLUBBA_BOSS_UNITS - 1 : 0)', 'const units = roster'],
        ['the hunt predicts the floater sweep on the wrong period', PLANNER, 'const px = ang ? 46 : 64, ax = ang ? 1.3 : 0.75', 'const px = ang ? 46 : 48, ax = ang ? 1.3 : 0.75'],
        ['the rage burst never cools', SIM, 'angryTicks: 180,', 'angryTicks: 9999999,'],
        ['the rage burst cools instantly', SIM, 'angryTicks: 180,', 'angryTicks: 1,'],
        ['fruit decay never steps down (#7378)', SIM, 'const pts = FRUIT_POINTS[it.fruit % FRUIT_POINTS.length] / (2 ** stage)', 'const pts = FRUIT_POINTS[it.fruit % FRUIT_POINTS.length]'],
        ['monsta never switches (#7605)', SIM, 'hunting = ((gs.levelT + e.phase) % (2 * CFG.monstaSwitch)) < CFG.monstaSwitch', 'hunting = false'],
        ['monsta outruns the fairness band (#7605)', SIM, 'monstaSpd: 1.2,', 'monstaSpd: 2.05,'],
        ['the water slows the gouyu again (#8713)', SIM, 'e.kind !== \'pulppul\' && e.kind !== \'gouyu\' && e.y + 8 > waterTop', 'e.kind !== \'pulppul\' && e.y + 8 > waterTop'],
        ['the pool never draws the gouyu (#8713)', LEVELS, 'const pool = [\'zenchan\', \'gouyu\',', 'const pool = [\'zenchan\', \'zenchan\','],
        ['the clock never prices waiting (#7607)', PLANNER, '&& gs.levelT - gs.progressT >= CFG.stallTicks) {', '&& gs.levelT - gs.progressT >= 1e9) {'],
        ['the climb never prices its flight (#7607)', PLANNER, 'function climbFlightThreat(gs, p, cx, margin = 18) {', 'function climbFlightThreat(gs, p, cx, margin = 18) { return false'],
        ['the climb never prices the floater sweep (#8651)', PLANNER, '&& Math.abs(ep[k].y - arc[k]) < 13) return true', '&& Math.abs(ep[k].y - arc[k]) < 13 && false) return true'],
        ['the fall never prices its landing (#7607)', PLANNER, 'if (!p.onGround && hotThreat) {', 'if (!p.onGround && hotThreat && false) {'],
        ['the convergence is never answered (#7607)', PLANNER, 'if (slotFree && p.onGround && hd >= 16 && hd < 130 && Math.abs(hunter.y - p.y) < 14', 'if (slotFree && p.onGround && hd >= 16 && hd < 130 && Math.abs(hunter.y - p.y) < 14 && false'],
        ['the pop never owns the dodge (#7607)', PLANNER, '            dodgeYields = true', '            dodgeYields = false'],
        ['the climb never prices the escape clock (#8667)', PLANNER, 'const tooLate = climb.r < pr && climb.len * 36 > clock', 'const tooLate = climb.r < pr && climb.len * 36 > clock && false'],
        ['the horizon forgets the pincer again (#8667)', PLANNER, 'if (t === \'escape\') { score -= 200; escapedAt = k; break }', 'if (t === \'escape\') { score -= 200; escapedAt = k; done = true; break }'],
    ]
    const files = {}
    let died = 0
    for (const [name, file, from, to] of MUTANTS) {
        files[file] = files[file] || readFileSync(file, 'utf8')
        if (!files[file].includes(from)) { ok(false, `mutant ${name}: anchor missing`); continue }
        plant(file, files[file].replace(from, to))
        const res = spawnSync('node', ['scripts/bobcheck.mjs'], { encoding: 'utf8' })
        if (res.status !== 0) { died++; ok(true, `mutant ${name} caught`) }
        else ok(false, `mutant ${name} SURVIVED`)
        pull(file)
    }
    ok(died === MUTANTS.length, 'all mutants die', `${died}/${MUTANTS.length}`)
}

console.log(fails ? `FAIL ${fails} (pass ${passes})` : `PASS ${passes}`)
process.exit(fails ? 1 : 0)
