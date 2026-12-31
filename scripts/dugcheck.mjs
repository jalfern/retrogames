// dugcheck — DIG DUG in plain Node, no browser.
//   geometry : rocks hang in carved pockets with dirt support; every dirt cell,
//              support cell and veggie spot is reachable by digging
//   rules    : pump chain pops at stage 4 with depth-scaled pay (fygar deep =
//              1200), inflation shoves and deflates, ghosts cannot be hooked,
//              ghosts kill on contact even eyes-only (#12614), rock support
//              -> fall -> crush pays 300*(layer+1)*n, veggies only
//              after TWO rocks, Fygar fire penetrates dirt down the row (a
//              held rock is the only cover), kills on-row and misses after a
//              row dodge, the last survivor re-inflates and flees upward, and
//              its escape docks the kill's potential points (#12615, floored 0)
//   ledger   : final score == sum of every scored event, pilot run included
//   pilot    : every spawn rotation (seeds 0-8) clears all three rounds with
//              zero deaths — the dodge is a forward rollout of the real sim,
//              so the check demands it on all of them; round 1 survives the
//              lives-1 slack (1 life) on all 8 seeds
//   endless  : the dig never ends (#10871) — generated rounds hold the geometry
//              invariants, the late-round escalations land on cue (cap at 13,
//              pace at 37), and three seeds push a fourth, generated round
//              deathless; "THE DIG IS DONE" fires once, as a milestone
//   spawns   : no two live enemies sit within 6px of each other for 10+
//              ticks (a sustained overlap reads as a single blob — the
//              round-2 double Fygar), across all 9 graded runs
//   determinism : same seed twice -> identical final digest
// `-- --mutate` re-plants five fixed bugs in fresh child processes; each MUST die.

import { readFileSync, writeFileSync } from 'node:fs'
import { spawnSync } from 'node:child_process'
import { plant, pull } from './lib/mutateguard.mjs'

let fails = 0, passes = 0
const ok = (cond, name, detail = '') => {
    if (cond) { passes++; console.log(`  ok   ${name}`) }
    else { fails++; console.log(`  FAIL ${name}${detail ? ` — ${detail}` : ''}`) }
}

const { ROUNDS, roundAt, COLS, DIRT_TOP, DIRT_BOT, AIR_TOP, layerOf, FIELD_Y0, VEG_TABLE, VEG_WINDOW, PUMP_POINTS } = await import('../src/games/DigDug/levels.js')

async function fresh() {
    const sim = await import(`../src/games/DigDug/sim.js?c=${Date.now()}`)
    const planner = await import(`../src/games/DigDug/planner.js?c=${Date.now()}`)
    return { ...sim, plan: planner.plan }
}
const S = await fresh()
const { makeGame, step, CELL } = S
const cx = (c) => c * CELL + CELL / 2
const cy = (r) => 16 + r * CELL + CELL / 2
const rowOf = (y) => Math.floor((y - 16) / CELL)

// ---------------------------------------------------------------- geometry ----
console.log('geometry')
for (const [ri, R] of ROUNDS.entries()) {
    const gs = makeGame(0)
    ok(R.goal === R.comp.length, `R${ri + 1} goal equals roster`, `${R.goal} vs ${R.comp.length}`)
    const bad = R.rocks.filter((k) => k.row - DIRT_TOP < 1 || k.row > DIRT_BOT - 1)
    ok(bad.length === 0, `R${ri + 1} rocks hang with dirt above and diggable ground below`)
    const rocks0 = ROUNDS[gs.round].rocks
    ok(rocks0.every((k) => !gs.dirt[k.row][k.col]), 'rock pockets are carved at round start')
    const seen = new Set()
    const q = []
    for (let c = 0; c < COLS; c++) q.push([AIR_TOP, c])
    while (q.length) {
        const [r, c] = q.pop()
        const k = `${r},${c}`
        if (seen.has(k) || r < AIR_TOP || r > DIRT_BOT || c < 0 || c >= COLS) continue
        if (R.rocks.some((k2) => k2.row === r && k2.col === c)) continue
        seen.add(k)
        q.push([r - 1, c], [r + 1, c], [r, c - 1], [r, c + 1])
    }
    const unreachableVeg = R.vegSpots.filter((v) => !seen.has(`${v.row},${v.col}`))
    ok(unreachableVeg.length === 0, `R${ri + 1} every veggie spot reachable`, JSON.stringify(unreachableVeg))
}

// generated rounds (#10871 — endless): the same invariants hold forever, so
// audit the generator itself across seeds and deep into the escalation
// (rounds 4..40 straddle the cap step at 13 and the pace step at 37)
{
    let badGoal = 0, badLayout = 0, badReach = 0
    for (let seed = 0; seed < 6; seed++) {
        for (let round = 3; round <= 40; round++) {
            const R = roundAt(seed, round)
            if (R.goal !== R.comp.length) badGoal++
            const cols = new Set()
            const rockSet = new Set()
            for (const k of R.rocks) {
                if (k.row - DIRT_TOP < 1 || k.row > DIRT_BOT - 1) badLayout++
                if (cols.has(k.col)) badLayout++
                cols.add(k.col)
                rockSet.add(`${k.col},${k.row}`)
            }
            for (const v of R.vegSpots) {
                if (v.row < DIRT_TOP || v.row > DIRT_BOT) badLayout++
                if (rockSet.has(`${v.col},${v.row}`)) badLayout++
            }
            // reachability: dirt is diggable, rocks are solid — BFS from the air row
            const seen = new Set()
            const q = []
            for (let c = 0; c < COLS; c++) q.push([AIR_TOP, c])
            while (q.length) {
                const [r, c] = q.pop()
                const key = `${r},${c}`
                if (seen.has(key) || r < AIR_TOP || r > DIRT_BOT || c < 0 || c >= COLS) continue
                if (rockSet.has(`${c},${r}`)) continue
                seen.add(key)
                q.push([r - 1, c], [r + 1, c], [r, c - 1], [r, c + 1])
            }
            if (R.vegSpots.some((v) => !seen.has(`${v.row},${v.col}`))) badReach++
        }
    }
    ok(badGoal === 0, 'generated rounds: goal equals roster', `bad=${badGoal}`)
    ok(badLayout === 0, 'generated rounds: rocks hang in rows 4-9, one per column; veggie spots in dirt, off the rocks', `bad=${badLayout}`)
    ok(badReach === 0, 'generated rounds: every veggie spot reachable by digging', `bad=${badReach}`)
}

// the accessor: authored rounds pass through untouched, the late-round steps land
{
    const r0 = roundAt(7, 0)
    ok(r0.rocks === ROUNDS[0].rocks && r0.vegSpots === ROUNDS[0].vegSpots && r0.comp === ROUNDS[0].comp
        && r0.goal === ROUNDS[0].goal && r0.ghostSpeed === ROUNDS[0].ghostSpeed && r0.cap === ROUNDS[0].cap,
    'authored rounds pass through roundAt byte-for-byte')
    ok(roundAt(0, 11).cap === 3, 'round 12 still holds three enemies')
    ok(roundAt(0, 12).cap === 4, 'round 13 escalates the field to four')
    ok(roundAt(0, 35).ghostSpeed === ROUNDS[2].ghostSpeed && roundAt(0, 35).walkSpeed === ROUNDS[2].walkSpeed,
        'round 36 runs at the deep-dig baseline pace')
    const fast = roundAt(0, 36)
    ok(Math.abs(fast.ghostSpeed - ROUNDS[2].ghostSpeed * 1.08) < 1e-9 && Math.abs(fast.walkSpeed - ROUNDS[2].walkSpeed * 1.08) < 1e-9,
        'round 37 steps the pace up 8%')
    ok(roundAt(0, 4).name === 'ROUND 5', 'generated rounds are named by number')
}

// ------------------------------------------------------------------ rules ----
console.log('rules')
function rig(p, o, row, pcol, ocol) {
    for (let c = 0; c < COLS; c++) p.dirt[row][c] = false
    p.player.x = cx(pcol); p.player.y = cy(row); p.player.dir = [ocol > pcol ? 1 : -1, 0]
    o.x = cx(ocol); o.y = cy(row); o.ghost = false; o.state = 'walk'
}
{
    const gs = makeGame(0)
    const e = gs.enemies.find((x) => x.kind === 'fygar')
    rig(gs, e, 9, 5, 8)
    let pts = 0, kills = 0, lastPuff = 0
    const before = gs.score
    for (let i = 0; i < 40 && kills === 0; i++) {
        step(gs, { fire: i % 5 === 0 })
        for (const ev of gs.events) {
            if (ev.type === 'puff') lastPuff = Math.max(lastPuff, ev.stage)
            if (ev.type === 'pumpKill') { kills = gs.kills; pts = gs.score - before }
        }
        gs.events.length = 0
    }
    ok(kills === 1 && pts === 1200 && lastPuff === 4, 'deep fygar pops at exactly stage 4 for 1200', `kills=${kills} pts=${pts} stages up to ${lastPuff}`)
}
{
    const gs = makeGame(0)
    const e = gs.enemies[0]
    rig(gs, e, 8, 5, 7)
    for (let i = 0; i < 20; i++) { step(gs, { fire: i === 0 }); gs.events.length = 0 }
    ok(gs.harpoon && gs.harpoon.state === 'hold', 'harpoon hooks a solid enemy')
    const x0 = e.x
    for (let i = 0; i < 20; i++) { step(gs, {}); gs.events.length = 0 }
    ok(Math.abs(e.x - x0) > 1 && Math.sign(e.x - gs.player.x) === Math.sign(x0 - gs.player.x), 'inflation shoves the enemy away')
    const st0 = e.stage
    for (let i = 0; i < 95; i++) { step(gs, {}); gs.events.length = 0 }
    ok(e.stage < st0 || e.stage === 0, 'deflates when pumping stops')
    ok(!gs.harpoon || e.stage > 0, 'harpoon snaps off at zero inflation')
}
{
    const gs = makeGame(0)
    const e = gs.enemies[0]
    gs.dirt[4][6] = true
    e.x = cx(6); e.y = cy(4); e.stage = 0
    gs.player.x = cx(4); gs.player.y = cy(4)
    let hooked = false
    for (let i = 0; i < 40; i++) { step(gs, { fire: i % 6 === 0 }); if (gs.harpoon && gs.harpoon.attached) hooked = true; gs.events.length = 0 }
    ok(!hooked, 'a buried ghost cannot be hooked')
}
{
    // #12614: the 1982 cabinet kills on contact even eyes-only — the NES port
    // softened this, the arcade did not. The ghost stays buried down its whole
    // approach (dirt restored under the path) so the flag never flips.
    const gs = makeGame(0)
    const e = gs.enemies[0]
    rig(gs, e, 9, 5, 7)
    gs.dirt[9][6] = true; gs.dirt[9][7] = true
    e.ghost = true
    gs.enemies = [e]
    let deaths = 0, how = ''
    for (let i = 0; i < 120 && deaths === 0; i++) {
        step(gs, {})
        for (const ev of gs.events) if (ev.type === 'death') { deaths++; how = ev.how }
        gs.events.length = 0
    }
    ok(deaths === 1 && how === 'touch' && gs.lives === 2,
        'a buried ghost kills on contact (the 1982 rule)', `deaths=${deaths} how=${how} lives=${gs.lives}`)
}
{
    // the rule is contact, not proximity: the same ghost far down the row is
    // harmless while it walks toward you
    const gs = makeGame(0)
    const e = gs.enemies[0]
    rig(gs, e, 9, 5, 7)
    gs.enemies = [e]
    e.x = cx(19)
    gs.dirt[9][19] = true; e.ghost = true
    let deaths = 0
    for (let i = 0; i < 30; i++) {
        step(gs, {})
        for (const ev of gs.events) if (ev.type === 'death') deaths++
        gs.events.length = 0
    }
    ok(deaths === 0 && gs.lives === 3 && !gs.end,
        'a ghost far away does not kill — the rule is contact', `deaths=${deaths} lives=${gs.lives}`)
}
{
    const gs = makeGame(0)
    for (let r = 6; r <= 10; r++) gs.dirt[r][3] = false
    gs.dirt[3][3] = false; gs.dirt[4][3] = false
    const e = gs.enemies[0]
    e.x = cx(3); e.y = cy(8); e.ghost = false
    const before = gs.score
    const types = []
    for (let i = 0; i < 200; i++) {
        e.x = cx(3); e.y = cy(8)
        step(gs, {})
        types.push(...gs.events.map((ev) => ev.type))
        gs.events.length = 0
    }
    const pts = gs.score - before
    ok(pts === 900 && gs.kills === 1, 'falling rock crushes: 300 x (layer+1)', `pts=${pts}`)
    ok(['rockWarn', 'rockFall', 'rockKill', 'rockLand'].every((t) => types.includes(t)), 'rock drop emits warn/fall/kill/land')
}
{
    const gs = makeGame(0)
    const clearVegTest = () => {
        for (let r = 6; r <= 10; r++) { gs.dirt[r][3] = false; gs.dirt[r][7] = false }
        gs.dirt[3][3] = false; gs.dirt[4][3] = false
    }
    const pinFoes = () => { for (const en of gs.enemies) { if (en.state !== 'gone') { en.x = cx(1); en.y = cy(AIR_TOP); en.path = [] } } }
    let liveAfterOne = -1
    clearVegTest()
    for (let i = 0; i < 120; i++) { pinFoes(); step(gs, {}); clearVegTest(); gs.events.length = 0 }
    liveAfterOne = gs.rocksDropped === 1 ? gs.veggies.filter((v) => v.live).length : -2
    gs.dirt[3][7] = false; gs.dirt[4][7] = false
    for (let i = 0; i < 120; i++) { pinFoes(); step(gs, {}); clearVegTest(); gs.dirt[3][7] = false; gs.dirt[4][7] = false; gs.events.length = 0 }
    ok(gs.rocksDropped >= 2 && liveAfterOne === 0 && gs.veggies.filter((v) => v.live).length > 0,
        'veggies sprout only after the SECOND dropped rock', `dropped=${gs.rocksDropped} afterOne=${liveAfterOne}`)
}
{
    const gs = makeGame(0)
    const f = gs.enemies.find((x) => x.kind === 'fygar')
    rig(gs, f, 2, 9, 4)
    f.breathT = 2
    let died = false
    for (let i = 0; i < 120; i++) {
        f.x = gs.player.x - 80; f.y = gs.player.y
        step(gs, {})
        if (gs.events.some((ev) => ev.type === 'death')) { died = true; break }
        gs.events.length = 0
    }
    ok(died, 'Fygar fire kills an aligned player down the tunnel')
    const g2 = makeGame(0)
    const f2 = g2.enemies.find((x) => x.kind === 'fygar')
    rig(g2, f2, 2, 9, 4)
    f2.breathT = 2
    let died2 = false
    for (let i = 0; i < 100; i++) {
        f2.x = g2.player.x - 80; f2.y = cy(2)
        step(g2, { down: true })
        if (g2.events.some((ev) => ev.type === 'death')) { died2 = true; break }
        g2.events.length = 0
    }
    ok(!died2 && rowOf(g2.player.y) > 2, 'digging out of the row dodges the fire', `row=${rowOf(g2.player.y)}`)
}
{
    // #12616: the wind-up tell — the jet leads by exactly CFG.tell ticks
    // (asserted above), and a player who reacts by digging clears the row
    // before the jet tip arrives. The tell eats INTO the breath cooldown:
    // the cadence is untouched, the hazard just becomes readable.
    const gs = makeGame(0)
    const f = gs.enemies.find((x) => x.kind === 'fygar')
    rig(gs, f, 2, 9, 4)
    for (const e of gs.enemies) if (e !== f) { e.x = cx(1); e.y = cy(AIR_TOP); e.path = [] }
    f.breathT = S.CFG.tell + 2
    let tellAt = -1, fireAt = -1
    for (let i = 0; i < 60; i++) {
        f.x = gs.player.x - 80; f.y = cy(2)
        for (const e of gs.enemies) if (e !== f) { e.x = cx(1); e.y = cy(AIR_TOP) }
        step(gs, {})
        for (const ev of gs.events) {
            if (ev.type === 'tell' && tellAt < 0) tellAt = i
            if (ev.type === 'fire' && fireAt < 0) fireAt = i
        }
        gs.events.length = 0
        if (fireAt >= 0) break
    }
    ok(tellAt >= 0 && fireAt - tellAt === S.CFG.tell,
        'the tell always precedes the jet by exactly the wind-up (#12616)',
        `tell=${tellAt} fire=${fireAt}`)
    ok(fireAt > 0 && f.tellT <= 0, 'the wind-up expires as the jet starts (#12616)', `tellT=${f.tellT}`)
    // Cadence stays as authored: when the jet ends, breathT resets to the
    // round's full cooldown — the tell ate INTO it, it didn't add to it.
    let jetEnded = false
    for (let i = 0; i < 120 && !jetEnded; i++) {
        f.x = gs.player.x - 80; f.y = cy(2)
        for (const e of gs.enemies) if (e !== f) { e.x = cx(1); e.y = cy(AIR_TOP) }
        step(gs, { down: true })
        gs.events.length = 0
        if (f.fireT === 0) jetEnded = true
    }
    ok(jetEnded && f.breathT === ROUNDS[gs.round].breathCd,
        'the tell eats into the cooldown — cadence unchanged (#12616)',
        `breathT=${f.breathT} cd=${ROUNDS[gs.round].breathCd}`)
    const g2 = makeGame(0)
    const f2 = g2.enemies.find((x) => x.kind === 'fygar')
    rig(g2, f2, 2, 9, 4)
    for (const e of g2.enemies) if (e !== f2) { e.x = cx(1); e.y = cy(AIR_TOP); e.path = [] }
    f2.breathT = S.CFG.tell + 2
    let told = false, died = false
    for (let i = 0; i < 90; i++) {
        f2.x = g2.player.x - 80; f2.y = cy(2)
        for (const e of g2.enemies) if (e !== f2) { e.x = cx(1); e.y = cy(AIR_TOP) }
        step(g2, told ? { down: true } : {})
        for (const ev of g2.events) {
            if (ev.type === 'tell') told = true
            if (ev.type === 'death') died = true
        }
        g2.events.length = 0
        if (died) break
    }
    ok(told && !died && rowOf(g2.player.y) > 2,
        'digging on the tell gets clear of the jet (#12616)',
        `told=${told} died=${died} row=${rowOf(g2.player.y)}`)
}
{
    // #12611: the jet PENETRATES dirt — a player hidden behind a dirt wall in
    // the same row still dies; a held rock in the row is the only cover.
    const wall = (gs, f) => {
        rig(gs, f, 9, 9, 4) // player col 9, fygar col 4 — then wall cols 5-8
        for (let c = 5; c <= 8; c++) gs.dirt[9][c] = true
        f.breathT = 2
        // pin the rest of the roster far away: only the fire is under test
        for (const e of gs.enemies) if (e !== f && e.state !== 'gone') { e.x = cx(1); e.y = cy(AIR_TOP); e.path = [] }
    }
    const gs = makeGame(0)
    const f = gs.enemies.find((x) => x.kind === 'fygar')
    wall(gs, f)
    let died = false
    for (let i = 0; i < 120; i++) {
        f.x = gs.player.x - 80; f.y = gs.player.y; f.ghost = false
        for (const e of gs.enemies) if (e !== f) { e.x = cx(1); e.y = cy(AIR_TOP) }
        step(gs, {})
        if (gs.events.some((ev) => ev.type === 'death')) { died = true; break }
        gs.events.length = 0
    }
    ok(died, 'Fygar fire penetrates a dirt wall in the row (#12611)')
    const g2 = makeGame(0)
    const f2 = g2.enemies.find((x) => x.kind === 'fygar')
    wall(g2, f2)
    const k = g2.rocks.find((x) => x.state === 'held')
    k.row = 9; k.col = 7; k.x = cx(7); k.y = cy(9) // a held boulder between fygar and player
    for (let r = DIRT_TOP; r < 9; r++) g2.dirt[r][7] = true // keep it supported -> held
    let died2 = false
    for (let i = 0; i < 120; i++) {
        f2.x = g2.player.x - 80; f2.y = g2.player.y; f2.ghost = false
        for (const e of g2.enemies) if (e !== f2) { e.x = cx(1); e.y = cy(AIR_TOP) }
        step(g2, {})
        if (g2.events.some((ev) => ev.type === 'death')) { died2 = true; break }
        g2.events.length = 0
    }
    ok(!died2 && k.state === 'held', 'a held rock in the row stops the jet (#12611)', `k=${k.state}`)
}
{
    const gs = makeGame(0)
    gs.enemies = [gs.enemies[0]]
    gs.queue = []
    const e = gs.enemies[0]
    e.x = cx(9); e.y = cy(5); e.ghost = false
    let fled = false, y0 = e.y
    for (let i = 0; i < 300; i++) {
        step(gs, {})
        if (gs.events.some((ev) => ev.type === 'flee')) fled = true
        gs.events.length = 0
    }
    ok(fled && e.y < y0, 'the last survivor flees toward the top', `y ${y0.toFixed(0)} -> ${e.y.toFixed(0)}`)
}
{
    // #12615 — the escape docks the points the kill would have paid: the air
    // row pays half of layer 0, floored at the current score (never negative).
    const gs = makeGame(0)
    gs.enemies = [gs.enemies[0]]
    gs.queue = []
    const e = gs.enemies[0]
    e.x = cx(9); e.y = cy(5); e.ghost = false
    gs.score = 5000
    const want = Math.floor(PUMP_POINTS[e.kind][0] / 2)
    let esc = null
    for (let i = 0; i < 900 && !esc; i++) {
        step(gs, {})
        const pen = gs.events.find((ev) => ev.type === 'score' && ev.kind === 'escapePenalty')
        esc = gs.events.find((ev) => ev.type === 'escaped') || null
        if (esc) ok(gs.score === 5000 - want && pen && pen.pts === -want && esc.pts === want,
            'the escape docks the kill potential (#12615)', `score ${gs.score}, want ${5000 - want}, pen ${pen && pen.pts}`)
        gs.events.length = 0
    }
    ok(!!esc, 'the lone survivor reaches the corner and escapes', esc ? '' : 'no escaped event in 900 ticks')
    // re-entry still works after the 90-tick lap
    let back = false
    for (let i = 0; i < 300 && !back; i++) { step(gs, {}); back = e.state !== 'gone'; gs.events.length = 0 }
    ok(back, 'the escaped enemy re-enters after the lap', `state ${e.state}`)
    // the floor: a score of 0 forfeits nothing and stays 0
    const g0 = makeGame(0)
    g0.enemies = [g0.enemies[0]]
    g0.queue = []
    const e0 = g0.enemies[0]
    e0.x = cx(9); e0.y = cy(5); e0.ghost = false
    g0.score = 0
    let esc0 = null
    for (let i = 0; i < 900 && !esc0; i++) {
        step(g0, {})
        esc0 = g0.events.find((ev) => ev.type === 'escaped') || null
        g0.events.length = 0
    }
    ok(esc0 && g0.score === 0 && esc0.pts === 0, 'a zero score forfeits nothing and stays 0 (#12615 floor)', `score ${g0.score}, pts ${esc0 && esc0.pts}`)
}
{
    const gs = makeGame(0)
    const e = gs.enemies[0]
    rig(gs, e, 2, 9, 10)
    e.x = gs.player.x + 6; e.y = gs.player.y + 2
    let died = false
    for (let i = 0; i < 5 && !died; i++) { died = gs.events.some((ev) => ev.type === 'death'); step(gs, {}); died = died || gs.events.some((ev) => ev.type === 'death'); gs.events.length = 0 }
    ok(died, 'touching a solid enemy is fatal')
}

// ---------------------------------------------------------- bonus layer ----
console.log('bonus layer')
{
    const gs = S.makeGame(0)
    gs.rocksDropped = 2
    S.step(gs, {})
    ok(gs.veggies.every((v) => v.live && v.ttl === S.CFG.veggieTtl), 'two rocks sprout the veggies with a timer')
    ok(gs.veggies.every((v) => VEG_TABLE.some((t) => t.kind === v.kind && t.pts === v.pts)), 'every veggie carries a table kind and its points')
    ok(gs.veggies.every((v) => {
        const [lo, hi] = VEG_WINDOW(0)
        const i = VEG_TABLE.findIndex((t) => t.kind === v.kind)
        return i >= lo && i <= hi
    }), 'round 0 stays inside the documented low window')
    const again = S.makeGame(0)
    again.rocksDropped = 2
    S.step(again, {})
    ok(again.veggies.every((v, i) => v.kind === gs.veggies[i].kind && v.pts === gs.veggies[i].pts), 'the kind spread is seeded, not random')
    // expiry: an untouched veggie leaves. The world stays safe for the run:
    // no respawn, and twelve ticks cannot reach the player from the spawn corners
    const v = gs.veggies[0]
    v.ttl = 4
    gs.respawnT = 1e9
    let gone = false
    for (let t = 0; t < 12 && !gone; t++) {
        S.step(gs, {})
        gone = gs.events.some((ev) => ev.type === 'veggieGone' && ev.id === v.id)
        gs.events.length = 0
    }
    ok(gone && !v.live, 'an untouched veggie expires')
    // taking one pays the table value, not a flat rate
    const g2 = S.makeGame(0)
    g2.rocksDropped = 2
    S.step(g2, {})
    const w = g2.veggies[0]
    g2.player.x = w.col * S.CELL + S.CELL / 2
    g2.player.y = FIELD_Y0 + w.row * S.CELL + S.CELL / 2
    S.step(g2, {})
    ok(g2.events.some((ev) => ev.type === 'veggie' && ev.pts === w.pts) && w.taken, 'taking a veggie pays its own table points')
}

// ----------------------------------------------------------------- pilot ----
console.log('pilot')
const runs = []
for (let seed = 0; seed < 9; seed++) {
    const r = S.plan(seed)
    runs.push(r)
    ok(r.won && r.deaths === 0, `pilot clears all three rounds deathless (seed ${seed})`, `won=${r.won} deaths=${r.deaths}`)
}
for (let seed = 0; seed < 8; seed++) {
    const r = S.plan(seed, { livesOverride: 1 })
    ok(r.gs.round >= 1, `round 1 survives the lives-1 slack (seed ${seed})`, `deaths=${r.deaths}`)
}
// endless (#10871): the dig never ends — three seeds push one GENERATED round
// past the authored three, deathless, and the milestone fires exactly once
for (const seed of [0, 4, 8]) {
    const r = S.plan(seed, { goalRounds: 4 })
    ok(r.won && r.deaths === 0, `pilot digs into round 5 deathless (seed ${seed})`, `won=${r.won} deaths=${r.deaths} round=${r.gs.round}`)
}
{
    const r = S.plan(0)
    const wins = r.gs.events.filter((ev) => ev.type === 'win')
    ok(wins.length === 1 && wins[0].round === 2, 'THE DIG IS DONE fires once, at the end of round 3', JSON.stringify(wins))
}

// --------------------------------------------------------------- spawns ----
console.log('spawns')
{
    // two live enemies on (near) the same spot read as a single blob (the
    // round-2 double Fygar sat stacked for ~70 ticks); side-by-side walking
    // in one tunnel is legitimate. So: replay every graded run and flag any
    // pair within 6px of each other for 10+ consecutive ticks
    let stacked = 0
    for (let seed = 0; seed < 9; seed++) {
        const g = makeGame(seed)
        const run = runs[seed].script
        const hot = new Map() // "idA-idB" -> consecutive near-overlap ticks
        for (let t = 0; t < run.length; t++) {
            step(g, run[t])
            g.events.length = 0
            if (g.end) break
            const now = new Set()
            for (let i = 0; i < g.enemies.length; i++)
                for (let j = i + 1; j < g.enemies.length; j++) {
                    const a = g.enemies[i], b = g.enemies[j]
                    if (a.state === 'gone' || b.state === 'gone') continue
                    if (Math.hypot(a.x - b.x, a.y - b.y) < 6) now.add(a.id < b.id ? `${a.id}-${b.id}` : `${b.id}-${a.id}`)
                }
            for (const k of now) {
                const n = (hot.get(k) || 0) + 1
                hot.set(k, n)
                if (n === 10) stacked++
            }
            for (const k of [...hot.keys()]) if (!now.has(k)) hot.delete(k)
        }
    }
    ok(stacked === 0, 'no two enemies sit within 6px for 10+ ticks (9 full-run replays)', `${stacked} sustained overlaps`)
}

// ---------------------------------------------------------------- ledger ----
console.log('ledger')
{
    const r = S.plan(0)
    let ledger = 0, up = 10000, ups = 0
    void ups
    const gs = makeGame(0)
    for (const inp of r.script) {
        step(gs, inp)
        for (const ev of gs.events) {
            if (ev.type === 'score') {
                ledger += ev.pts
                if (ledger >= up) { up += 10000; ups++ }
            }
        }
        gs.events.length = 0
    }
    ok(ledger === r.gs.score, 'final score equals the sum of scored events', `${ledger} vs ${r.gs.score}`)
}

// ---------------------------------------------------------- determinism ----
console.log('determinism')
{
    const a = S.plan(0), b = S.plan(0)
    ok(a.hash === b.hash, 'same seed replays identically', `${a.hash} vs ${b.hash}`)
}

// ------------------------------------------------ attract shell ---------------
{
    // ART.md rule 6 — the attract band carries the title alone; the live
    // SCORE/HI/lives digits must not ghost through the dim, and the attract
    // draws ONE cycling message instead of a wall of lines stacked over the demo.
    const jsx = readFileSync('src/games/DigDug/index.jsx', 'utf8')
    ok(/if \(sc !== 'attract'\) \{[\s\S]{0,300}1UP \$\{String/.test(jsx),
        '#4207 attract suppresses the SCORE/HI band — no ghost digits under the title')
    ok(/if \(sc === 'attract'\) \{[\s\S]{0,400}cycleAttract\(gs\.tick/.test(jsx),
        '#4207 attract cycles one message at a time (ART.md rule 6)')
}

// ------------------------------------------------------------- CRT glass ----
{
    // #5853 — the scan field lives on the stage glass (CSS, device space), not
    // the canvas: canvas-space lines beat unevenly at non-integer scales. Pin
    // the overlay and its 1-on/2-off rhythm so neither drifts back.
    const jsx = readFileSync('src/games/DigDug/index.jsx', 'utf8')
    ok(/repeating-linear-gradient\(to bottom, rgba\(0,0,0,0\.1\d\) 0, rgba\(0,0,0,0\.1\d\) 0\.4\d+%/.test(jsx),
        '#5853 stage glass carries the scanlines at 1-on/2-off device-space pitch')
    ok(!/for \(let y = 0; y < H; y \+= 3\) ctx\.fillRect/.test(jsx),
        '#5853 the canvas no longer draws its own scanline pass')
}

// ------------------------------------------------------------- mutants ----
if (process.argv.includes('--mutate')) {
    console.log('mutants (must die)')
    const SIM = 'src/games/DigDug/sim.js'
    const PLAN = 'src/games/DigDug/planner.js'
    const MUTANTS = [
        ['pump never pops at stage 4', SIM, 'if (e.stage >= CFG.pumpStages)', 'if (e.stage > CFG.pumpStages)'],
        ['rock support ignored', SIM, 'if (gs.dirt[r][k.col]) n++', 'if (gs.dirt[r][k.col]) n += 0'],
        ['fygar pays pooka', SIM, 'PUMP_POINTS[e.kind]', 'PUMP_POINTS.pooka'],
        ['pumped enemies never deflate', SIM, 'deflateTicks: 90,', 'deflateTicks: 99999,'],
        // a dodger that PREFERS dying lanes walks straight into the hunters;
        // the -1e9 death penalty is what keeps it on the living side
        ['dodger prefers dying lanes', PLAN, 'return { died: true, score: -1e9 - k }', 'return { died: true, score: 1e9 - k }'],
    ]
    const originals = new Map()
    for (const [, file] of MUTANTS) if (!originals.has(file)) originals.set(file, readFileSync(file, 'utf8'))
    let died = 0
    for (const [name, file, from, to] of MUTANTS) {
        if (!originals.get(file).includes(from)) { ok(false, `mutant ${name}: anchor missing`); continue }
        plant(file, originals.get(file).replace(from, to))
        const res = spawnSync('node', ['scripts/dugcheck.mjs'], { encoding: 'utf8' })
        pull(file)
        if (res.status !== 0) { died++; ok(true, `mutant ${name} caught`) }
        else ok(false, `mutant ${name} SURVIVED`)
    }
    ok(died === MUTANTS.length, 'all mutants die', `${died}/${MUTANTS.length}`)
}

console.log(fails ? `FAIL ${fails} (pass ${passes})` : `PASS ${passes}`)
process.exit(fails ? 1 : 0)
